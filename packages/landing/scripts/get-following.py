#!/usr/bin/env python3
"""Fetch @hieudoanm's GitHub following list and write src/data/following.{json,csv}.

Per-account `category` labels live in src/data/following-categories.json —
a hand-maintained username -> category map that this script only reads,
never writes, so manual edits survive regeneration.

Uses the GitHub REST API. A token is required — the /following endpoint
returns an empty list for unauthenticated requests. Resolution order:
GITHUB_TOKEN, GH_TOKEN, then `gh auth token` if the GitHub CLI is installed.

Usage:
    python3 scripts/get-following.py [username]   # default: hieudoanm
"""

import csv
import json
import logging
import os
import subprocess
import sys
import time
import urllib.request
from pathlib import Path

API = "https://api.github.com"
LANDING = Path(__file__).resolve().parent.parent
OUT_DIRS = [LANDING / "src" / "data"]

log = logging.getLogger("get-following")


def setup_logging() -> None:
    handler = logging.StreamHandler(sys.stderr)
    handler.setFormatter(
        logging.Formatter(
            "%(asctime)s %(levelname)-7s %(message)s",
            datefmt="%Y-%m-%d %H:%M:%S",
        )
    )
    root = logging.getLogger()
    root.handlers[:] = [handler]
    root.setLevel(logging.INFO)


def get_token() -> str | None:
    token = os.environ.get("GITHUB_TOKEN") or os.environ.get("GH_TOKEN")
    if token:
        return token
    try:
        return (
            subprocess.check_output(["gh", "auth", "token"], stderr=subprocess.DEVNULL)
            .decode()
            .strip()
            or None
        )
    except (OSError, subprocess.CalledProcessError):
        return None


def fetch_all(username: str) -> list[dict]:
    token = get_token()
    if not token:
        log.error("no token — set GITHUB_TOKEN/GH_TOKEN or log in with `gh auth login`")
        sys.exit(1)
    headers = {
        "Accept": "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "Authorization": f"Bearer {token}",
        "User-Agent": "get-following.py",
    }

    def get(path: str) -> dict | list | None:
        req = urllib.request.Request(f"{API}{path}", headers=headers)
        try:
            with urllib.request.urlopen(req) as res:
                return json.load(res)
        except urllib.error.HTTPError as e:
            log.warning("GET %s -> %s", path, e.code)
            return None

    entries = []
    page = 1
    while True:
        batch = get(f"/users/{username}/following?per_page=100&page={page}")
        if not batch:
            break
        log.info("following page %d: %d entries", page, len(batch))
        entries.extend(
            {
                "username": u["login"],
                "id": u["id"],
                "link": u["html_url"],
                "type": u["type"],
            }
            for u in batch
        )
        page += 1
    # Dedupe case-insensitively, preserving API order
    seen, out = set(), []
    for e in entries:
        if e["username"].lower() not in seen:
            seen.add(e["username"].lower())
            out.append(e)

    # The /following list response has no display name; fetch each profile
    # (users -> name, organizations -> name).
    for i, e in enumerate(out, 1):
        kind = "orgs" if e["type"] == "Organization" else "users"
        profile = get(f"/{kind}/{e['username']}")
        e["name"] = (profile or {}).get("name") or ""
        e["description"] = (
            (profile or {}).get("bio") or (profile or {}).get("description") or ""
        )
        if i % 50 == 0:
            log.info("fetched %d/%d profiles", i, len(out))
    log.info("profiles done: %d entries", len(out))
    return out


CATEGORIES_PATH = LANDING / "src" / "data" / "following-categories.json"


def load_categories() -> dict[str, str]:
    if not CATEGORIES_PATH.exists():
        return {}
    return json.loads(CATEGORIES_PATH.read_text())


def main() -> None:
    setup_logging()
    username = sys.argv[1] if len(sys.argv) > 1 else "hieudoanm"
    started = time.monotonic()
    log.info("fetching @%s following list", username)
    entries = fetch_all(username)
    categories = load_categories()
    for e in entries:
        e["category"] = categories.get(e["username"]) or (
            "Personal" if e["type"] == "User" else ""
        )
    entries.sort(key=lambda e: (e["type"], e["category"], e["username"].lower()))
    mapped = sum(1 for e in entries if e["username"] in categories)
    log.info(
        "%d/%d entries mapped via %s",
        mapped,
        len(entries),
        CATEGORIES_PATH.name,
    )
    for out_dir in OUT_DIRS:
        out_dir.mkdir(parents=True, exist_ok=True)

        json_path = out_dir / "following.json"
        json_path.write_text(json.dumps(entries, indent=2) + "\n")

        csv_path = out_dir / "following.csv"
        with csv_path.open("w", newline="") as f:
            writer = csv.DictWriter(
                f,
                fieldnames=[
                    "username",
                    "id",
                    "name",
                    "description",
                    "link",
                    "type",
                    "category",
                ],
            )
            writer.writeheader()
            writer.writerows(entries)

        log.info("wrote %s", json_path.relative_to(LANDING))
        log.info("wrote %s", csv_path.relative_to(LANDING))

    users = sum(1 for e in entries if e["type"] == "User")
    elapsed = time.monotonic() - started
    log.info(
        "%s: %d entries (%d orgs, %d users) in %.1fs",
        username,
        len(entries),
        len(entries) - users,
        users,
        elapsed,
    )


if __name__ == "__main__":
    main()
