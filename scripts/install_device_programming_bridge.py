#!/usr/bin/env python3
"""Install and start the user-scoped macOS Admin programming bridge."""

import argparse
import json
import os
from pathlib import Path
import plistlib
import shutil
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.request

import device_programming_bridge as bridge


LABEL = "com.fairwayrefresh.device-programming-bridge"
INSTALL_DIR = Path.home() / "Library" / "Application Support" / "Fairway Refresh" / "Device Programming"
PLIST_PATH = Path.home() / "Library" / "LaunchAgents" / f"{LABEL}.plist"
DEFAULT_COMMISSIONING_DIR = Path.home() / "fairway-builds" / "usb-commissioning-20261110-r2"
REQUIRED_PROBE_RS_VERSION = "probe-rs 0.31.0 "


def resolve_probe_rs(explicit_path=None):
    executable = explicit_path or shutil.which("probe-rs")
    if not executable:
        raise RuntimeError("Install the approved probe-rs 0.31.0 tool before workstation setup.")
    resolved = Path(executable).expanduser().resolve(strict=True)
    if not resolved.is_file() or not os.access(resolved, os.X_OK):
        raise RuntimeError("The configured probe-rs executable is unavailable.")
    result = subprocess.run(
        [str(resolved), "--version"], capture_output=True, text=True, timeout=10, check=True
    )
    if not result.stdout.startswith(REQUIRED_PROBE_RS_VERSION):
        raise RuntimeError("Workstation setup requires the validated probe-rs 0.31.0 executable.")
    return resolved


def launch_agent(python, bridge_path, commissioning_dir, probe_rs):
    return {
        "Label": LABEL,
        "ProgramArguments": [str(python), str(bridge_path)],
        "EnvironmentVariables": {
            "FAIRWAY_USB_COMMISSIONING_DIR": str(commissioning_dir),
            "FAIRWAY_PROBE_RS": str(probe_rs),
        },
        "RunAtLoad": True,
        "KeepAlive": True,
        "WorkingDirectory": str(INSTALL_DIR),
        "StandardOutPath": str(INSTALL_DIR / "bridge.stdout.log"),
        "StandardErrorPath": str(INSTALL_DIR / "bridge.stderr.log"),
    }


def wait_until_ready(timeout=10):
    request = urllib.request.Request(
        f"http://{bridge.HOST}:{bridge.PORT}/v1/status",
        headers={"Origin": bridge.ADMIN_ORIGIN},
    )
    deadline = time.monotonic() + timeout
    last_error = None
    while time.monotonic() < deadline:
        try:
            with urllib.request.urlopen(request, timeout=1) as response:
                status = json.loads(response.read())
                if response.status == 200 and status == {"ready": True, "version": 1}:
                    return
                raise RuntimeError("The local programming service returned an unexpected status.")
        except (OSError, urllib.error.URLError) as error:
            last_error = error
            time.sleep(0.25)
    raise RuntimeError("The local programming service did not become ready.") from last_error


def install(commissioning_dir=DEFAULT_COMMISSIONING_DIR, probe_rs=None):
    if sys.platform != "darwin":
        raise RuntimeError("The Admin programming bridge installer supports macOS only.")
    python = Path(sys.executable).resolve(strict=True)
    if sys.version_info < (3, 9):
        raise RuntimeError("Workstation setup requires Python 3.9 or later.")
    commissioner = Path(commissioning_dir).expanduser().resolve(strict=True)
    bridge.load_commissioning_bundle(str(commissioner))
    executable = resolve_probe_rs(probe_rs)

    INSTALL_DIR.mkdir(parents=True, exist_ok=True, mode=0o700)
    INSTALL_DIR.chmod(0o700)
    PLIST_PATH.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
    bridge_path = INSTALL_DIR / "device_programming_bridge.py"
    provisioner_path = INSTALL_DIR / "provision_device_identity.py"

    def install_source(source, destination):
        descriptor, temporary_name = tempfile.mkstemp(prefix=".device-programming-", dir=INSTALL_DIR)
        temporary = Path(temporary_name)
        try:
            with os.fdopen(descriptor, "wb") as target, source.open("rb") as original:
                shutil.copyfileobj(original, target)
            temporary.chmod(0o600)
            temporary.replace(destination)
        finally:
            temporary.unlink(missing_ok=True)

    install_source(Path(__file__).with_name(bridge_path.name), bridge_path)
    install_source(Path(__file__).with_name(provisioner_path.name), provisioner_path)

    descriptor, temporary_name = tempfile.mkstemp(
        prefix=f".{LABEL}.", suffix=".plist", dir=PLIST_PATH.parent
    )
    temporary = Path(temporary_name)
    try:
        with os.fdopen(descriptor, "wb") as target:
            plistlib.dump(
                launch_agent(python, bridge_path, commissioner, executable),
                target,
                fmt=plistlib.FMT_XML,
                sort_keys=True,
            )
        temporary.chmod(0o600)
        temporary.replace(PLIST_PATH)
    finally:
        temporary.unlink(missing_ok=True)

    domain = f"gui/{os.getuid()}"
    subprocess.run(
        ["launchctl", "bootstrap", domain, str(PLIST_PATH)],
        check=True, capture_output=True, text=True, timeout=10,
    )
    wait_until_ready()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--commissioning-dir", type=Path, default=DEFAULT_COMMISSIONING_DIR)
    parser.add_argument("--probe-rs", help="Exact executable path; otherwise resolved once from PATH.")
    args = parser.parse_args()
    try:
        install(args.commissioning_dir, args.probe_rs)
    except (OSError, RuntimeError, subprocess.SubprocessError, ValueError) as error:
        print(f"Programming bridge setup failed: {error}", file=sys.stderr)
        return 1
    print("Admin programming bridge installed and ready.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
