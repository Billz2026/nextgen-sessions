#!/usr/bin/env python3
"""Verify genre discovery pages ship useful crawlable HTML before JavaScript."""

from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

LANES = {
    "uk-rap-grime": {"groups": {"UK Rap & Grime"}, "artist_terms": {"uk rap", "grime"}},
    "hip-hop-g-funk": {"groups": {"Hip-Hop / G-Funk"}, "artist_terms": {"hip-hop", "g-funk"}},
    "us-drill": {"groups": {"US Drill"}, "artist_terms": {"us drill"}},
    "pop": {"groups": {"Pop"}, "artist_terms": {"pop"}},
    "dancehall": {"groups": {"Dancehall"}, "artist_terms": {"dancehall"}},
    "reggae-lovers-rock": {"groups": {"Reggae", "Lovers Rock"}, "artist_terms": {"reggae", "lovers rock"}},
    "rnb-soul": {"groups": {"R&B & Soul"}, "artist_terms": {"r&b"}},
    "global-sounds": {
        "groups": {"Asian", "Arabic", "Late Night Afro", "Late Night Vibes"},
        "artist_terms": {"punjabi", "south asian", "arabic", "afro"},
    },
}

payload = json.loads((ROOT / "releases.json").read_text(encoding="utf-8"))
releases = payload.get("releases", [])
assert releases, "Release catalogue is empty"

artists_source = (ROOT / "artists.js").read_text(encoding="utf-8")
start = artists_source.find("[")
end = artists_source.find("];", start)
assert start >= 0 and end > start, "Could not parse artists.js catalogue"
artists = json.loads(artists_source[start : end + 1])
assert artists, "Artist catalogue is empty"

for slug, lane in LANES.items():
    lane_releases = [item for item in releases if item.get("group") in lane["groups"]]
    lane_artists = [
        artist
        for artist in artists
        if any(term in str(artist.get("genre", "")).lower() for term in lane["artist_terms"])
    ]
    assert lane_releases, f"{slug} has no releases"
    assert lane_artists, f"{slug} has no artists"

    page = ROOT / "genres" / slug / "index.html"
    html = page.read_text(encoding="utf-8")

    assert 'data-static-genre="true"' in html, f"{slug} must ship a pre-rendered genre hub"
    assert "genre-loading" not in html, f"{slug} still ships a loading-only placeholder"
    assert f"data-hub-release-count>{len(lane_releases)}<" in html, f"{slug} release count is stale"
    assert f"data-hub-artist-count>{len(lane_artists)}<" in html, f"{slug} artist count is stale"

    latest = lane_releases[0]
    assert latest["url"] in html, f"{slug} latest release link is missing"
    assert f'/api/release-image?id={latest["id"]}' in html, f"{slug} latest artwork is missing"

    expected_cards = lane_releases[:8]
    assert html.count('class="genre-release-card"') == len(expected_cards), f"{slug} must expose its latest release cards"
    for release in expected_cards:
        assert release["url"] in html, f"{slug} is missing release {release['title']}"
        assert f'data-video-id="{release["id"]}"' in html, f"{slug} is missing release video ID {release['id']}"

    assert html.count('class="genre-artist-card') == len(lane_artists), f"{slug} must expose every matching artist"
    for artist in lane_artists:
        assert f'/artists/{artist["slug"]}/' in html, f"{slug} is missing artist {artist['name']}"

    related = [other for other in LANES if other != slug][:3]
    for other in related:
        assert f'href="/genres/{other}/"' in html, f"{slug} is missing related genre {other}"

    if slug == "uk-rap-grime":
        expected_title = "New UK Rap Music &amp; Artists 2026 | NextGen Sessions"
        expected_description = (
            "Discover new independent UK rap artists and original 2026 music on NextGen Sessions, "
            "from London rap and melodic records to estate storytelling and grime."
        )
        assert f"<title>{expected_title}</title>" in html, "UK Rap search title is stale"
        assert f'content="{expected_description}"' in html, "UK Rap search description is stale"
        assert f'property="og:title" content="{expected_title}"' in html, "UK Rap Open Graph title is stale"
        assert f'name="twitter:title" content="{expected_title}"' in html, "UK Rap Twitter title is missing or stale"
        assert 'data-search-growth="uk-rap-grime"' in html, "UK Rap search-growth section is missing"
        assert "Discover new independent UK rap artists" in html, "UK Rap hero does not target artist discovery"
        assert "New UK rap music 2026" in html, "UK Rap 2026 discovery context is missing"
        assert "Discover independent UK rap artists and original 2026 releases." in html, "UK Rap discovery heading is missing"
        assert 'href="/artists/renz-cole/"' in html, "UK Rap discovery does not route to Renz Cole"
        assert 'href="/artists/reiss/"' in html, "UK Rap discovery does not route to Reiss"
        assert 'href="/mixes/uk-rap-mashup-series-1/"' in html, "UK Rap discovery does not route to the UK Rap mix"

    if slug == "hip-hop-g-funk":
        expected_title = "New Hip-Hop &amp; G-Funk Music 2026 | NextGen Sessions"
        expected_description = (
            "Discover independent hip-hop artists and original 2026 releases on NextGen Sessions, "
            "from New York storytelling to West Coast hip-hop, G-Funk and cinematic rap."
        )
        assert f"<title>{expected_title}</title>" in html, "Hip-Hop/G-Funk search title is stale"
        assert f'content="{expected_description}"' in html, "Hip-Hop/G-Funk search description is stale"
        assert f'property="og:title" content="{expected_title}"' in html, "Hip-Hop/G-Funk Open Graph title is stale"
        assert f'name="twitter:title" content="{expected_title}"' in html, "Hip-Hop/G-Funk Twitter title is missing or stale"
        assert 'data-search-growth="hip-hop-g-funk"' in html, "Hip-Hop/G-Funk search-growth section is missing"
        assert "From Queens storytelling to West Coast G-Funk." in html and "Discover independent hip-hop artists" in html, "Hip-Hop/G-Funk discovery content missing"
        assert "New hip-hop &amp; G-Funk 2026" in html, "Hip-Hop/G-Funk 2026 discovery context is missing"
        assert "Discover independent hip-hop artists and original 2026 releases." in html, "Hip-Hop/G-Funk discovery heading is missing"
        assert 'href="/artists/jay-starks/"' in html, "Hip-Hop/G-Funk discovery does not route to Jay Starks"
        assert 'href="/artists/alonzo-ray/"' in html, "Hip-Hop/G-Funk discovery does not route to Alonzo Ray"
        assert 'href="/artists/voss-carter/"' in html, "Hip-Hop/G-Funk discovery does not route to Voss Carter"

    if slug == "dancehall":
        expected_title = "New Dancehall Music &amp; Artists 2026 | NextGen Sessions"
        expected_description = (
            "Discover new independent dancehall artists and original 2026 music on NextGen Sessions, "
            "from Jamaican gully records and melodic dancehall to bashment mixes."
        )
        assert f"<title>{expected_title}</title>" in html, "Dancehall search title is stale"
        assert f'content="{expected_description}"' in html, "Dancehall search description is stale"
        assert f'property="og:title" content="{expected_title}"' in html, "Dancehall Open Graph title is stale"
        assert f'name="twitter:title" content="{expected_title}"' in html, "Dancehall Twitter title is missing or stale"
        assert 'data-search-growth="dancehall"' in html, "Dancehall search-growth section is missing"
        assert "Original Jamaican dancehall." in html and "Discover new independent dancehall artists" in html, "Dancehall discovery content missing"
        assert "New dancehall music 2026" in html, "Dancehall 2026 discovery context is missing"
        assert "Discover independent dancehall artists and original 2026 releases." in html, "Dancehall discovery heading is missing"
        assert 'href="/artists/kemarco/"' in html, "Dancehall discovery does not route to Kemarco"
        assert 'href="/artists/reeko/"' in html, "Dancehall discovery does not route to Reeko"
        assert 'href="/mixes/dancehall-mashups/"' in html, "Dancehall discovery does not route to the Dancehall mix"

    if slug == "reggae-lovers-rock":
        expected_title = "New Reggae &amp; Lovers Rock Music 2026 | NextGen Sessions"
        expected_description = (
            "Discover independent reggae and lovers rock artists and original 2026 releases on NextGen Sessions, "
            "from reflective roots reggae to warm Jamaican love songs."
        )
        assert f"<title>{expected_title}</title>" in html, "Reggae/Lovers Rock search title is stale"
        assert f'content="{expected_description}"' in html, "Reggae/Lovers Rock search description is stale"
        assert f'property="og:title" content="{expected_title}"' in html, "Reggae/Lovers Rock Open Graph title is stale"
        assert f'name="twitter:title" content="{expected_title}"' in html, "Reggae/Lovers Rock Twitter title is missing or stale"
        assert 'data-search-growth="reggae-lovers-rock"' in html, "Reggae/Lovers Rock search-growth section is missing"
        assert "Discover independent reggae and lovers rock artists" in html, "Reggae/Lovers Rock hero does not target artist discovery"
        assert "New reggae &amp; lovers rock 2026" in html, "Reggae/Lovers Rock 2026 discovery context is missing"
        assert "Discover independent reggae and lovers rock artists in 2026." in html, "Reggae/Lovers Rock discovery heading is missing"
        assert 'href="/artists/omari-v/"' in html, "Reggae/Lovers Rock discovery does not route to Omari V"
        assert 'href="/artists/darian-gayle/"' in html, "Reggae/Lovers Rock discovery does not route to Darian Gayle"
        assert 'href="/artists/zion-daley/"' in html, "Reggae/Lovers Rock discovery does not route to Zion Daley"

    if slug == "rnb-soul":
        expected_title = "New R&amp;B Music &amp; Artists 2026 | NextGen Sessions"
        expected_description = (
            "Discover new independent R&amp;B artists and original 2026 releases on NextGen Sessions, "
            "from late-night contemporary R&amp;B to polished soul and emotionally precise songwriting."
        )
        assert f"<title>{expected_title}</title>" in html, "R&B search title is stale"
        assert f'content="{expected_description}"' in html, "R&B search description is stale"
        assert f'property="og:title" content="{expected_title}"' in html, "R&B Open Graph title is stale"
        assert f'name="twitter:title" content="{expected_title}"' in html, "R&B Twitter title is missing or stale"
        assert 'data-search-growth="rnb-soul"' in html, "R&B search-growth section is missing"
        assert "Discover new independent R&amp;B artists" in html, "R&B hero does not target artist discovery"
        assert "New R&amp;B music 2026" in html, "R&B 2026 discovery context is missing"
        assert "Discover independent R&amp;B artists and original 2026 releases." in html, "R&B discovery heading is missing"
        assert 'href="/artists/alia-bleu/"' in html, "R&B discovery does not route to Alia Bleu"
        assert 'href="/artists/nyah-rae/"' in html, "R&B discovery does not route to Nyah Rae"
        assert 'href="/artists/zara-veli/"' in html, "R&B discovery does not route to Zara Veli"

    if slug == "global-sounds":
        expected_title = "Punjabi, Arabic &amp; Afro Music 2026 | NextGen Sessions"
        expected_description = (
            "Discover independent Punjabi and South Asian, Arabic and Afro-led music from NextGen Sessions, "
            "with original 2026 releases and artist profiles in one global hub."
        )
        assert f"<title>{expected_title}</title>" in html, "Global Sounds search title is stale"
        assert f'content="{expected_description}"' in html, "Global Sounds search description is stale"
        assert f'property="og:title" content="{expected_title}"' in html, "Global Sounds Open Graph title is stale"
        assert f'name="twitter:title" content="{expected_title}"' in html, "Global Sounds Twitter title is missing or stale"
        assert 'data-search-growth="global-sounds"' in html, "Global Sounds search-growth section is missing"
        assert "Discover independent Punjabi, South Asian, Arabic and Afro-led music" in html, "Global Sounds hero is too generic"
        assert "Punjabi, Arabic &amp; Afro music 2026" in html, "Global Sounds 2026 discovery context is missing"
        assert "Explore independent Punjabi, Arabic and Afro-led music in 2026." in html, "Global Sounds discovery heading is missing"
        assert 'href="/artists/asif-sultaan/"' in html, "Global Sounds discovery does not route to Asif Sultaan"
        assert 'href="/artists/manny-virk/"' in html, "Global Sounds discovery does not route to Manny Virk"
        assert 'href="/artists/leila-nour/"' in html, "Global Sounds discovery does not route to Leila Nour"
        assert 'href="/artists/marlo-saint/"' in html, "Global Sounds discovery does not route to Marlo Saint"
        assert "without pretending they are one genre" in html, "Global Sounds must preserve distinct-lane framing"

landing = (ROOT / "genres" / "index.html").read_text(encoding="utf-8")
assert 'data-static-genres-index="true"' in landing, "Genre landing page must be pre-rendered"
assert 'data-static-genres-index="true"' in landing, "Genre directory must remain crawlable"
assert landing.count('class="genre-hub-card"') == len(LANES), "Genre directory must expose every division"

for slug, lane in LANES.items():
    lane_releases = [item for item in releases if item.get("group") in lane["groups"]]
    lane_artists = [
        artist
        for artist in artists
        if any(term in str(artist.get("genre", "")).lower() for term in lane["artist_terms"])
    ]
    expected = f"{len(lane_releases)} releases · {len(lane_artists)} artists"
    assert f'href="/genres/{slug}/"' in landing, f"Genre directory link missing for {slug}"
    assert f'/api/release-image?id={lane_releases[0]["id"]}&amp;size=card' in landing, f"Genre landing artwork is stale for {slug}"

print(f"Static genre render passed: {len(LANES)} hubs, {len(releases)} releases and {len(artists)} artists are crawlable.")
