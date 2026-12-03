import io
import json
import tempfile
import unittest
import urllib.error
from pathlib import Path

import hosting_release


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
