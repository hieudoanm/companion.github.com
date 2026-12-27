#!/usr/bin/env python3
"""End-to-end capture for the GitHub Companion Rune app.

Launches `e2e/mock_github.py` (canned API data — no real GitHub data) and runs
the debug binary headlessly: Rune's ``--snap`` renders the view tree offscreen
to PNG, while ``--realtime`` gives the local mock API time to answer, so no
window, Screen Recording permission, or real display is needed. Theme is forced
with RUNE_THEME=light|dark, the tab is deep-linked with GITHUB_COMPANION_VIEW,
the API is pointed at the mock via GITHUB_API_BASE, and GITHUB_TOKEN is a dummy
(see src/state.rs).

    python3 e2e/capture.py

Output: e2e/screenshots/{light,dark}/NN-name.png
"""

import argparse
import os
import subprocess
import sys
import time
import urllib.request
from pathlib import Path

APP_DIR = Path(__file__).resolve().parent.parent
E2E_DIR = Path(__file__).resolve().parent
SHOTS = E2E_DIR / "screenshots"
DEFAULT_BINARY = APP_DIR / "target" / "debug" / "github-companion"
MOCK_PORT = "47832"
MOCK_TOKEN = "e2e-mock-token"

# (shot name, GITHUB_COMPANION_VIEW value or None for the connect screen)
SCENARIOS = [
    ("01-connect", None),
    ("02-overview", "overview"),
    ("03-repositories", "repositories"),
    ("04-pull-requests", "pulls"),
    ("05-issues", "issues"),
    ("06-actions", "actions"),
    ("07-artifacts", "artifacts"),
    ("08-releases", "releases"),
    ("09-cron", "cron"),
    ("10-wrapped", "wrapped"),
    ("11-following", "following"),
]

SIZE = "1240x800"  # AppSpec window size (main.rs)
SCALE = "2"


def run(binary: Path, theme: str, name: str, view: str | None,
        api_base: str, at: float) -> bool:
    env = dict(os.environ)
    env["RUNE_THEME"] = theme
    env["GITHUB_API_BASE"] = api_base
    if view is None:
        env.pop("GITHUB_TOKEN", None)
        env.pop("GH_TOKEN", None)
        env.pop("GITHUB_COMPANION_VIEW", None)
    else:
        env["GITHUB_TOKEN"] = MOCK_TOKEN
        env["GITHUB_COMPANION_VIEW"] = view
    out = SHOTS / theme / f"{name}.png"
    out.parent.mkdir(parents=True, exist_ok=True)
    cmd = [
        str(binary),
        "--snap", str(out),
        "--at", str(at),
        "--size", SIZE,
        "--scale", SCALE,
        "--settle",
        "--realtime",
    ]
    proc = subprocess.run(cmd, env=env, capture_output=True, text=True, timeout=180)
    if proc.returncode != 0 or not out.exists():
        print(f"FAIL {theme}/{name}: rc={proc.returncode}\n{proc.stderr[-800:]}")
        return False
    print(f"shot {out}")
    return True


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--binary", type=Path, default=None)
    ap.add_argument("--theme", choices=["light", "dark", "both"], default="both")
    ap.add_argument("--scenario", help="run scenarios whose name starts with this (e.g. 03)")
    ap.add_argument("--at", type=float, default=8.0,
                    help="virtual seconds before capture (API views need more)")
    args = ap.parse_args()

    binary = args.binary or DEFAULT_BINARY
    if not binary.exists():
        sys.exit(f"error: no binary at {binary}; run `cargo build` first")

    themes = ["light", "dark"] if args.theme == "both" else [args.theme]
    api_base = f"http://127.0.0.1:{MOCK_PORT}"

    mock = subprocess.Popen(
        [sys.executable, str(E2E_DIR / "mock_github.py"), "--port", MOCK_PORT],
        stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
    )
    deadline = time.monotonic() + 10
    while time.monotonic() < deadline:
        try:
            with urllib.request.urlopen(f"{api_base}/user", timeout=2) as resp:
                if resp.status == 200:
                    break
        except Exception:
            pass
        time.sleep(0.2)
    else:
        mock.kill()
        sys.exit("error: mock_github.py did not start")

    results = []
    try:
        for theme in themes:
            for name, view in SCENARIOS:
                if args.scenario and not name.startswith(args.scenario):
                    continue
                results.append(run(binary, theme, name, view, api_base, args.at))
    finally:
        mock.terminate()
        try:
            mock.wait(timeout=3)
        except subprocess.TimeoutExpired:
            mock.kill()

    ok = all(results)
    if ok and not args.scenario:
        expected = {f"{name}.png" for name, _ in SCENARIOS}
        for theme in themes:
            for path in (SHOTS / theme).glob("*.png"):
                if path.name not in expected:
                    path.unlink()
    print(f"\n{'PASS' if ok else 'FAIL'}: {sum(results)}/{len(results)} scenarios")
    return 0 if ok else 1


if __name__ == "__main__":
    raise SystemExit(main())
