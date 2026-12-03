#!/usr/bin/env python3
"""Prepare and publish an exact Firebase Hosting artifact through the REST API."""

from __future__ import annotations

import argparse
import concurrent.futures
import fnmatch
import gzip
import hashlib
import json
import os
import re
import shutil
import ssl
import subprocess
import sys
import tempfile
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path, PurePosixPath
from typing import Any


FRONTEND_DIR = Path(__file__).resolve().parents[1]
REPO_ROOT = FRONTEND_DIR.parents[1]
PRODUCTION_BUILD_DIR = FRONTEND_DIR / ".release" / "hosting-production"
API_BASE = "https://firebasehosting.googleapis.com/v1beta1"
UPLOAD_HOST = "upload-firebasehosting.googleapis.com"
MANAGED_PREFIX = "/__/firebase/"
ARTIFACT_FILES_DIR = "files"
UPLOAD_BLOBS_DIR = "upload_blobs"
ARTIFACT_FILES = {
    "artifact-manifest.json",
    "hosting-config.json",
    "raw-manifest.tsv",
    "gzip-upload-manifest.tsv",
}
HOSTING_CLI_KEYS = {"site", "public", "ignore"}
HOSTING_REST_KEYS = {
    "headers",
    "redirects",
    "rewrites",
    "cleanUrls",
    "trailingSlash",
    "i18n",
    "appAssociation",
}


class ReleaseError(RuntimeError):
    pass


def canonical_json(value: Any) -> bytes:
    return (json.dumps(value, indent=2, sort_keys=True) + "\n").encode("utf-8")


def sha256(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def _read_json(path: Path) -> dict[str, Any]:
    try:
        value = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        raise ReleaseError(f"Unable to read valid JSON from {path}.") from exc
    if not isinstance(value, dict):
        raise ReleaseError(f"Expected a JSON object in {path}.")
    return value


def convert_hosting_config(hosting: dict[str, Any]) -> dict[str, Any]:
    unknown = set(hosting) - HOSTING_CLI_KEYS - HOSTING_REST_KEYS
    if unknown:
        raise ReleaseError(
            "Unsupported Firebase Hosting configuration field(s): "
            + ", ".join(sorted(unknown))
        )

    converted: dict[str, Any] = {}
    if "headers" in hosting:
        headers = hosting["headers"]
        if not isinstance(headers, list):
            raise ReleaseError("Firebase Hosting headers must be an array.")
        converted_headers = []
        for item in headers:
            if not isinstance(item, dict) or set(item) != {"source", "headers"}:
                raise ReleaseError(
                    "Each Hosting header rule must contain only source and headers."
                )
            header_values = item["headers"]
            if not isinstance(header_values, list):
                raise ReleaseError("Each Hosting rule's headers must be an array.")
            mapped_headers: dict[str, str] = {}
            for header in header_values:
                if (
                    not isinstance(header, dict)
                    or set(header) != {"key", "value"}
                    or not isinstance(header["key"], str)
                    or not isinstance(header["value"], str)
                ):
                    raise ReleaseError(
                        "Each Hosting header must contain string key and value fields."
                    )
                if header["key"] in mapped_headers:
                    raise ReleaseError(
                        f"Duplicate Hosting response header: {header['key']}."
                    )
                mapped_headers[header["key"]] = header["value"]
            converted_headers.append(
                {"glob": item["source"], "headers": mapped_headers}
            )
        converted["headers"] = converted_headers

    if "rewrites" in hosting:
        rewrites = hosting["rewrites"]
        if not isinstance(rewrites, list):
            raise ReleaseError("Firebase Hosting rewrites must be an array.")
        converted_rewrites = []
        for item in rewrites:
            if (
                not isinstance(item, dict)
                or set(item) != {"source", "destination"}
                or not all(isinstance(item[key], str) for key in item)
            ):
                raise ReleaseError(
                    "Only source-to-destination Hosting rewrite rules are supported."
                )
            converted_rewrites.append(
                {"glob": item["source"], "path": item["destination"]}
            )
        converted["rewrites"] = converted_rewrites

    if "redirects" in hosting:
        redirects = hosting["redirects"]
        if not isinstance(redirects, list):
            raise ReleaseError("Firebase Hosting redirects must be an array.")
        converted_redirects = []
        for item in redirects:
            if (
                not isinstance(item, dict)
                or set(item) != {"source", "destination", "type"}
                or not isinstance(item["source"], str)
                or not isinstance(item["destination"], str)
                or item["type"] not in (301, 302)
            ):
                raise ReleaseError(
                    "Each Hosting redirect must contain source, destination, "
                    "and a 301 or 302 type."
                )
            converted_redirects.append(
                {
                    "glob": item["source"],
                    "location": item["destination"],
                    "statusCode": item["type"],
                }
            )
        converted["redirects"] = converted_redirects

    for key in ("cleanUrls", "trailingSlash", "i18n", "appAssociation"):
        if key in hosting:
            converted[key] = hosting[key]
    return converted


def _git_output(*args: str) -> str:
    result = subprocess.run(
        ["git", "-C", str(REPO_ROOT), *args],
        capture_output=True,
        check=False,
        text=True,
    )
    if result.returncode:
        raise ReleaseError("Unable to identify the committed source tree.")
    return result.stdout.strip()


def committed_source_identity() -> tuple[str, str]:
    if _git_output("status", "--porcelain", "--untracked-files=all"):
        raise ReleaseError(
            "Production artifacts must be prepared from a clean committed worktree."
        )
    commit = _git_output("rev-parse", "HEAD")
    tree = _git_output("rev-parse", "HEAD^{tree}")
    return commit, tree


def _deterministic_gzip(data: bytes) -> bytes:
    encoded = bytearray(gzip.compress(data, compresslevel=9, mtime=0))
    encoded[9] = 255
    return bytes(encoded)


def _validate_artifact_path(path: str) -> None:
    parsed = PurePosixPath(path)
    if (
        not path.startswith("/")
        or parsed.is_absolute() is False
        or ".." in parsed.parts
        or any(part.startswith(".") for part in parsed.parts[1:])
        or path.startswith(MANAGED_PREFIX)
    ):
        raise ReleaseError(f"Unsupported Hosting artifact path: {path}.")


def _artifact_files(source_dir: Path) -> list[tuple[str, bytes]]:
    if not source_dir.is_dir():
        raise ReleaseError(f"Production build directory does not exist: {source_dir}.")
    found: list[tuple[str, bytes]] = []
    for path in sorted(source_dir.rglob("*")):
        if path.is_symlink():
            raise ReleaseError("Hosting build output must not contain symbolic links.")
        if not path.is_file():
            continue
        relative = path.relative_to(source_dir).as_posix()
        artifact_path = f"/{relative}"
        _validate_artifact_path(artifact_path)
        try:
            content = path.read_bytes()
        except OSError as exc:
            raise ReleaseError(f"Unable to read Hosting artifact file {relative}.") from exc
        found.append((artifact_path, content))
    if not found or "/index.html" not in {path for path, _ in found}:
        raise ReleaseError("Hosting build output must include index.html.")
    return found


def _manifest_lines(files: list[dict[str, Any]], field_hash: str, field_size: str) -> bytes:
    lines = [
        f"{item['path']}\t{item[field_hash]}\t{item[field_size]}"
        for item in files
    ]
    return ("\n".join(lines) + "\n").encode("utf-8")


def create_artifact(
    source_dir: Path,
    artifact_dir: Path,
    config_path: Path,
    project: str,
    source_commit: str,
    source_tree: str,
) -> dict[str, Any]:
    source_dir = source_dir.resolve()
    artifact_dir = artifact_dir.resolve()
    if source_dir == artifact_dir or source_dir in artifact_dir.parents:
        raise ReleaseError("The preserved artifact directory cannot contain the build output.")
    if artifact_dir.exists():
        raise ReleaseError(
            f"Artifact destination already exists; refusing to overwrite it: {artifact_dir}."
        )
    if not project.strip():
        raise ReleaseError("A Firebase project ID is required.")

    config_document = _read_json(config_path)
    hosting = config_document.get("hosting")
    if not isinstance(hosting, dict) or not isinstance(hosting.get("site"), str):
        raise ReleaseError("firebase.json must define a Hosting site.")
    site = hosting["site"]
    serving_config = convert_hosting_config(hosting)
    config_bytes = canonical_json(serving_config)
    source_files = _artifact_files(source_dir)
    artifact_dir.parent.mkdir(parents=True, exist_ok=True)
    staging: Path | None = Path(
        tempfile.mkdtemp(prefix=f".{artifact_dir.name}.tmp-", dir=artifact_dir.parent)
    )
    try:
        (staging / ARTIFACT_FILES_DIR).mkdir()
        (staging / UPLOAD_BLOBS_DIR).mkdir()
        (staging / "hosting-config.json").write_bytes(config_bytes)

        entries: list[dict[str, Any]] = []
        blobs: dict[str, bytes] = {}
        for artifact_path, content in source_files:
            compressed = _deterministic_gzip(content)
            gzip_hash = sha256(compressed)
            entry = {
                "path": artifact_path,
                "size": len(content),
                "sha256": sha256(content),
                "gzipSize": len(compressed),
                "gzipSha256": gzip_hash,
            }
            entries.append(entry)
            target = staging / ARTIFACT_FILES_DIR / Path(*artifact_path.strip("/").split("/"))
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes(content)
            blobs[gzip_hash] = compressed

        for digest, blob in blobs.items():
            (staging / UPLOAD_BLOBS_DIR / f"{digest}.gz").write_bytes(blob)

        raw_manifest = _manifest_lines(entries, "sha256", "size")
        gzip_manifest = _manifest_lines(entries, "gzipSha256", "gzipSize")
        (staging / "raw-manifest.tsv").write_bytes(raw_manifest)
        (staging / "gzip-upload-manifest.tsv").write_bytes(gzip_manifest)
        manifest = {
            "sourceCommit": source_commit,
            "sourceTree": source_tree,
            "project": project,
            "site": site,
            "fileCount": len(entries),
            "rawBytes": sum(entry["size"] for entry in entries),
            "gzipBytes": sum(entry["gzipSize"] for entry in entries),
            "rawManifestSha256": sha256(raw_manifest),
            "gzipUploadManifestSha256": sha256(gzip_manifest),
            "hostingConfigSha256": sha256(config_bytes),
            "files": entries,
        }
        (staging / "artifact-manifest.json").write_bytes(canonical_json(manifest))
        verify_artifact(staging)
        os.replace(staging, artifact_dir)
        staging = None
    finally:
        if staging is not None:
            shutil.rmtree(staging)
    return manifest


def build_and_prepare(
    artifact_dir: Path,
    config_path: Path,
    project: str,
) -> dict[str, Any]:
    source_commit, source_tree = committed_source_identity()
    try:
        subprocess.run(
            ["npm", "run", "build:production"],
            cwd=FRONTEND_DIR,
            check=True,
        )
    except subprocess.CalledProcessError:
        raise ReleaseError("Production build failed; no Hosting artifact was prepared.") from None

    if committed_source_identity() != (source_commit, source_tree):
        raise ReleaseError(
            "Committed source changed during the production build; no Hosting artifact was prepared."
        )

    return create_artifact(
        PRODUCTION_BUILD_DIR,
        artifact_dir,
        config_path,
        project,
        source_commit,
        source_tree,
    )


def verify_artifact(artifact_dir: Path) -> dict[str, Any]:
    artifact_dir = artifact_dir.resolve()
    manifest = _read_json(artifact_dir / "artifact-manifest.json")
    expected_top_level = ARTIFACT_FILES | {
        ARTIFACT_FILES_DIR,
        UPLOAD_BLOBS_DIR,
        "deployment-state.json",
    }
    if {entry.name for entry in artifact_dir.iterdir()} - expected_top_level:
        raise ReleaseError("Artifact package contains unexpected top-level entries.")

    config_bytes = (artifact_dir / "hosting-config.json").read_bytes()
    if sha256(config_bytes) != manifest.get("hostingConfigSha256"):
        raise ReleaseError("Preserved Firebase Hosting configuration hash does not match.")
    config = json.loads(config_bytes)
    if not isinstance(config, dict):
        raise ReleaseError("Preserved Firebase Hosting configuration is invalid.")

    files = manifest.get("files")
    if not isinstance(files, list) or not files:
        raise ReleaseError("Artifact manifest contains no files.")
    seen_paths: set[str] = set()
    seen_blobs: set[str] = set()
    raw_bytes = 0
    gzip_bytes = 0
    for item in files:
        if not isinstance(item, dict):
            raise ReleaseError("Artifact manifest contains an invalid file entry.")
        artifact_path = item.get("path")
        if not isinstance(artifact_path, str):
            raise ReleaseError("Artifact manifest contains a file without a path.")
        _validate_artifact_path(artifact_path)
        if (
            not isinstance(item.get("sha256"), str)
            or re.fullmatch(r"[0-9a-f]{64}", item["sha256"]) is None
            or not isinstance(item.get("gzipSha256"), str)
            or re.fullmatch(r"[0-9a-f]{64}", item["gzipSha256"]) is None
        ):
            raise ReleaseError(f"Artifact manifest contains an invalid hash for {artifact_path}.")
        if artifact_path in seen_paths:
            raise ReleaseError(f"Duplicate artifact path: {artifact_path}.")
        seen_paths.add(artifact_path)
        content_path = artifact_dir / ARTIFACT_FILES_DIR / Path(
            *artifact_path.strip("/").split("/")
        )
        if content_path.is_symlink():
            raise ReleaseError(f"Preserved artifact file must not be a symbolic link: {artifact_path}.")
        content = content_path.read_bytes()
        if sha256(content) != item.get("sha256") or len(content) != item.get("size"):
            raise ReleaseError(f"Preserved artifact bytes changed: {artifact_path}.")
        blob_hash = item.get("gzipSha256")
        blob_path = artifact_dir / UPLOAD_BLOBS_DIR / f"{blob_hash}.gz"
        blob = blob_path.read_bytes()
        if sha256(blob) != blob_hash or len(blob) != item.get("gzipSize"):
            raise ReleaseError(f"Preserved upload blob changed: {artifact_path}.")
        if gzip.decompress(blob) != content:
            raise ReleaseError(f"Upload blob does not decode to {artifact_path}.")
        seen_blobs.add(blob_hash)
        raw_bytes += len(content)
        gzip_bytes += len(blob)

    if "/index.html" not in seen_paths:
        raise ReleaseError("Artifact manifest does not contain index.html.")
    actual_files = {
        "/" + path.relative_to(artifact_dir / ARTIFACT_FILES_DIR).as_posix()
        for path in (artifact_dir / ARTIFACT_FILES_DIR).rglob("*")
        if path.is_file()
    }
    actual_blobs = {
        path.name.removesuffix(".gz")
        for path in (artifact_dir / UPLOAD_BLOBS_DIR).glob("*.gz")
    }
    if actual_files != seen_paths or actual_blobs != seen_blobs:
        raise ReleaseError("Artifact package inventory does not match its manifest.")

    raw_manifest = _manifest_lines(files, "sha256", "size")
    gzip_manifest = _manifest_lines(files, "gzipSha256", "gzipSize")
    if (artifact_dir / "raw-manifest.tsv").read_bytes() != raw_manifest:
        raise ReleaseError("Raw-file manifest does not match the artifact manifest.")
    if (artifact_dir / "gzip-upload-manifest.tsv").read_bytes() != gzip_manifest:
        raise ReleaseError("Gzip-upload manifest does not match the artifact manifest.")
    if sha256(raw_manifest) != manifest.get("rawManifestSha256"):
        raise ReleaseError("Raw-file manifest hash does not match.")
    if sha256(gzip_manifest) != manifest.get("gzipUploadManifestSha256"):
        raise ReleaseError("Gzip-upload manifest hash does not match.")
    if (
        len(files) != manifest.get("fileCount")
        or raw_bytes != manifest.get("rawBytes")
        or gzip_bytes != manifest.get("gzipBytes")
    ):
        raise ReleaseError("Artifact inventory totals do not match the manifest.")
    return manifest


def verify_version_inventory(
    manifest: dict[str, Any],
    actual_files: list[dict[str, Any]],
    managed_files: dict[str, str],
) -> None:
    expected = {item["path"]: item["gzipSha256"] for item in manifest["files"]}
    if any(path.startswith(MANAGED_PREFIX) for path in expected):
        raise ReleaseError("Artifact must not contain Firebase-managed initialization paths.")
    for path, digest in managed_files.items():
        if not path.startswith(MANAGED_PREFIX):
            raise ReleaseError(f"Unexpected managed Firebase path: {path}.")
        if path in expected:
            raise ReleaseError(f"Managed path conflicts with artifact: {path}.")
        expected[path] = digest

    actual: dict[str, dict[str, Any]] = {}
    for item in actual_files:
        path = item.get("path")
        if not isinstance(path, str) or path in actual:
            raise ReleaseError("Firebase Hosting returned an invalid or duplicate file path.")
        actual[path] = item
    if set(actual) != set(expected):
        missing = sorted(set(expected) - set(actual))
        extra = sorted(set(actual) - set(expected))
        raise ReleaseError(
            f"Firebase Hosting version inventory differs from the reviewed artifact "
            f"(missing={len(missing)}, unexpected={len(extra)})."
        )
    for path, digest in expected.items():
        item = actual[path]
        if item.get("hash") != digest:
            raise ReleaseError(f"Firebase Hosting version hash differs for {path}.")
        if item.get("status") not in {"ACTIVE", "uploaded"}:
            raise ReleaseError(f"Firebase Hosting file is not uploaded: {path}.")


def _version_id(version_name: str, site: str) -> str:
    prefix = f"sites/{site}/versions/"
    if not version_name.startswith(prefix):
        raise ReleaseError("Firebase Hosting returned a version for the wrong site.")
    version_id = version_name[len(prefix) :]
    if not version_id or "/" in version_id:
        raise ReleaseError("Firebase Hosting returned an invalid version identity.")
    return version_id


def _release_version(channel: dict[str, Any], site: str) -> dict[str, Any]:
    release = channel.get("release")
    if not isinstance(release, dict):
        raise ReleaseError("Firebase Hosting live channel has no current release.")
    version = release.get("version")
    if not isinstance(version, dict) or not isinstance(version.get("name"), str):
        raise ReleaseError("Firebase Hosting live release has no version identity.")
    _version_id(version["name"], site)
    if version.get("status") != "FINALIZED":
        raise ReleaseError("Firebase Hosting live version is not FINALIZED.")
    return {
        "releaseName": release.get("name"),
        "releaseTime": release.get("releaseTime"),
        "versionName": version["name"],
        "versionStatus": version["status"],
    }


def _managed_hashes(files: list[dict[str, Any]]) -> dict[str, str]:
    result: dict[str, str] = {}
    for item in files:
        path = item.get("path")
        if isinstance(path, str) and path.startswith(MANAGED_PREFIX):
            digest = item.get("hash")
            if not isinstance(digest, str):
                raise ReleaseError("Firebase-managed file is missing its version hash.")
            result[path] = digest
    return result


class HostingClient:
    def __init__(
        self,
        token: str,
        project: str,
        ca_bundle: str | None = None,
        opener: Any = urllib.request.urlopen,
    ):
        self._token = token
        self._project = project
        self._opener = opener
        self._tls = ssl.create_default_context(cafile=ca_bundle)

    def _request(
        self,
        method: str,
        url: str,
        body: bytes | None = None,
        content_type: str | None = None,
    ) -> bytes:
        headers = {
            "Authorization": f"Bearer {self._token}",
            "X-Goog-User-Project": self._project,
        }
        if content_type:
            headers["Content-Type"] = content_type
        request = urllib.request.Request(url, data=body, headers=headers, method=method)
        try:
            with self._opener(request, context=self._tls, timeout=60) as response:
                return response.read()
        except urllib.error.HTTPError as exc:
            raise ReleaseError(
                f"Firebase Hosting request failed during {method} (HTTP {exc.code}); "
                "response details omitted."
            ) from None
        except urllib.error.URLError:
            raise ReleaseError(
                f"Firebase Hosting request failed during {method}; URL and credentials omitted."
            ) from None

    def json(self, method: str, path: str, payload: dict[str, Any] | None = None) -> dict[str, Any]:
        data = canonical_json(payload) if payload is not None else None
        body = self._request(
            method,
            f"{API_BASE}/{path.lstrip('/')}",
            data,
            "application/json" if data is not None else None,
        )
        try:
            value = json.loads(body)
        except json.JSONDecodeError as exc:
            raise ReleaseError("Firebase Hosting returned invalid JSON.") from exc
        if not isinstance(value, dict):
            raise ReleaseError("Firebase Hosting returned an invalid JSON object.")
        return value

    def upload(self, upload_url: str, site: str, version_id: str, digest: str, blob: bytes) -> None:
        parsed = urllib.parse.urlparse(upload_url)
        expected_path = f"/upload/sites/{site}/versions/{version_id}/files"
        if (
            parsed.scheme != "https"
            or parsed.hostname != UPLOAD_HOST
            or parsed.path.rstrip("/") != expected_path
            or parsed.username
            or parsed.password
        ):
            raise ReleaseError("Firebase Hosting returned an untrusted upload endpoint.")
        self._request(
            "POST",
            f"{upload_url.rstrip('/')}/{digest}",
            blob,
            "application/octet-stream",
        )

    def public_bytes(self, url: str) -> tuple[bytes, dict[str, str], int]:
        request = urllib.request.Request(url, headers={"Accept-Encoding": "identity"})
        try:
            with self._opener(request, context=self._tls, timeout=60) as response:
                return response.read(), dict(response.headers.items()), response.status
        except urllib.error.HTTPError as exc:
            raise ReleaseError(
                f"Public Hosting verification failed for {urllib.parse.urlparse(url).path} "
                f"(HTTP {exc.code})."
            ) from None
        except urllib.error.URLError:
            raise ReleaseError(
                f"Public Hosting verification failed for "
                f"{urllib.parse.urlparse(url).path}; URL details omitted."
            ) from None


def _access_token(principal: str) -> str:
    if not principal.strip():
        raise ReleaseError("The authorized Google Cloud principal is required.")
    result = subprocess.run(
        ["gcloud", "auth", "print-access-token", "--account", principal],
        capture_output=True,
        check=False,
        text=True,
    )
    token = result.stdout.strip()
    if result.returncode or not token:
        raise ReleaseError(
            "gcloud did not provide an access token for the selected principal; "
            "check the active account and authentication state."
        )
    return token


def _resolve_path(path: str) -> Path:
    resolved = Path(path)
    if not resolved.is_absolute():
        resolved = FRONTEND_DIR / resolved
    return resolved.resolve()


def _check_review(
    manifest: dict[str, Any],
    reference: str,
    approved_raw: str,
    approved_gzip: str,
    approved_config: str,
) -> None:
    if not reference.strip():
        raise ReleaseError("An independent exact-artifact review reference is required.")
    approvals = {
        "raw manifest": (approved_raw, manifest["rawManifestSha256"]),
        "gzip-upload manifest": (
            approved_gzip,
            manifest["gzipUploadManifestSha256"],
        ),
        "Hosting configuration": (approved_config, manifest["hostingConfigSha256"]),
    }
    for label, (approved, actual) in approvals.items():
        if approved.lower() != actual.lower():
            raise ReleaseError(f"Reviewed {label} hash does not match the preserved artifact.")


def _write_state(artifact_dir: Path, state: dict[str, Any]) -> None:
    target = artifact_dir / "deployment-state.json"
    temporary = artifact_dir / ".deployment-state.json.tmp"
    temporary.write_bytes(canonical_json(state))
    os.replace(temporary, target)


def _read_state(artifact_dir: Path) -> dict[str, Any]:
    state = _read_json(artifact_dir / "deployment-state.json")
    if state.get("artifactManifestSha256") != sha256(
        (artifact_dir / "artifact-manifest.json").read_bytes()
    ):
        raise ReleaseError("Deployment state does not match this preserved artifact.")
    return state


def _version_files(client: HostingClient, site: str, version_name: str) -> list[dict[str, Any]]:
    version_id = _version_id(version_name, site)
    token: str | None = None
    files: list[dict[str, Any]] = []
    while True:
        query = {"pageSize": "1000"}
        if token:
            query["pageToken"] = token
        path = f"sites/{site}/versions/{version_id}/files?{urllib.parse.urlencode(query)}"
        response = client.json("GET", path)
        page = response.get("files", [])
        if not isinstance(page, list):
            raise ReleaseError("Firebase Hosting returned an invalid file inventory.")
        files.extend(page)
        token = response.get("nextPageToken")
        if not token:
            return files


def _current_live(client: HostingClient, site: str) -> tuple[dict[str, Any], list[dict[str, Any]]]:
    channel = client.json("GET", f"sites/{site}/channels/live")
    release = _release_version(channel, site)
    files = _version_files(client, site, release["versionName"])
    return release, files


def stage_artifact(
    artifact_dir: Path,
    project: str,
    principal: str,
    review_reference: str,
    approved_raw: str,
    approved_gzip: str,
    approved_config: str,
    ca_bundle: str | None,
) -> dict[str, Any]:
    manifest = verify_artifact(artifact_dir)
    if project != manifest.get("project"):
        raise ReleaseError("Firebase project does not match the reviewed artifact.")
    _check_review(
        manifest, review_reference, approved_raw, approved_gzip, approved_config
    )
    state_path = artifact_dir / "deployment-state.json"
    if state_path.exists():
        raise ReleaseError("This artifact already has deployment state; refusing to stage it again.")

    token = _access_token(principal)
    client = HostingClient(token, project, ca_bundle)
    site = manifest["site"]
    rollback, rollback_files = _current_live(client, site)
    managed_files = _managed_hashes(rollback_files)
    if not managed_files:
        raise ReleaseError("Current Hosting version has no Firebase-managed initialization files.")
    state = {
        "project": project,
        "site": site,
        "reviewReference": review_reference,
        "artifactManifestSha256": sha256(
            (artifact_dir / "artifact-manifest.json").read_bytes()
        ),
        "rawManifestSha256": manifest["rawManifestSha256"],
        "gzipUploadManifestSha256": manifest["gzipUploadManifestSha256"],
        "hostingConfigSha256": manifest["hostingConfigSha256"],
        "rollback": {**rollback, "managedFiles": managed_files},
        "status": "rollback-captured",
    }
    _write_state(artifact_dir, state)

    version = client.json(
        "POST",
        f"sites/{site}/versions",
        {"config": _read_json(artifact_dir / "hosting-config.json")},
    )
    version_name = version.get("name")
    if not isinstance(version_name, str):
        raise ReleaseError("Firebase Hosting did not return a version identity.")
    version_id = _version_id(version_name, site)
    if version.get("status") != "CREATED":
        raise ReleaseError("Firebase Hosting candidate version was not created.")
    state.update({"versionName": version_name, "status": "created"})
    _write_state(artifact_dir, state)

    file_map = {item["path"]: item["gzipSha256"] for item in manifest["files"]}
    populate = client.json(
        "POST",
        f"sites/{site}/versions/{version_id}:populateFiles",
        {"files": file_map},
    )
    required = populate.get("uploadRequiredHashes", [])
    upload_url = populate.get("uploadUrl")
    if not isinstance(required, list) or any(
        not isinstance(digest, str) or digest not in {
            item["gzipSha256"] for item in manifest["files"]
        }
        for digest in required
    ):
        raise ReleaseError("Firebase Hosting requested an unknown artifact upload hash.")
    blobs = {
        item["gzipSha256"]: (artifact_dir / UPLOAD_BLOBS_DIR / f"{item['gzipSha256']}.gz").read_bytes()
        for item in manifest["files"]
    }
    if required and not isinstance(upload_url, str):
        raise ReleaseError("Firebase Hosting omitted the required upload endpoint.")
    for digest in required:
        client.upload(upload_url, site, version_id, digest, blobs[digest])

    version_files = _version_files(client, site, version_name)
    verify_version_inventory(manifest, version_files, managed_files)
    expected_config = _read_json(artifact_dir / "hosting-config.json")
    returned_config = version.get("config")
    if not isinstance(returned_config, dict):
        raise ReleaseError("Firebase Hosting candidate omitted its serving configuration.")
    if returned_config != expected_config:
        raise ReleaseError("Firebase Hosting candidate configuration differs from the artifact.")

    finalized = client.json(
        "PATCH",
        f"sites/{site}/versions/{version_id}?updateMask=status",
        {"status": "FINALIZED"},
    )
    if finalized.get("status") != "FINALIZED":
        raise ReleaseError("Firebase Hosting candidate did not finalize.")
    confirmed = client.json("GET", f"sites/{site}/versions/{version_id}")
    if confirmed.get("status") != "FINALIZED":
        raise ReleaseError("Firebase Hosting candidate finalization could not be verified.")
    state.update({"status": "FINALIZED"})
    _write_state(artifact_dir, state)
    return state


def publish_artifact(
    artifact_dir: Path,
    project: str,
    principal: str,
    review_reference: str,
    approved_raw: str,
    approved_gzip: str,
    approved_config: str,
    confirm_production: bool,
    ca_bundle: str | None,
) -> dict[str, Any]:
    manifest = verify_artifact(artifact_dir)
    if not confirm_production:
        raise ReleaseError("Production publication requires --confirm-production.")
    if project != manifest.get("project"):
        raise ReleaseError("Firebase project does not match the reviewed artifact.")
    _check_review(
        manifest, review_reference, approved_raw, approved_gzip, approved_config
    )
    state = _read_state(artifact_dir)
    if state.get("status") != "FINALIZED":
        raise ReleaseError("Only a verified FINALIZED Hosting version can be published.")
    if state.get("reviewReference") != review_reference:
        raise ReleaseError("Architect review reference differs from the staged artifact.")
    if (
        state.get("project") != project
        or state.get("rawManifestSha256") != manifest["rawManifestSha256"]
        or state.get("gzipUploadManifestSha256")
        != manifest["gzipUploadManifestSha256"]
        or state.get("hostingConfigSha256") != manifest["hostingConfigSha256"]
    ):
        raise ReleaseError("Staged deployment evidence does not match the reviewed artifact.")

    token = _access_token(principal)
    client = HostingClient(token, project, ca_bundle)
    site = manifest["site"]
    current_release, _ = _current_live(client, site)
    if current_release["versionName"] != state["rollback"]["versionName"]:
        raise ReleaseError(
            "The live Hosting version changed after staging; stop and recapture rollback evidence."
        )
    version_id = _version_id(state["versionName"], site)
    version = client.json("GET", f"sites/{site}/versions/{version_id}")
    if version.get("status") != "FINALIZED":
        raise ReleaseError("Staged Hosting version is no longer FINALIZED.")
    query = urllib.parse.urlencode({"versionName": state["versionName"]})
    release = client.json("POST", f"sites/{site}/releases?{query}")
    if not isinstance(release.get("name"), str):
        raise ReleaseError("Firebase Hosting did not return a release identity.")
    live_channel = client.json("GET", f"sites/{site}/channels/live")
    live_release = _release_version(live_channel, site)
    if live_release["versionName"] != state["versionName"]:
        raise ReleaseError("Published Hosting release does not serve the staged version.")
    state.update(
        {
            "status": "PUBLISHED",
            "releaseName": release["name"],
            "releaseTime": release.get("releaseTime"),
        }
    )
    _write_state(artifact_dir, state)
    return state


def _expected_header(path: str, config: dict[str, Any], key: str) -> str | None:
    matches = [
        item
        for item in config.get("headers", [])
        if fnmatch.fnmatchcase(path, item["glob"])
        and key in item["headers"]
    ]
    if not matches:
        return None
    return matches[-1]["headers"][key]


def verify_live(
    artifact_dir: Path,
    project: str,
    principal: str,
    origins: list[str],
    routes: list[str],
    ca_bundle: str | None,
) -> dict[str, Any]:
    manifest = verify_artifact(artifact_dir)
    state = _read_state(artifact_dir)
    if state.get("status") != "PUBLISHED" or state.get("project") != project:
        raise ReleaseError("The reviewed artifact has no matching published release.")
    token = _access_token(principal)
    client = HostingClient(token, project, ca_bundle)
    site = manifest["site"]
    live_release, live_files = _current_live(client, site)
    if live_release["versionName"] != state.get("versionName"):
        raise ReleaseError("Live Hosting release does not match the published artifact.")
    verify_version_inventory(manifest, live_files, state["rollback"]["managedFiles"])
    if not origins:
        origins = [f"https://{site}.web.app", f"https://{site}.firebaseapp.com"]
    normalized_origins = [origin.rstrip("/") for origin in origins]
    if len(set(normalized_origins)) != len(normalized_origins):
        raise ReleaseError("Duplicate Hosting verification origin.")
    config = _read_json(artifact_dir / "hosting-config.json")

    def verify_origin(origin: str) -> None:
        parsed = urllib.parse.urlparse(origin)
        if parsed.scheme != "https" or not parsed.netloc or parsed.path not in ("", "/"):
            raise ReleaseError("Hosting verification origins must be HTTPS origins.")
        for item in manifest["files"]:
            content, headers, status = client.public_bytes(f"{origin}{item['path']}")
            if status != 200 or sha256(content) != item["sha256"]:
                raise ReleaseError(
                    f"Served bytes differ from the approved artifact at "
                    f"{origin}{item['path']}."
                )
            expected_cache = _expected_header(item["path"], config, "Cache-Control")
            if expected_cache and headers.get("Cache-Control") != expected_cache:
                raise ReleaseError(
                    f"Cache-Control differs from the reviewed configuration at "
                    f"{origin}{item['path']}."
                )
        for route in routes:
            if not route.startswith("/") or ".." in PurePosixPath(route).parts:
                raise ReleaseError(f"Invalid SPA verification route: {route}.")
            _, _, status = client.public_bytes(f"{origin}{route}")
            if status != 200:
                raise ReleaseError(f"SPA route failed at {origin}{route}.")

    with concurrent.futures.ThreadPoolExecutor(max_workers=min(4, len(normalized_origins))) as pool:
        list(pool.map(verify_origin, normalized_origins))
    return {
        "releaseName": live_release["releaseName"],
        "versionName": live_release["versionName"],
        "originCount": len(normalized_origins),
        "applicationFileCount": manifest["fileCount"],
        "routes": routes,
    }


def _add_review_arguments(parser: argparse.ArgumentParser) -> None:
    parser.add_argument("--review-reference", required=True)
    parser.add_argument("--approved-raw-manifest-sha256", required=True)
    parser.add_argument("--approved-gzip-manifest-sha256", required=True)
    parser.add_argument("--approved-hosting-config-sha256", required=True)
    parser.add_argument("--project", required=True)
    parser.add_argument("--principal", required=True)
    parser.add_argument("--ca-bundle")


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description=__doc__)
    subparsers = parser.add_subparsers(dest="command", required=True)

    prepare = subparsers.add_parser(
        "prepare",
        help="Build from a clean committed source and preserve the exact Hosting artifact.",
    )
    prepare.add_argument("--config", default="firebase.json")
    prepare.add_argument("--artifact-dir", required=True)
    prepare.add_argument("--project", required=True)

    verify = subparsers.add_parser("verify-artifact", help="Verify a preserved local artifact.")
    verify.add_argument("--artifact-dir", required=True)

    stage = subparsers.add_parser("stage", help="Upload and finalize an Architect-reviewed version.")
    stage.add_argument("--artifact-dir", required=True)
    _add_review_arguments(stage)

    publish = subparsers.add_parser("publish", help="Publish a reviewed FINALIZED version to production.")
    publish.add_argument("--artifact-dir", required=True)
    publish.add_argument("--confirm-production", action="store_true")
    _add_review_arguments(publish)

    live = subparsers.add_parser("verify-live", help="Read-only live release and artifact verification.")
    live.add_argument("--artifact-dir", required=True)
    live.add_argument("--project", required=True)
    live.add_argument("--principal", required=True)
    live.add_argument("--ca-bundle")
    live.add_argument("--origin", action="append", default=[])
    live.add_argument("--route", action="append", default=["/", "/admin"])
    return parser


def main(argv: list[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    try:
        if args.command == "prepare":
            manifest = build_and_prepare(
                Path(args.artifact_dir).expanduser().resolve(),
                _resolve_path(args.config),
                args.project,
            )
            print(
                f"Prepared {manifest['fileCount']} files; "
                f"raw={manifest['rawManifestSha256']} "
                f"gzip={manifest['gzipUploadManifestSha256']} "
                f"config={manifest['hostingConfigSha256']}"
            )
        elif args.command == "verify-artifact":
            manifest = verify_artifact(Path(args.artifact_dir).expanduser())
            print(
                f"Verified {manifest['fileCount']} files from "
                f"{manifest['sourceCommit']}; raw={manifest['rawManifestSha256']} "
                f"gzip={manifest['gzipUploadManifestSha256']}"
            )
        elif args.command == "stage":
            state = stage_artifact(
                Path(args.artifact_dir).expanduser(),
                args.project,
                args.principal,
                args.review_reference,
                args.approved_raw_manifest_sha256,
                args.approved_gzip_manifest_sha256,
                args.approved_hosting_config_sha256,
                args.ca_bundle,
            )
            print(
                f"Staged {state['versionName']} with status {state['status']}; "
                f"rollback={state['rollback']['versionName']}"
            )
        elif args.command == "publish":
            state = publish_artifact(
                Path(args.artifact_dir).expanduser(),
                args.project,
                args.principal,
                args.review_reference,
                args.approved_raw_manifest_sha256,
                args.approved_gzip_manifest_sha256,
                args.approved_hosting_config_sha256,
                args.confirm_production,
                args.ca_bundle,
            )
            print(
                f"Published {state['releaseName']} at {state['releaseTime']} "
                f"from {state['versionName']}; rollback="
                f"{state['rollback']['versionName']}"
            )
        elif args.command == "verify-live":
            result = verify_live(
                Path(args.artifact_dir).expanduser(),
                args.project,
                args.principal,
                args.origin,
                args.route,
                args.ca_bundle,
            )
            print(
                f"Verified {result['versionName']} on {result['originCount']} origins; "
                f"{result['applicationFileCount']} application files and "
                f"{len(result['routes'])} SPA routes passed."
            )
        return 0
    except (ReleaseError, OSError, json.JSONDecodeError) as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
