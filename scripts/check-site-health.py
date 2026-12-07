#!/usr/bin/env python3
"""Independent NextGen Sessions catalogue/deployment health check.

Runs on GitHub Actions without third-party packages. Never publishes data or
changes releases; it reports errors and leaves publication to verified jobs.
"""
from __future__ import annotations

import argparse
import json
import os
import re
import subprocess
import sys
import time
from datetime import datetime, timezone
from pathlib import Path
from html.parser import HTMLParser
from urllib.error import HTTPError, URLError
from urllib.parse import urljoin, urlparse, parse_qs
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]
BASE_URL = os.environ.get("NEXTGEN_SITE_URL", "https://nextgensessions.com").rstrip("/") + "/"
DEPLOY_GRACE_SECONDS = 3600
RELEASE_GRACE_SECONDS = 7200
ERRORS: list[str] = []


def check(condition: bool, message: str) -> None:
    if condition:
        print("PASS:", message)
    else:
        ERRORS.append(message)
        print("FAIL:", message)


def load_json(relative: str) -> dict:
    return json.loads((ROOT / relative).read_text(encoding="utf-8"))


def read(relative: str) -> str:
    return (ROOT / relative).read_text(encoding="utf-8")


def safe_id(value: object) -> bool:
    return re.fullmatch(r"[A-Za-z0-9_-]{11}", str(value or "")) is not None


def artist_has_release(source: str, ident: str, detail: str) -> bool:
    """Accept playable links or the verified detail page, not artwork or text alone."""
    if not safe_id(ident):
        return False

    class ReleaseLinks(HTMLParser):
        found = False

        def handle_starttag(self, tag, attrs):
            attributes = dict(attrs)
            if tag == "iframe":
                url = urlparse(attributes.get("src") or "")
                if url.scheme == "https" and url.hostname in {
                    "www.youtube.com", "youtube.com", "www.youtube-nocookie.com", "youtube-nocookie.com"
                } and url.path == f"/embed/{ident}":
                    self.found = True
            elif tag == "a":
                url = urlparse(attributes.get("href") or "")
                if detail.startswith("/releases/") and detail != "/releases/" and (
                    not url.netloc and not url.scheme and url.path == detail
                ):
                    self.found = True
                elif url.scheme == "https" and url.hostname in {"www.youtube.com", "youtube.com"} and (
                    url.path == "/watch" and parse_qs(url.query).get("v") == [ident]
                ):
                    self.found = True

    parser = ReleaseLinks()
    parser.feed(source)
    return parser.found


def published_seconds(value: str) -> float | None:
    try:
        return datetime.fromisoformat(value.replace("Z", "+00:00")).timestamp()
    except (ValueError, TypeError, AttributeError):
        return None


def repo_commit_age() -> float:
    try:
        stamp = subprocess.check_output(
            ["git", "log", "-1", "--format=%ct"], cwd=ROOT, text=True, timeout=8
        ).strip()
        return max(0, time.time() - int(stamp))
    except (OSError, ValueError, subprocess.SubprocessError):
        return 0


def fetch_live(relative: str) -> str:
    url = urljoin(BASE_URL, relative.lstrip("/"))
    for attempt in range(3):
        try:
            req = Request(
                url,
                headers={
                    "User-Agent": "NextGenSessionsSiteHealth/1.0",
                    "Accept": "text/html,application/json,text/css,*/*",
                    "Cache-Control": "no-cache",
                },
            )
            with urlopen(req, timeout=18) as response:
                result = response.read(4_000_000)
                if len(result) >= 4_000_000:
                    raise ValueError("Response exceeds safe health-check size limit")
                return result.decode("utf-8", "replace")
        except (HTTPError, URLError, OSError, ValueError) as exc:
            if attempt == 2:
                ERRORS.append(f"GET {url} failed after retries: {exc}")
                return ""
            time.sleep(3 * (attempt + 1))
    return ""


def roster_paths(source: str) -> list[str]:
    return re.findall(
        r'<a\b[^>]*\bclass="artist-roster-card(?:\s[^"]*)?"[^>]*\bhref="(/artists/[a-z0-9-]+/)"',
        source,
    )


def run(local_only: bool = False) -> None:
    releases = load_json("releases.json").get("releases", [])
    mixes = load_json("mixes.json").get("mixes", [])
    albums = load_json("albums.json").get("albums", [])
    feed = load_json("latest-feed.json").get("latest") or {}
    index = read("index.html")

    check(bool(releases), "Verified releases catalogue is populated")
    check(len({r.get("id") for r in releases}) == len(releases),
          "Verified release IDs are unique")
    check(safe_id(feed.get("id")), "Latest upload has a valid YouTube ID")
    check(feed.get("contentType") in ("full-release", "long-mix", "album"),
          "Latest upload is a supported full-length content type")

    # Ensure the three newest content catalogues can agree with the independent
    # YouTube uploads feed. Respect feed/API propagation delays.
    by_type = {"full-release": releases, "long-mix": mixes, "album": albums}
    kind = feed.get("contentType")
    ident = str(feed.get("id") or "")
    pub = published_seconds(str(feed.get("published") or ""))
    is_due = pub is not None and time.time() - pub >= RELEASE_GRACE_SECONDS
    verified = next((r for r in by_type.get(kind, []) if r.get("id") == ident), None)
    if is_due:
        check(verified is not None,
              f"Latest published {kind} {ident} appears in its verified catalogue")
    else:
        print("INFO: Latest upload is within the 2-hour YouTube/playlist grace period")

    # Detect a "successful" automation that has left the Latest feed behind
    # another already-verified song, album or mix. A two-hour grace period
    # avoids false alarms while YouTube and Cloudflare propagate new releases.
    newest_verified = max(
        (
            (stamp, item.get("id"))
            for item in [*releases, *mixes, *albums]
            if safe_id(item.get("id"))
            for stamp in [published_seconds(str(item.get("published") or ""))]
            if stamp is not None and stamp <= time.time()
        ),
        default=None,
    )
    if newest_verified and time.time() - newest_verified[0] >= RELEASE_GRACE_SECONDS:
        check(
            pub is not None and pub >= newest_verified[0],
            "Latest upload feed is at least as recent as the newest verified "
            f"release/mix/album ({newest_verified[1]})",
        )

    # Pure source checks are safe to run on every push, even before production deploys.
    roster = roster_paths(read("artists/index.html"))
    check(bool(roster) and len(roster) == len(set(roster)),
          "Artist directory has unique published roster cards")
    check(all((ROOT / path.lstrip("/") / "index.html").is_file() for path in roster),
          "Published artist cards link to existing profiles")
    check(".discography-art{display:block" in read("artist-discography.css"),
          "Artist artwork has an explicit visible layout")

    if verified and kind == "full-release":
        detail = str(verified.get("url") or "")
        if detail.startswith("/releases/") and detail.endswith("/"):
            local_path = detail.lstrip("/") + "index.html"
            check((ROOT / local_path).is_file() and ident in read(local_path),
                  f"Latest release page exists and links to video {ident}")

        # Only require a matched artist profile when the roster already has one.
        slug = re.sub(r"[^a-z0-9]+", "-", str(verified.get("artist") or "").lower()).strip("-")
        artist_relative = f"artists/{slug}/index.html"
        if (ROOT / artist_relative).is_file():
            artist_page = read(artist_relative)
            check(artist_has_release(artist_page, ident, detail),
                  f"{verified.get('artist')} profile links to its published track")
            check("/site-metrics.js" in artist_page,
                  f"{verified.get('artist')} profile loads mobile navigation")
        else:
            print(f"INFO: {verified.get('artist')} needs an onboarded artist profile: {slug}")

    if local_only:
        return

    # The main-branch commit may be newer than the Cloudflare deployment.
    # A newly uploaded video also needs time for playlist and Pages sync.
    homepage = fetch_live("/")
    live_releases_raw = fetch_live("/releases.json")
    live_feed_raw = fetch_live("/latest-feed.json")
    api_releases_raw = fetch_live("/api/releases")
    api_latest_raw = fetch_live("/api/latest")
    artist_directory = fetch_live("/artists/")
    check("<html" in homepage.lower(), "Production homepage returns HTML")
    check("<html" in artist_directory.lower(), "Production artist directory returns HTML")

    try:
        live_releases = json.loads(live_releases_raw).get("releases", [])
        check(isinstance(live_releases, list) and len(live_releases) >= 80,
              "Production release catalogue is readable and complete")
    except (ValueError, AttributeError):
        ERRORS.append("Production /releases.json is not valid release-catalogue JSON")
        live_releases = []
    try:
        live_feed = json.loads(live_feed_raw).get("latest") or {}
        check(safe_id(live_feed.get("id")), "Production Latest feed has a valid video ID")
        print("INFO: Production Latest feed video ID:", live_feed.get("id"))
    except (ValueError, AttributeError):
        ERRORS.append("Production /latest-feed.json is not valid Latest-feed JSON")
        live_feed = {}

    # A Cloudflare Function can silently return a tiny hard-coded fallback even
    # while static /releases.json is current; validate both serving routes.
    try:
        api_releases = json.loads(api_releases_raw).get("releases", [])
        check(isinstance(api_releases, list) and len(api_releases) >= 80,
              "Cloudflare /api/releases serves the full release catalogue (not a stale fallback)")
    except (ValueError, AttributeError):
        ERRORS.append("Cloudflare /api/releases did not return usable JSON")
    try:
        api_latest = json.loads(api_latest_raw).get("latest") or {}
        check(safe_id(api_latest.get("id")),
              "Cloudflare /api/latest returns a playable verified video ID")
        print("INFO: Production /api/latest video ID:", api_latest.get("id"))
    except (ValueError, AttributeError):
        ERRORS.append("Cloudflare /api/latest did not return usable JSON")

    if repo_commit_age() >= DEPLOY_GRACE_SECONDS:
        live_roster = roster_paths(artist_directory)
        check(bool(roster) and len(live_roster) == len(roster) and set(live_roster) == set(roster),
              f"Production artist roster matches the deployed profiles ({len(roster)})")
        if is_due and verified and kind == "full-release":
            check(ident in {r.get("id") for r in live_releases},
                  f"Production catalogue includes published YouTube video {ident}")
            check(ident == live_feed.get("id"),
                  f"Production Latest feed matches verified GitHub feed ({ident})")
            # Only require the static home fallback when local generation picks this video.
            if f'data-video-id="{ident}"' in index:
                check(f'data-video-id="{ident}"' in homepage,
                      f"Production homepage advertises the latest release ({ident})")
            detail = str(verified.get("url") or "")
            if detail.startswith("/releases/") and detail.endswith("/"):
                remote_page = fetch_live(detail)
                check(f"/embed/{ident}" in remote_page or f'data-video-id="{ident}"' in remote_page,
                      f"Production release page can launch verified video {ident}")
            slug = re.sub(r"[^a-z0-9]+", "-", str(verified.get("artist") or "").lower()).strip("-")
            artist_relative = f"artists/{slug}/index.html"
            if (ROOT / artist_relative).is_file():
                live_artist = fetch_live(f"/artists/{slug}/")
                check(artist_has_release(live_artist, ident, detail),
                      f"Production artist profile links to latest verified video {ident}")
                check("/site-metrics.js" in live_artist,
                      f"Production artist profile loads responsive navigation")
    else:
        print("INFO: GitHub commit is younger than 60 minutes; allowing deployment propagation")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--local-only", action="store_true",
                        help="Validate checked-out files without calling the production domain")
    args = parser.parse_args()
    try:
        run(args.local_only)
    except (OSError, ValueError, KeyError, json.JSONDecodeError) as exc:
        ERRORS.append(f"Health check could not complete: {exc}")
    if ERRORS:
        print("\nWEBSITE HEALTH FAILURES:")
        for message in ERRORS:
            print(" -", message)
        sys.exit(1)
    print("\nNextGen website health check passed.")
