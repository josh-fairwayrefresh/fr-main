import io
import json
import subprocess
import tempfile
import unittest
import urllib.error
from pathlib import Path
from unittest.mock import patch

import hosting_release


class FakeHostingClient:
    def __init__(self, manifest):
        self.manifest = manifest
        self.live_version = "sites/test-site/versions/rollback"
        self.managed_file = {
            "path": "/__/firebase/init.js",
            "hash": "c" * 64,
            "status": "ACTIVE",
        }
        self.files_by_version = {
            "rollback": [self.managed_file],
            "candidate": [
                {
                    "path": item["path"],
                    "hash": item["gzipSha256"],
                    "status": "ACTIVE",
                }
                for item in manifest["files"]
            ]
            + [self.managed_file],
        }
        self.calls = []
        self.uploads = []
        self.config = None

    def json(self, method, path, payload=None):
        self.calls.append((method, path, payload))
        if path == "sites/test-site/channels/live":
            return {
                "release": {
                    "name": f"sites/test-site/releases/{self.live_version.rsplit('/', 1)[-1]}",
                    "releaseTime": "2026-12-03T00:00:00Z",
                    "version": {
                        "name": self.live_version,
                        "status": "FINALIZED",
                    },
                }
            }
        if path.endswith("/files?pageSize=1000"):
            version_id = path.split("/")[3]
            return {"files": self.files_by_version[version_id]}
        if method == "POST" and path == "sites/test-site/versions":
            self.config = payload["config"]
            return {
                "name": "sites/test-site/versions/candidate",
                "status": "CREATED",
                "config": self.config,
            }
        if path == "sites/test-site/versions/candidate:populateFiles":
            return {
                "uploadRequiredHashes": [
                    item["gzipSha256"] for item in self.manifest["files"]
                ],
                "uploadUrl": (
                    "https://upload-firebasehosting.googleapis.com/upload/"
                    "sites/test-site/versions/candidate/files"
                ),
            }
        if method == "PATCH" and path.endswith("?updateMask=status"):
            return {"status": "FINALIZED"}
        if method == "GET" and path == "sites/test-site/versions/candidate":
            return {"status": "FINALIZED"}
        if method == "POST" and path.startswith("sites/test-site/releases?"):
            self.live_version = "sites/test-site/versions/candidate"
            return {
                "name": "sites/test-site/releases/candidate",
                "releaseTime": "2026-12-03T00:01:00Z",
            }
        raise AssertionError(f"Unexpected mocked Hosting call: {method} {path}")

    def upload(self, upload_url, site, version_id, digest, blob):
        self.uploads.append((upload_url, site, version_id, digest, blob))


class HostingReleaseTests(unittest.TestCase):
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory()
        self.root = Path(self.temporary.name)
        self.source = self.root / "build"
        self.source.mkdir()
        (self.source / "index.html").write_text("<main>candidate</main>", encoding="utf-8")
        (self.source / "assets").mkdir()
        (self.source / "assets" / "app.js").write_text("console.log('ok');", encoding="utf-8")
        self.config = self.root / "firebase.json"
        self.config.write_text(
            json.dumps(
                {
                    "hosting": {
                        "site": "test-site",
                        "public": "dist",
                        "ignore": ["firebase.json", "**/.*"],
                        "headers": [
                            {
                                "source": "**",
                                "headers": [{"key": "Cache-Control", "value": "no-cache"}],
                            },
                            {
                                "source": "/assets/**",
                                "headers": [
                                    {
                                        "key": "Cache-Control",
                                        "value": "public,max-age=31536000,immutable",
                                    }
                                ],
                            },
                        ],
                        "rewrites": [{"source": "**", "destination": "/index.html"}],
                    }
                }
            ),
            encoding="utf-8",
        )
        self.artifact = self.root / "preserved"

    def tearDown(self):
        self.temporary.cleanup()

    def make_artifact(self):
        return hosting_release.create_artifact(
            self.source,
            self.artifact,
            self.config,
            "test-project",
            "a" * 40,
            "b" * 40,
        )

    def test_build_and_prepare_binds_artifact_to_unchanged_source(self):
        source_identity = ("c" * 40, "d" * 40)
        with (
            patch.object(
                hosting_release,
                "committed_source_identity",
                side_effect=[source_identity, source_identity],
            ),
            patch.object(hosting_release, "PRODUCTION_BUILD_DIR", self.source),
            patch.object(hosting_release.subprocess, "run") as build,
        ):
            manifest = hosting_release.build_and_prepare(
                self.artifact, self.config, "test-project"
            )

        build.assert_called_once_with(
            ["npm", "run", "build:production"],
            cwd=hosting_release.FRONTEND_DIR,
            check=True,
        )
        self.assertEqual(manifest["sourceCommit"], source_identity[0])
        self.assertEqual(manifest["sourceTree"], source_identity[1])
        self.assertEqual(hosting_release.verify_artifact(self.artifact), manifest)

    def test_build_and_prepare_rejects_source_change_before_packaging(self):
        with (
            patch.object(
                hosting_release,
                "committed_source_identity",
                side_effect=[("a" * 40, "b" * 40), ("c" * 40, "d" * 40)],
            ),
            patch.object(hosting_release, "PRODUCTION_BUILD_DIR", self.source),
            patch.object(hosting_release.subprocess, "run"),
        ):
            with self.assertRaisesRegex(hosting_release.ReleaseError, "source changed"):
                hosting_release.build_and_prepare(
                    self.artifact, self.config, "test-project"
                )

        self.assertFalse(self.artifact.exists())

    def test_build_and_prepare_rejects_failed_production_build(self):
        with (
            patch.object(
                hosting_release,
                "committed_source_identity",
                return_value=("a" * 40, "b" * 40),
            ),
            patch.object(
                hosting_release.subprocess,
                "run",
                side_effect=subprocess.CalledProcessError(
                    1, ["npm", "run", "build:production"]
                ),
            ),
        ):
            with self.assertRaisesRegex(hosting_release.ReleaseError, "build failed"):
                hosting_release.build_and_prepare(
                    self.artifact, self.config, "test-project"
                )

        self.assertFalse(self.artifact.exists())

    def test_staging_and_publication_follow_reviewed_exact_artifact_sequence(self):
        manifest = self.make_artifact()
        client = FakeHostingClient(manifest)
        review = "https://github.com/example/review/58"
        reviewed = (
            review,
            manifest["rawManifestSha256"],
            manifest["gzipUploadManifestSha256"],
            manifest["hostingConfigSha256"],
        )
        with (
            patch.object(hosting_release, "_access_token", return_value="test-token"),
            patch.object(hosting_release, "HostingClient", return_value=client),
        ):
            staged = hosting_release.stage_artifact(
                self.artifact,
                "test-project",
                "authorized-principal",
                *reviewed,
                None,
            )
            self.assertEqual(staged["status"], "FINALIZED")
            self.assertEqual(
                staged["rollback"]["versionName"],
                "sites/test-site/versions/rollback",
            )
            self.assertEqual(len(client.uploads), manifest["fileCount"])

            calls_before_unconfirmed_publish = len(client.calls)
            with self.assertRaisesRegex(
                hosting_release.ReleaseError, "requires --confirm-production"
            ):
                hosting_release.publish_artifact(
                    self.artifact,
                    "test-project",
                    "authorized-principal",
                    *reviewed,
                    False,
                    None,
                )
            self.assertEqual(len(client.calls), calls_before_unconfirmed_publish)

            published = hosting_release.publish_artifact(
                self.artifact,
                "test-project",
                "authorized-principal",
                *reviewed,
                True,
                None,
            )

        self.assertEqual(published["status"], "PUBLISHED")
        self.assertEqual(
            published["versionName"], "sites/test-site/versions/candidate"
        )
        self.assertEqual(
            published["rollback"]["versionName"],
            "sites/test-site/versions/rollback",
        )
        self.assertEqual(
            published["releaseName"], "sites/test-site/releases/candidate"
        )
        self.assertTrue(
            any(method == "PATCH" for method, _path, _payload in client.calls)
        )
        self.assertTrue(
            any(
                method == "POST" and "/releases?" in path
                for method, path, _payload in client.calls
            )
        )

    def test_config_conversion_preserves_serving_rules_and_omits_cli_fields(self):
        hosting = json.loads(self.config.read_text(encoding="utf-8"))["hosting"]
        converted = hosting_release.convert_hosting_config(hosting)
        self.assertEqual(
            converted,
            {
                "headers": [
                    {"glob": "**", "headers": {"Cache-Control": "no-cache"}},
                    {
                        "glob": "/assets/**",
                        "headers": {
                            "Cache-Control": "public,max-age=31536000,immutable"
                        },
                    },
                ],
                "rewrites": [{"glob": "**", "path": "/index.html"}],
            },
        )

    def test_config_conversion_rejects_unhandled_hosting_fields(self):
        with self.assertRaisesRegex(hosting_release.ReleaseError, "Unsupported"):
            hosting_release.convert_hosting_config({"site": "test", "newBehavior": True})

    def test_artifact_package_is_exact_and_repeatably_verifiable(self):
        manifest = self.make_artifact()
        self.assertEqual(hosting_release.verify_artifact(self.artifact), manifest)
        self.assertEqual(manifest["fileCount"], 2)
        self.assertEqual(
            hosting_release.sha256(
                hosting_release._deterministic_gzip(b"stable")
            ),
            hosting_release.sha256(
                hosting_release._deterministic_gzip(b"stable")
            ),
        )
        with self.assertRaisesRegex(hosting_release.ReleaseError, "already exists"):
            self.make_artifact()

    def test_artifact_verification_rejects_changed_preserved_bytes(self):
        self.make_artifact()
        (self.artifact / "files" / "index.html").write_text("changed", encoding="utf-8")
        with self.assertRaisesRegex(hosting_release.ReleaseError, "bytes changed"):
            hosting_release.verify_artifact(self.artifact)

    def test_version_inventory_preserves_firebase_managed_paths(self):
        manifest = self.make_artifact()
        managed = {"/__/firebase/init.js": "c" * 64}
        actual = [
            {
                "path": item["path"],
                "hash": item["gzipSha256"],
                "status": "ACTIVE",
            }
            for item in manifest["files"]
        ]
        actual.append(
            {"path": "/__/firebase/init.js", "hash": "c" * 64, "status": "ACTIVE"}
        )
        hosting_release.verify_version_inventory(manifest, actual, managed)

        with self.assertRaisesRegex(hosting_release.ReleaseError, "inventory differs"):
            hosting_release.verify_version_inventory(
                manifest,
                actual
                + [{"path": "/unexpected.txt", "hash": "d" * 64, "status": "ACTIVE"}],
                managed,
            )

    def test_review_gate_requires_exact_manifest_hashes(self):
        manifest = self.make_artifact()
        hosting_release._check_review(
            manifest,
            "https://github.com/example/review/1",
            manifest["rawManifestSha256"],
            manifest["gzipUploadManifestSha256"],
            manifest["hostingConfigSha256"],
        )
        with self.assertRaisesRegex(hosting_release.ReleaseError, "raw manifest"):
            hosting_release._check_review(
                manifest,
                "https://github.com/example/review/1",
                "0" * 64,
                manifest["gzipUploadManifestSha256"],
                manifest["hostingConfigSha256"],
            )

    def test_upload_rejects_untrusted_endpoint_before_network_access(self):
        client = hosting_release.HostingClient(
            "never-print-this-token",
            "test-project",
            opener=lambda *_args, **_kwargs: self.fail("unexpected network request"),
        )
        with self.assertRaises(hosting_release.ReleaseError) as raised:
            client.upload(
                "https://example.invalid/upload?token=never-print-this-token",
                "test-site",
                "version",
                "a" * 64,
                b"payload",
            )
        self.assertNotIn("never-print-this-token", str(raised.exception))

    def test_http_diagnostics_do_not_echo_credentials_or_signed_urls(self):
        secret_url = (
            "https://upload-firebasehosting.googleapis.com/upload/file"
            "?signature=never-print-this-url"
        )

        def fail_request(*_args, **_kwargs):
            raise urllib.error.HTTPError(
                secret_url,
                503,
                "unavailable",
                {},
                io.BytesIO(b"never-print-this-response"),
            )

        client = hosting_release.HostingClient(
            "never-print-this-token", "test-project", opener=fail_request
        )
        with self.assertRaises(hosting_release.ReleaseError) as raised:
            client._request("POST", secret_url, b"payload")
        message = str(raised.exception)
        self.assertNotIn("never-print-this-token", message)
        self.assertNotIn("never-print-this-url", message)
        self.assertNotIn("never-print-this-response", message)
        self.assertIn("HTTP 503", message)


if __name__ == "__main__":
    unittest.main()
