#!/usr/bin/env python3
"""Regression checks for NextGen Sessions responsive shell and current legal copy."""

from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

mobile_js = (ROOT / "mobile-nav.js").read_text(encoding="utf-8")
mobile_css = (ROOT / "mobile-nav.css").read_text(encoding="utf-8")
metrics = (ROOT / "site-metrics.js").read_text(encoding="utf-8")
privacy = (ROOT / "privacy" / "index.html").read_text(encoding="utf-8")
error_page = (ROOT / "404.html").read_text(encoding="utf-8")
artists = (ROOT / "artists" / "index.html").read_text(encoding="utf-8")
submit = (ROOT / "submit.html").read_text(encoding="utf-8")

# Mobile navigation must remain a real menu rather than the old horizontal-scroll fallback.
for label in ("Home", "Artists", "Releases", "Genres", "Mixes", "About", "Submit", "YouTube"):
    assert f"label: '{label}'" in mobile_js, f"Mobile navigation missing {label}"
assert "key === 'genres'" in mobile_js, "Mobile Genres active-state detection is missing"
assert "label: 'Featured'" not in mobile_js, "Old Featured-only mobile navigation has returned"
assert "@media(max-width:1199px)" in mobile_css, "Mobile navigation breakpoint is missing"
assert ".nav-toggle" in mobile_css, "Mobile menu toggle styling is missing"
assert "body.ngs-menu-open{overflow:hidden}" in mobile_css, "Mobile menu body lock is missing"
assert ".nav-backdrop" in mobile_css, "Mobile menu backdrop is missing"

# Shared runtime must activate the mobile shell and normalize the premium footer.
assert "/mobile-nav.css?v=" in metrics, "Shared runtime no longer loads mobile navigation styles"
assert "/mobile-nav.js?v=" in metrics, "Shared runtime no longer loads mobile navigation script"
assert "standardizeFooter" in metrics, "Canonical footer standardization is missing"
for href in (
    "/artists/",
    "/releases/",
    "/genres/",
    "/mixes/",
    "/submit.html",
    "/privacy/",
    "https://www.youtube.com/@NextGenSessions",
    "https://www.tiktok.com/@nextgensessions",
    "https://www.instagram.com/next.gensessions/",
    "mailto:contact@nextgensessions.com",
):
    assert href in metrics, f"Canonical footer missing {href}"

# 404 must remain fully accessible and inherit the responsive runtime.
assert '<meta name="viewport"' in error_page, "404 page lost its mobile viewport"
assert 'class="skip-link"' in error_page, "404 page lost its skip link"
assert 'id="main-content"' in error_page, "404 page main landmark is missing"
assert '/site-metrics.js' in error_page, "404 page is not covered by responsive/global runtime"
assert 'href="/genres/"' in error_page, "404 static navigation is missing Genres"

# Privacy copy must describe the current TikTok-first DM submission workflow, not the retired form.
assert "TikTok DM, with Instagram DM as an alternative" in privacy, "Privacy page does not describe current submission channels"
assert "does not collect or transmit its contents" in privacy, "Privacy page must clarify that the message template stays local"
for stale in ("Cloudflare Turnstile", "transactional email provider sends the confirmation", "The form is protected"):
    assert stale not in privacy, f"Retired submission-system copy remains in Privacy: {stale}"
# The exact legal-copy date changes whenever the notice is legitimately updated. Validate the
# presence/format marker rather than pinning a calendar date, otherwise an unrelated Privacy edit
# can halt the automated music catalogue publication pipeline.
assert "<strong>Last updated:</strong>" in privacy, "Privacy update marker is missing"

# Artist landing uses evergreen copy while retaining all crawlable profiles.
import json
import re

roster_source = (ROOT / "artists.js").read_text(encoding="utf-8")
roster_match = re.search(r"window\.NGS_ARTISTS\s*=\s*(\[[\s\S]*?\]);", roster_source)
assert roster_match, "Cannot read official artist roster"
roster_count = len(json.loads(roster_match.group(1)))
assert "Discover Our Artists" in artists, "Evergreen artist landing heading missing"
assert 'id="rosterPageStatus"' in artists, "Accessible roster pagination status missing"
assert len(re.findall(r'class="artist-roster-card(?:\s|")', artists)) == roster_count, "Static roster must retain every artist"
assert 'id="artistGenre"' in artists and 'id="artistSearch"' in artists, "Artist discovery controls missing"
assert "Published profile pages open directly" not in artists, "Old artist-profile wording remains"
assert 'href="/genres/"' in artists, "Artists static navigation is missing Genres"

# Submit should be usable and complete even before shared JavaScript enhancement runs.
assert '<meta name="viewport"' in submit, "Submit page lost its mobile viewport"
assert 'href="/genres/"' in submit, "Submit static navigation is missing Genres"
assert 'aria-current="page" href="/submit.html"' in submit, "Submit active navigation state is missing"
for href in ("/artists/", "/releases/", "/genres/", "/mixes/", "/privacy/", "mailto:contact@nextgensessions.com"):
    assert href in submit, f"Submit static footer missing {href}"
assert '/site-metrics.js' in submit, "Submit page lost shared responsive runtime"
assert 'data-submit-channel="tiktok"' in submit, "TikTok submission link missing"
assert 'data-submit-channel="instagram"' in submit, "Instagram fallback missing"
assert submit.index('data-submit-channel="tiktok"') < submit.index('data-submit-channel="instagram"'), "TikTok must precede Instagram"
assert 'id="submission-template"' in submit and 'id="copy-template"' in submit, "Copyable message template missing"
assert '<form' not in submit, "Retired website submission form has returned"
assert 'mailto:submissions@nextgensessions.com' not in submit, "Public music submissions should use DMs, not email"
assert '"submission_dm_click"' in submit, "Submission click tracking is missing"

print("Responsive shell QA passed: navigation, footer, 404, Privacy, Artists and Submit")
