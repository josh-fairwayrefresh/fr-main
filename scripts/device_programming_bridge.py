#!/usr/bin/env python3
"""Loopback bridge for Admin-authorized, exact-artifact Feather programming."""

import base64
import hashlib
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
import re
import secrets
import shutil
import subprocess
import sys
import tempfile
import threading
import time

import provision_device_identity as commissioning


ADMIN_ORIGIN = "https://app.fairwayrefresh.com"
HOST = "127.0.0.1"
PORT = 8765
MAX_IMAGE_BYTES = 0x6A000
MAX_BODY_BYTES = 2_000_000
COMPATIBILITY_ID = "fac90d2e84095ac55b31eb33f733eb1eea65e7c2a14ef4404d6fb12358727a7d"
SIGNING_FINGERPRINT = "sha256:be1c125733db97148309513e75282736024bec3e2b47beb44b7aa3008f4f88eb"
COMMISSIONING_SIGNED_SHA256 = "8e01f246360cc5709eededf5630988d1c30121a9542550a02c9dd058644ca475"
COMMISSIONING_MERGED_SHA256 = "d9f1dcda9fbf4296a18b8c168dbb5999c08968b62fbd20183c1f784204384b5b"
DEVICE_ID_PATTERN = re.compile(r"FRB-[0-9]{4}\Z")
RELEASE_ID_PATTERN = re.compile(r"OTA-(?:0\.1alt|1\.0)(?:-r[234])?\Z")
VERSION_PATTERN = re.compile(r"([0-9]+)\.([0-9]+)\.([0-9]+)\+([0-9]+)\Z")
PROBE_PATTERN = re.compile(r"2e8a:000c(?:-[0-9]+)?:([A-Za-z0-9_-]+)\s+\(CMSIS-DAP\)", re.I)

JOBS = {}
JOBS_LOCK = threading.Lock()
PROGRAM_LOCK = threading.Lock()


def _stable_json(value):
    if isinstance(value, dict):
        return {key: _stable_json(value[key]) for key in sorted(value)}
    if isinstance(value, list):
        return [_stable_json(item) for item in value]
    return value


def compatibility_id(manifest):
    data = {
        "generated_partition_layout": manifest.get("generated_partition_layout"),
        "generated_protected_storage_configuration":
            manifest.get("generated_protected_storage_configuration"),
    }
    if not all(isinstance(value, dict) for value in data.values()):
        raise ValueError("commissioning artifact storage metadata is missing")
    encoded = json.dumps(_stable_json(data), separators=(",", ":"), ensure_ascii=True).encode()
    return hashlib.sha256(encoded).hexdigest()


def validate_firmware_image(payload):
    device_id = payload.get("device_id")
    release_id = payload.get("release_id")
    version_string = payload.get("version_string")
    digest = payload.get("sha256")
    compatibility = payload.get("programming_compatibility")
    signing_fingerprint = payload.get("signing_fingerprint")
    if not isinstance(device_id, str) or not DEVICE_ID_PATTERN.fullmatch(device_id):
        raise ValueError("Select a valid Device.")
    if not isinstance(release_id, str) or not RELEASE_ID_PATTERN.fullmatch(release_id):
        raise ValueError("Select a currently approved OTA-capable release.")
    if not isinstance(version_string, str) or not VERSION_PATTERN.fullmatch(version_string):
        raise ValueError("The selected release version is invalid.")
    if not isinstance(digest, str) or not re.fullmatch(r"[a-f0-9]{64}", digest):
        raise ValueError("The selected release digest is invalid.")
    if not isinstance(compatibility, str) or not re.fullmatch(r"[a-f0-9]{64}", compatibility):
        raise ValueError("The release does not have a verified programming compatibility record.")
    if signing_fingerprint != SIGNING_FINGERPRINT:
        raise ValueError("The selected release does not use the approved production signing key.")
    encoded = payload.get("artifact_base64")
    if not isinstance(encoded, str):
        raise ValueError("The approved firmware artifact is missing.")
    try:
        image = base64.b64decode(encoded, validate=True)
    except (ValueError, UnicodeEncodeError) as error:
        raise ValueError("The approved firmware artifact encoding is invalid.") from error
    if not 32 <= len(image) <= MAX_IMAGE_BYTES or image[:4] != bytes((0x3D, 0xB8, 0xF3, 0x96)):
        raise ValueError("The selected artifact is not a valid-sized MCUboot image.")
    if hashlib.sha256(image).hexdigest() != digest:
        raise ValueError("The selected artifact failed SHA-256 verification.")
    match = VERSION_PATTERN.fullmatch(version_string)
    version = tuple(int(part) for part in match.groups())
    header_version = (image[20], image[21], int.from_bytes(image[22:24], "little"),
                      int.from_bytes(image[24:28], "little"))
    if version != header_version:
        raise ValueError("The selected artifact version does not match the approved release.")
    if payload.get("mode") not in ("initialize", "update"):
        raise ValueError("Select initial installation or a storage-preserving update.")
    credential = payload.get("one_time_credential")
    if payload["mode"] == "initialize":
        if compatibility != COMPATIBILITY_ID:
            raise ValueError("This release is not compatible with the installed commissioning image.")
        if not commissioning.valid_device_key(credential):
            raise ValueError("Initial installation requires the credential from Provision Device.")
    elif credential is not None:
        raise ValueError("Routine updates must not include Device credentials.")
    return device_id, release_id, version_string, image


def load_commissioning_bundle(bundle_dir):
    if not bundle_dir:
        raise ValueError("One-time setup must install the approved USB commissioning package.")
    root = Path(bundle_dir).expanduser().resolve(strict=True)
    manifest_path = root / "USB-commissioning-manifest.json"
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    if manifest.get("release_id") != "OTA-0.1" or manifest.get("image_role") != "usb_commissioning":
        raise ValueError("The configured clean-install image is not a USB commissioner.")
    if manifest.get("signing", {}).get("fingerprint") != SIGNING_FINGERPRINT:
        raise ValueError("The configured commissioner does not use the approved production trust anchor.")
    if manifest.get("sha256") != COMMISSIONING_SIGNED_SHA256 \
            or manifest.get("merged_sha256") != COMMISSIONING_MERGED_SHA256:
        raise ValueError("The configured commissioner is not the retained approved artifact.")
    if compatibility_id(manifest) != COMPATIBILITY_ID:
        raise ValueError("The configured commissioner storage layout is unsupported.")
    signed_path = root / manifest["artifact_file"]
    merged_path = root / manifest["merged_artifact_file"]
    signed = signed_path.read_bytes()
    merged = merged_path.read_bytes()
    if hashlib.sha256(signed).hexdigest() != manifest.get("sha256"):
        raise ValueError("The configured commissioner failed SHA-256 verification.")
    if hashlib.sha256(merged).hexdigest() != manifest.get("merged_sha256"):
        raise ValueError("The configured merged commissioner failed SHA-256 verification.")
    return signed_path, merged_path


def discover_single_probe(probe_rs):
    result = subprocess.run(
        [probe_rs, "list"], capture_output=True, text=True, timeout=5, check=True
    )
    probes = PROBE_PATTERN.findall(result.stdout)
    if len(probes) != 1:
        raise RuntimeError("Connect exactly one accessible Feather debugger; no programming was performed.")
    return probes[0]


def run_probe(probe_rs, serial, operation, *arguments):
    try:
        result = subprocess.run(
            [probe_rs, operation, "--chip", "nRF9151_xxAA",
             "--probe", f"2e8a:000c:{serial}", "--non-interactive", *arguments],
            capture_output=True, timeout=120, check=False,
        )
    except subprocess.TimeoutExpired as error:
        raise RuntimeError(
            f"Programming command {operation} timed out. The Device may be partially programmed "
            "and the operation outcome is unknown."
        ) from error
    if result.returncode:
        raise RuntimeError(
            f"Programming command {operation} failed (exit {result.returncode}). "
            "The Device may be partially programmed."
        )


def _write_temporary_image(contents, suffix):
    temporary = tempfile.NamedTemporaryFile(prefix="fairway-firmware-", suffix=suffix, delete=False)
    try:
        os.chmod(temporary.name, 0o600)
        temporary.write(contents)
        temporary.flush()
        return Path(temporary.name)
    finally:
        temporary.close()


def program(payload, bundle_dir, probe_rs, set_phase):
    device_id, release_id, version_string, image = validate_firmware_image(payload)
    probe_serial = discover_single_probe(probe_rs)
    target_path = _write_temporary_image(image, ".bin")
    try:
        if payload["mode"] == "initialize":
            _commissioning_bin, commissioner_hex = load_commissioning_bundle(bundle_dir)
        if payload["mode"] == "initialize":
            set_phase("erasing", "Preparing the new, unprogrammed Feather.")
            run_probe(probe_rs, probe_serial, "erase", "--allow-erase-all")
            set_phase("commissioning_image", "Installing the protected-storage commissioner.")
            run_probe(probe_rs, probe_serial, "download", "--binary-format", "hex", "--verify",
                      str(commissioner_hex))
            set_phase("credential_installation", "Installing and verifying the provisioned identity.")
            run_probe(probe_rs, probe_serial, "reset")
            connection = commissioning.connect_commissioner(probe_serial)
            try:
                commissioning.transaction(
                    connection, b"P", device_id, payload["one_time_credential"]
                )
                commissioning.transaction(
                    connection, b"V", device_id, payload["one_time_credential"]
                )
            finally:
                connection.close()
            run_probe(probe_rs, probe_serial, "reset")
            connection = commissioning.connect_commissioner(probe_serial)
            try:
                commissioning.transaction(
                    connection, b"V", device_id, payload["one_time_credential"]
                )
            finally:
                connection.close()
            set_phase("commissioning_verified", "Protected identity persisted across reset.")
        set_phase("programming", f"Programming the approved {release_id} image.")
        run_probe(probe_rs, probe_serial, "download", "--binary-format", "bin",
                  "--base-address", "0x10000", "--verify", "--restore-unwritten",
                  str(target_path))
        set_phase("rebooting", "Read-back verification passed; restarting the Device.")
        run_probe(probe_rs, probe_serial, "reset")
        return {
            "device_id": device_id,
            "release_id": release_id,
            "version_string": version_string,
            "message": "Programming and read-back verification passed. "
                       "Authenticated running-firmware confirmation will appear in Admin.",
        }
    finally:
        target_path.unlink(missing_ok=True)


def _new_job(device_id, release_id):
    job_id = secrets.token_urlsafe(24)
    job = {
        "job_id": job_id,
        "device_id": device_id,
        "release_id": release_id,
        "phase": "queued",
        "outcome": None,
        "message": "Programming request accepted.",
        "created_at": time.time(),
    }
    with JOBS_LOCK:
        JOBS[job_id] = job
        for expired_id in [key for key, value in JOBS.items()
                           if time.time() - value["created_at"] > 1800]:
            del JOBS[expired_id]
    return job


def _run_job(job, payload, bundle_dir, probe_rs):
    def set_phase(phase, message):
        with JOBS_LOCK:
            job.update(phase=phase, message=message)
    credential = payload.get("one_time_credential")
    try:
        if not PROGRAM_LOCK.acquire(blocking=False):
            raise RuntimeError("Another Device programming operation is already active.")
        try:
            result = program(payload, bundle_dir, probe_rs, set_phase)
        finally:
            PROGRAM_LOCK.release()
        with JOBS_LOCK:
            job.update(phase="complete", outcome="succeeded", message=result["message"])
    except Exception as error:
        with JOBS_LOCK:
            job.update(phase="failed", outcome="failed", message=str(error))
    finally:
        credential = None
        payload.clear()


def create_handler(bundle_dir, probe_rs):
    class Handler(BaseHTTPRequestHandler):
        server_version = "FairwayProgrammingBridge/1"

        def log_message(self, _format, *args):
            return

        def valid_request(self):
            return (
                self.headers.get("Origin") == ADMIN_ORIGIN
                and self.headers.get("Host") == f"{HOST}:{PORT}"
            )

        def respond(self, status, value=None):
            body = json.dumps(value or {}).encode("utf-8")
            self.send_response(status)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Cache-Control", "no-store")
            self.send_header("Access-Control-Allow-Origin", ADMIN_ORIGIN)
            self.send_header("Vary", "Origin")
            self.end_headers()
            self.wfile.write(body)

        def do_OPTIONS(self):
            if not self.valid_request():
                return self.respond(403, {"error": "origin_denied"})
            requested_method = self.headers.get("Access-Control-Request-Method")
            if requested_method not in ("GET", "POST"):
                return self.respond(405, {"error": "method_denied"})
            self.send_response(204)
            self.send_header("Access-Control-Allow-Origin", ADMIN_ORIGIN)
            self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
            self.send_header("Access-Control-Allow-Headers", "Content-Type")
            self.send_header("Access-Control-Max-Age", "300")
            self.send_header("Vary", "Origin")
            self.end_headers()

        def do_GET(self):
            if not self.valid_request():
                return self.respond(403, {"error": "origin_denied"})
            if self.path == "/v1/status":
                return self.respond(200, {"ready": True, "version": 1})
            match = re.fullmatch(r"/v1/jobs/([A-Za-z0-9_-]{32})", self.path)
            if match:
                with JOBS_LOCK:
                    job = JOBS.get(match.group(1))
                    return self.respond(200, {key: value for key, value in job.items()
                                              if key != "created_at"}) if job else self.respond(
                        404, {"error": "job_not_found"}
                    )
            return self.respond(404, {"error": "not_found"})

        def do_POST(self):
            if not self.valid_request():
                return self.respond(403, {"error": "origin_denied"})
            if self.path != "/v1/program" or self.headers.get("Content-Type", "").split(";")[0] \
                    != "application/json":
                return self.respond(404, {"error": "not_found"})
            try:
                length = int(self.headers.get("Content-Length", "0"))
                if not 0 < length <= MAX_BODY_BYTES:
                    raise ValueError("Programming request size is invalid.")
                payload = json.loads(self.rfile.read(length))
                device_id, release_id, _version, _image = validate_firmware_image(payload)
            except (ValueError, UnicodeError, json.JSONDecodeError) as error:
                return self.respond(400, {"error": str(error)})
            job = _new_job(device_id, release_id)
            worker = threading.Thread(
                target=_run_job,
                args=(job, payload, bundle_dir, probe_rs),
                daemon=True,
            )
            worker.start()
            return self.respond(202, {"job_id": job["job_id"]})

    return Handler


def serve(host=HOST, port=PORT, bundle_dir=None, probe_rs=None):
    if host != HOST or port != PORT:
        raise RuntimeError("The programming service must bind only to its approved loopback endpoint.")
    executable = probe_rs or os.environ.get("FAIRWAY_PROBE_RS") or shutil.which("probe-rs")
    if not executable or not Path(executable).is_file() or not os.access(executable, os.X_OK):
        raise RuntimeError("The configured probe-rs executable is unavailable.")
    version = subprocess.run(
        [executable, "--version"], capture_output=True, text=True, timeout=10, check=True
    )
    if not version.stdout.startswith("probe-rs 0.31.0 "):
        raise RuntimeError("The programming service requires the validated probe-rs 0.31.0 executable.")
    commission_dir = bundle_dir or os.environ.get("FAIRWAY_USB_COMMISSIONING_DIR")
    if not commission_dir:
        raise RuntimeError("The approved USB commissioning package is not configured.")
    load_commissioning_bundle(commission_dir)
    server = ThreadingHTTPServer(
        (host, port), create_handler(commission_dir, executable)
    )
    server.daemon_threads = True
    server.serve_forever()


if __name__ == "__main__":
    try:
        serve()
    except (OSError, RuntimeError, ValueError) as error:
        print(f"Programming bridge unavailable: {error}", file=sys.stderr)
        raise SystemExit(1)
