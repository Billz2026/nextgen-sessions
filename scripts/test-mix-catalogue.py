#!/usr/bin/env python3
"""Exercise classification, ordering, duration and playlist-fallback rules."""

from __future__ import annotations

import importlib.util
import json
import urllib.error
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
SPEC = importlib.util.spec_from_file_location("update_mixes", ROOT / "scripts" / "update-mixes.py")
assert SPEC and SPEC.loader
module = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(module)


def playlist_item(video_id: str, title: str) -> dict:
    return {
        "snippet": {"title": title},
        "contentDetails": {"videoId": video_id},
        "status": {"privacyStatus": "public"},
    }


sources = {
    "dancehall-source": [
        playlist_item("dancehall04", "Dancehall Mashup IV (Full Dancehall Mix) | NextGen Sessions"),
        playlist_item("dancehall01", "Dancehall Mashup Series I | NextGen Sessions"),
    ],
    "hiphop-source": [playlist_item("hiphopmix01", "Hip-Hop Mash Up Series 1 | NextGen Sessions")],
    "ukrap-source": [playlist_item("ukrapmix001", "UK Rap Mashup Series 1 | NextGen Sessions")],
    "summer-source": [playlist_item("summermix26", "THE SOUND OF SUMMER 2026 | Summer Mix 2026")],
    "bhangra-source": [
        playlist_item("bhangraarc1", "Punjab All Night | NextGen Sessions"),
        playlist_item("qawwalimix1", "Qawwali Nights Vol. 1 | NextGen Sessions"),
        playlist_item("desijunct01", "Desi Junction | NextGen Sessions"),
        {**playlist_item("desiunlist1", "Unlisted Desi Junction | NextGen Sessions"),
         "status": {"privacyStatus": "unlisted"}},
        playlist_item("desifuture1", "Future Desi Junction | NextGen Sessions"),
    ],
    "special-source": [
        playlist_item("mcdsriddim1", "MCDS Riddim | NextGen Sessions"),
        {
            **playlist_item("unlistedmx1", "Unlisted Special Mix | NextGen Sessions"),
            "status": {"privacyStatus": "unlisted"},
        },
    ],
    "uploads-source": [
        playlist_item("grimemix001", "Grime Mash Up Series 1 | NextGen Sessions"),
        playlist_item("bhangramix1", "Bhangra Mix 2026 | NextGen Sessions"),
        playlist_item("-zp1PLcxn5w", "Desi Junction | NextGen Sessions"),
        playlist_item("quickmix001", "Afrobeats Mix 2026 | NextGen Sessions"),
        playlist_item("albumfull01", "Alia Bleu Full Album Mix | NextGen Sessions"),
        playlist_item("shortpromo1", "Grime Mashup Series 2 Teaser"),
        playlist_item("regularsong", "Reeko - A Regular Song | Dancehall 2026"),
    ],
}

assert ("PLFKXfJUlSHf4", "bhangra") in module.MIX_PLAYLISTS
assert ("PLbBX67a5Ae3o", "other") in module.MIX_PLAYLISTS

module.MIX_PLAYLISTS = [
    ("dancehall-source", "dancehall"),
    ("hiphop-source", "hip-hop"),
    ("ukrap-source", "uk-rap"),
    ("summer-source", "summer"),
    ("bhangra-source", "bhangra"),
    ("special-source", "other"),
]
module.UPLOADS_PLAYLIST_ID = "uploads-source"
module.playlist_items = lambda playlist_id: sources[playlist_id]


def details(video_ids: list[str]) -> dict[str, dict]:
    output = {}
    for video_id in video_ids:
        seconds = 2400
        if video_id == "regularsong":
            seconds = 240
        elif video_id == "quickmix001":
            seconds = 480
        output[video_id] = {
            "id": video_id,
            "snippet": {
                "title": next(
                    item["snippet"]["title"]
                    for items in sources.values()
                    for item in items
                    if item["contentDetails"]["videoId"] == video_id
                ),
                "publishedAt": "2999-10-16T17:00:00Z" if video_id == "desifuture1" else "2026-08-01T18:00:00Z",
            },
            "status": {"privacyStatus": "unlisted" if video_id in ("unlistedmx1", "desiunlist1") else "public"},
            "contentDetails": {"duration": f"PT{seconds // 60}M"},
        }
    return output


module.video_details = details
catalogue = module.build_mix_catalogue({})
assert catalogue["total"] == 12, json.dumps(catalogue, indent=2)
assert catalogue["counts"] == {
    "grime": 1,
    "hip-hop": 1,
    "uk-rap": 1,
    "dancehall": 2,
    "summer": 1,
    "bhangra": 5,
    "other": 1,
}
assert [item["id"] for item in catalogue["mixes"] if item["collection"] == "dancehall"] == [
    "dancehall01",
    "dancehall04",
]
ids = {item["id"] for item in catalogue["mixes"]}
assert "bhangraarc1" in ids, "A video in the dedicated Bhangra playlist must classify as Bhangra even without Bhangra in its title"
assert "desijunct01" in ids, "Desi Junction must be discovered without Mix in the title"
assert next(item for item in catalogue["mixes"] if item["id"] == "desijunct01")["collection"] == "bhangra"
assert "desiunlist1" not in ids, "Unlisted Desi Junction must not be published"
assert "desifuture1" not in ids, "Future-dated Desi Junction must not be published early"
assert "qawwalimix1" in ids, "Qawwali Nights must be discovered through the existing Desi playlist"
assert next(item for item in catalogue["mixes"] if item["id"] == "qawwalimix1")["collection"] == "bhangra"
assert "mcdsriddim1" in ids, "MCDS Riddim must be discovered through the special-mixes playlist"
assert next(item for item in catalogue["mixes"] if item["id"] == "mcdsriddim1")["collection"] == "other"
assert "unlistedmx1" not in ids, "Unlisted mixes must remain off the public website"
assert next(item for item in catalogue["mixes"] if item["id"] == "bhangraarc1")["collection"] == "bhangra"
assert "bhangramix1" in ids, "Bhangra full-length mixes must also be discovered from channel uploads"
assert "-zp1PLcxn5w" in ids, "Desi Junction must be discovered in channel uploads even without the word mix"
assert next(item for item in catalogue["mixes"] if item["id"] == "-zp1PLcxn5w")["collection"] == "bhangra"
assert module.classify_title("Desi Junction | NextGen Sessions") == "bhangra"
assert module.classify_title("Qawwali Nights Vol. 1 | NextGen Sessions") == "bhangra"
assert next(item for item in catalogue["mixes"] if item["id"] == "bhangramix1")["collection"] == "bhangra"
assert module.is_published("2999-10-16T17:00:00Z") is False, "Future scheduled mixes must remain excluded"
assert "shortpromo1" not in ids
assert "regularsong" not in ids
assert "quickmix001" not in ids, "Sub-10-minute mixes must not qualify"
assert "albumfull01" not in ids, "Albums must stay in the album catalogue, not the mix catalogue"
assert all(item["contentType"] == "long-mix" for item in catalogue["mixes"])
assert all(item["durationSeconds"] >= 600 for item in catalogue["mixes"])
assert catalogue["contentPolicy"]["shortsAllowed"] is False
assert catalogue["contentPolicy"]["genericMixTitlesAllowed"] is True
assert catalogue["contentPolicy"]["albumsAllowed"] is False


existing = json.loads((ROOT / "mixes.json").read_text(encoding="utf-8"))
module.MIX_PLAYLISTS = [("missing", "dancehall")]
module.UPLOADS_PLAYLIST_ID = "uploads-source"


def unavailable(playlist_id: str) -> list[dict]:
    if playlist_id == "missing":
        raise urllib.error.HTTPError("https://example.test", 404, "Not found", {}, None)
    return []


module.playlist_items = unavailable


def fallback_details(video_ids: list[str]) -> dict[str, dict]:
    return {
        item["id"]: {
            "id": item["id"],
            "snippet": {
                "title": item["title"],
                "publishedAt": "2026-07-01T18:00:00Z",
            },
            "status": {"privacyStatus": "public"},
            "contentDetails": {"duration": "PT40M"},
        }
        for item in existing["mixes"]
        if item["id"] in video_ids
    }


module.video_details = fallback_details
fallback = module.build_mix_catalogue(existing)
expected_dancehall = [
    item for item in existing["mixes"]
    if item.get("collection") == "dancehall"
]
assert fallback["counts"]["dancehall"] == len(expected_dancehall)
fallback_dancehall = [item for item in fallback["mixes"] if item["collection"] == "dancehall"]
assert [item["id"] for item in fallback_dancehall] == [
    item["id"] for item in expected_dancehall
]
assert [item["sequence"] for item in fallback_dancehall] == [
    item.get("sequence", 0) for item in expected_dancehall
]
# Known verified mixes from other collections are also recovered by the
# pinned-ID fallback. They must not invalidate the dancehall outage test.
assert all(item["id"] in {old["id"] for old in existing["mixes"]} for item in fallback["mixes"])

unchanged = {**catalogue, "generatedAt": "2026-08-10T00:00:00Z"}
rebuilt = {**catalogue, "generatedAt": "2026-08-10T01:00:00Z"}
assert module.preserve_generation_time_if_unchanged(rebuilt, unchanged)["generatedAt"] == unchanged["generatedAt"]

changed = {**catalogue, "total": catalogue["total"] + 1, "generatedAt": "2026-08-10T02:00:00Z"}
assert module.preserve_generation_time_if_unchanged(changed, unchanged)["generatedAt"] == "2026-08-10T02:00:00Z"
print("Mix catalogue automation tests passed.")

assert module.parse_tracklist("Tracklist:\n00:00 Intro\n03:15 – Artist — Song\n1:00:05 Final", 4000) == [{"start":0,"title":"Intro"},{"start":195,"title":"Artist — Song"},{"start":3605,"title":"Final"}]
assert module.parse_tracklist("00:00 Intro\n00:00 Duplicate", 1000) == []
assert module.parse_tracklist("00:00 Intro\n99:99 Invalid", 1000) == []
assert module.parse_tracklist("No chapters here", 1000) == []
