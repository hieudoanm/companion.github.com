#!/usr/bin/env python3
"""Fetch @hieudoanm's GitHub following list and write src/data/following.{json,csv}.

Per-account `category`/`subcategory` labels live in
src/data/following-categories.json — a hand-maintained username ->
{category, subcategory} map that this script only reads, never writes,
so manual edits survive regeneration. Both fields are required for every
entry; unmapped accounts fall back to Personal/"" and are logged as
warnings so they can be categorised by hand.

Profile data (name, description) is cached in src/data/following.sqlite so
repeat runs only re-fetch profiles whose `updated_at` is older than 24h.
The following list itself is always fetched fresh so new follows and
unfollows are picked up. Pass --refresh to ignore the cache.

Uses the GitHub REST API. A token is required — the /following endpoint
returns an empty list for unauthenticated requests. Resolution order:
GITHUB_TOKEN, GH_TOKEN, then `gh auth token` if the GitHub CLI is installed.

Usage:
    python3 scripts/get-following.py [username] [--refresh]
"""

import csv
import json
import logging
import os
import sqlite3
import subprocess
import sys
import time
import urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path

API = "https://api.github.com"
LANDING = Path(__file__).resolve().parent.parent
DATA_DIR = LANDING / "src" / "data"
OUT_DIRS = [DATA_DIR]
DB_PATH = DATA_DIR / "following.sqlite"
CACHE_TTL = timedelta(hours=24)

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


def utcnow() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


DB_SCHEMA = """
CREATE TABLE IF NOT EXISTS profiles (
    username     TEXT PRIMARY KEY,
    id           INTEGER,
    name         TEXT NOT NULL DEFAULT '',
    description  TEXT NOT NULL DEFAULT '',
    link         TEXT NOT NULL DEFAULT '',
    type         TEXT NOT NULL DEFAULT '',
    created_at   TEXT NOT NULL,
    updated_at   TEXT NOT NULL
);
"""


def connect_db() -> sqlite3.Connection:
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute(DB_SCHEMA)
    return conn


def fetch_all(username: str, refresh: bool = False) -> list[dict]:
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
    # (users -> name, organizations -> name). Cached in following.sqlite:
    # rows refreshed within CACHE_TTL are reused unless --refresh is passed.
    conn = connect_db()
    try:
        cache = {
            r["username"].lower(): r
            for r in conn.execute(
                "SELECT username, name, description, created_at, updated_at"
                " FROM profiles"
            )
        }
        cutoff = (datetime.now(timezone.utc) - CACHE_TTL).strftime(
            "%Y-%m-%dT%H:%M:%SZ"
        )
        now = utcnow()
        fetched = reused = 0
        for i, e in enumerate(out, 1):
            key = e["username"].lower()
            row = cache.get(key)
            if row and not refresh and row["updated_at"] >= cutoff:
                e["name"] = row["name"]
                e["description"] = row["description"]
                reused += 1
                continue
            kind = "orgs" if e["type"] == "Organization" else "users"
            profile = get(f"/{kind}/{e['username']}")
            if profile is None and row:
                # API error — keep the stale cached values, retry next run
                e["name"] = row["name"]
                e["description"] = row["description"]
                continue
            e["name"] = (profile or {}).get("name") or ""
            e["description"] = (
                (profile or {}).get("bio") or (profile or {}).get("description") or ""
            )
            fetched += 1
            if fetched % 50 == 0:
                log.info("fetched %d profiles (%d cached)", fetched, reused)
            conn.execute(
                "INSERT INTO profiles"
                " (username, id, name, description, link, type, created_at, updated_at)"
                " VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
                " ON CONFLICT(username) DO UPDATE SET"
                "   id=excluded.id, name=excluded.name,"
                "   description=excluded.description, link=excluded.link,"
                "   type=excluded.type, updated_at=excluded.updated_at",
                (
                    e["username"],
                    e["id"],
                    e["name"],
                    e["description"],
                    e["link"],
                    e["type"],
                    row["created_at"] if row else now,
                    now,
                ),
            )

        # Drop rows for accounts no longer followed
        current = {e["username"].lower() for e in out}
        stale = [
            r["username"]
            for r in conn.execute("SELECT username FROM profiles")
            if r["username"].lower() not in current
        ]
        conn.executemany(
            "DELETE FROM profiles WHERE username = ?", [(u,) for u in stale]
        )
        if stale:
            log.info("removed %d unfollowed profiles from cache", len(stale))
        conn.commit()
    finally:
        conn.close()
    log.info(
        "profiles done: %d entries (%d fetched, %d cached <%.0fh)",
        len(out),
        fetched,
        reused,
        CACHE_TTL.total_seconds() / 3600,
    )
    return out


CATEGORIES_PATH = DATA_DIR / "following-categories.json"


def load_categories() -> dict[str, dict[str, str]]:
    if not CATEGORIES_PATH.exists():
        return {}
    raw = json.loads(CATEGORIES_PATH.read_text())
    # Accept legacy flat username -> "Category" values during migration
    return {
        u: v if isinstance(v, dict) else {"category": v, "subcategory": ""}
        for u, v in raw.items()
    }


def main() -> None:
    setup_logging()
    args = [a for a in sys.argv[1:] if not a.startswith("-")]
    refresh = "--refresh" in sys.argv
    username = args[0] if args else "hieudoanm"
    started = time.monotonic()
    log.info("fetching @%s following list%s", username, " (--refresh)" if refresh else "")
    entries = fetch_all(username, refresh=refresh)
    categories = load_categories()
    for e in entries:
        labels = categories.get(e["username"]) or {}
        e["category"] = labels.get("category") or (
            "Personal" if e["type"] == "User" else ""
        )
        e["subcategory"] = labels.get("subcategory") or ""
        if not e["category"] or not e["subcategory"]:
            log.warning(
                "uncategorised: @%s (%s) — add it to %s",
                e["username"],
                e["type"],
                CATEGORIES_PATH.name,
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
                    "subcategory",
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
