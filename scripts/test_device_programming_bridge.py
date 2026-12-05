import base64
import hashlib
import json
from pathlib import Path
import sys
import tempfile
import unittest
from unittest import mock
import types

sys.path.insert(0, str(Path(__file__).resolve().parent))
import device_programming_bridge as bridge  # noqa: E402
import install_device_programming_bridge as installer  # noqa: E402


DEVICE_ID = "FRB-9001"
DEVICE_KEY = base64.urlsafe_b64encode(bytes(range(32))).decode("ascii").rstrip("=")
RELEASE_ID = "OTA-1.0-r4"
VERSION = "1.0.0+4"


def image_bytes():
    image = bytearray(128)
    image[:4] = bytes((0x3D, 0xB8, 0xF3, 0x96))
    image[20:28] = bytes((1, 0, 0, 0, 4, 0, 0, 0))
    return bytes(image)


def request_payload(mode="update"):
    image = image_bytes()
    payload = {
        "device_id": DEVICE_ID,
        "release_id": RELEASE_ID,
        "version_string": VERSION,
        "sha256": hashlib.sha256(image).hexdigest(),
        "signing_fingerprint": bridge.SIGNING_FINGERPRINT,
        "programming_compatibility": bridge.COMPATIBILITY_ID,
        "artifact_base64": base64.b64encode(image).decode("ascii"),
        "mode": mode,
    }
    if mode == "initialize":
        payload["one_time_credential"] = DEVICE_KEY
    return payload


class FirmwareValidationTests(unittest.TestCase):
    def test_accepts_exact_approved_image_header_digest_and_version(self):
        result = bridge.validate_firmware_image(request_payload())
        self.assertEqual(result[:3], (DEVICE_ID, RELEASE_ID, VERSION))
        self.assertEqual(result[3], image_bytes())

    def test_rejects_digest_version_and_signing_mismatches(self):
        for field, value in (
            ("sha256", "0" * 64),
            ("version_string", "1.0.0+5"),
            ("signing_fingerprint", "untrusted"),
        ):
            payload = request_payload()
            payload[field] = value
            with self.subTest(field=field), self.assertRaises(ValueError):
                bridge.validate_firmware_image(payload)

    def test_initial_install_requires_provisioned_credential_and_compatible_release(self):
        payload = request_payload("initialize")
        self.assertEqual(bridge.validate_firmware_image(payload)[0], DEVICE_ID)
        payload.pop("one_time_credential")
        with self.assertRaisesRegex(ValueError, "Provision Device"):
            bridge.validate_firmware_image(payload)
        payload = request_payload("initialize")
        payload["programming_compatibility"] = "0" * 64
        with self.assertRaisesRegex(ValueError, "compatible"):
            bridge.validate_firmware_image(payload)

    def test_routine_update_rejects_credentials_and_usb_only_release(self):
        payload = request_payload()
        payload["one_time_credential"] = DEVICE_KEY
        with self.assertRaisesRegex(ValueError, "must not include"):
            bridge.validate_firmware_image(payload)
        payload = request_payload()
        payload["release_id"] = "OTA-0.1-r4"
        with self.assertRaisesRegex(ValueError, "OTA-capable"):
            bridge.validate_firmware_image(payload)


class ProgrammingSequenceTests(unittest.TestCase):
    def test_storage_preserving_update_never_erases_or_commissions(self):
        calls = []
        with tempfile.TemporaryDirectory() as directory:
            with mock.patch.object(bridge, "discover_single_probe", return_value="probe-1"), \
                 mock.patch.object(bridge, "run_probe",
                                   side_effect=lambda _exe, _serial, command, *args:
                                   calls.append((command, args))), \
                 mock.patch.object(bridge.subprocess, "run") as subprocess_run:
                result = bridge.program(
                    request_payload(), None, "/probe-rs", lambda *_: None
                )
            self.assertEqual(list(Path(directory).iterdir()), [])
        self.assertEqual([command for command, _ in calls], ["download", "reset"])
        self.assertIn("--base-address", calls[0][1])
        self.assertNotIn("--allow-erase-all", calls[0][1])
        self.assertEqual(result["device_id"], DEVICE_ID)
        self.assertEqual(result["release_id"], RELEASE_ID)
        subprocess_run.assert_not_called()

    def test_initial_install_reuses_protected_storage_commissioning_sequence(self):
        calls = []
        transaction_calls = []
        phases = []
        connection = mock.Mock()
        with tempfile.TemporaryDirectory() as directory:
            commissioner_hex = Path(directory) / "commissioner.hex"
            commissioner_hex.write_text(":00000001FF\n", encoding="ascii")
            with mock.patch.object(bridge, "discover_single_probe", return_value="probe-1"), \
                 mock.patch.object(bridge, "load_commissioning_bundle",
                                   return_value=(Path(directory) / "commissioner.bin", commissioner_hex)), \
                 mock.patch.object(bridge, "run_probe",
                                   side_effect=lambda _exe, _serial, command, *args:
                                   calls.append((command, args))), \
                 mock.patch.object(bridge.commissioning, "connect_commissioner",
                                   return_value=connection), \
                 mock.patch.object(bridge.commissioning, "transaction",
                                   side_effect=lambda conn, operation, *args:
                                   transaction_calls.append(operation)):
                bridge.program(
                    request_payload("initialize"), directory, "/probe-rs",
                    lambda phase, _message: phases.append(phase),
                )
        self.assertEqual([command for command, _ in calls],
                         ["erase", "download", "reset", "reset", "download", "reset"])
        self.assertIn("--allow-erase-all", calls[0][1])
        self.assertEqual(transaction_calls, [b"P", b"V", b"V"])
        self.assertIn("credential_installation", phases)
        self.assertIn("commissioning_verified", phases)
        self.assertEqual(connection.close.call_count, 2)

    def test_failed_programming_does_not_create_persistent_device_lockout(self):
        calls = []

        def fail_write(*_args):
            command = _args[2]
            calls.append(command)
            if len(calls) == 1:
                raise RuntimeError("write failed")

        with tempfile.TemporaryDirectory() as directory:
            with mock.patch.object(bridge, "discover_single_probe", return_value="probe-1"), \
                 mock.patch.object(bridge, "run_probe", side_effect=fail_write):
                with self.assertRaisesRegex(RuntimeError, "write failed"):
                    bridge.program(request_payload(), None, "/probe-rs", lambda *_: None)
                result = bridge.program(request_payload(), None, "/probe-rs", lambda *_: None)
            self.assertEqual(list(Path(directory).iterdir()), [])
            self.assertEqual(result["device_id"], DEVICE_ID)
            self.assertEqual(calls, ["download", "download", "reset"])

    def test_service_rejects_non_loopback_and_missing_commissioning_package(self):
        with self.assertRaisesRegex(RuntimeError, "loopback"):
            bridge.serve(host="0.0.0.0")
        with mock.patch.object(
            bridge.subprocess, "run",
            return_value=types.SimpleNamespace(stdout="probe-rs 0.31.0 (test)"),
        ), mock.patch.dict(bridge.os.environ, {"FAIRWAY_USB_COMMISSIONING_DIR": ""}):
            with self.assertRaisesRegex(RuntimeError, "package is not configured"):
                bridge.serve(probe_rs="/usr/bin/true")

    def test_installer_pins_resolved_tool_paths_in_user_scoped_launch_agent(self):
        agent = installer.launch_agent(
            Path("/opt/python3"),
            Path("/Users/test/Library/Application Support/Fairway Refresh/Device Programming/bridge.py"),
            Path("/Users/test/fairway-builds/usb-commissioning"),
            Path("/Users/test/.cargo/bin/probe-rs"),
        )
        self.assertEqual(agent["ProgramArguments"][0], "/opt/python3")
        self.assertEqual(agent["EnvironmentVariables"]["FAIRWAY_PROBE_RS"],
                         "/Users/test/.cargo/bin/probe-rs")
        self.assertEqual(agent["EnvironmentVariables"]["FAIRWAY_USB_COMMISSIONING_DIR"],
                         "/Users/test/fairway-builds/usb-commissioning")
        self.assertNotIn("FAIRWAY_PROGRAMMING_STATE_DIR", agent["EnvironmentVariables"])
        self.assertTrue(agent["RunAtLoad"])
        self.assertTrue(agent["KeepAlive"])

    def test_installer_accepts_only_validated_probe_rs_version(self):
        with tempfile.TemporaryDirectory() as directory:
            executable = Path(directory) / "probe-rs"
            executable.write_text("test executable", encoding="ascii")
            executable.chmod(0o700)
            with mock.patch.object(
                installer.subprocess, "run",
                return_value=types.SimpleNamespace(stdout="probe-rs 0.31.0 (test)"),
            ):
                self.assertEqual(installer.resolve_probe_rs(str(executable)), executable.resolve())
            with mock.patch.object(
                installer.subprocess, "run",
                return_value=types.SimpleNamespace(stdout="probe-rs 0.32.0 (test)"),
            ), self.assertRaisesRegex(RuntimeError, "requires the validated"):
                installer.resolve_probe_rs(str(executable))


if __name__ == "__main__":
    unittest.main()
