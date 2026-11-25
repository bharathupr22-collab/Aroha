"""Tests for zero-token YouTube Creator & Media Auditor router."""

from unittest.mock import patch
import pytest

REG = {"name": "Test Creator", "email": "creator@example.com", "password": "securePass123"}


MOCK_CHANNEL_INFO = {
    "channel_id": "UC_TEST_CHANNEL_123",
    "title": "Aroha Creator Studio",
    "avatar_url": "https://yt3.googleusercontent.com/avatar.jpg",
    "subscribers": 54200,
    "channel_url": "https://www.youtube.com/@arohacreator",
    "videos": [
        {
            "id": "vid_001",
            "title": "Mastering Agentic Workflows & Clean Architecture",
            "url": "https://www.youtube.com/watch?v=vid_001",
            "thumbnail": "https://i.ytimg.com/vi/vid_001/hqdefault.jpg",
            "published_at": "2026-11-15T12:00:00Z",
            "duration_sec": 720,
            "views": 15400,
            "likes": 1280,
            "comments": 142,
            "description": "Check out our site at https://example.com/site and resources at https://example.com/missing",
            "audio_status": "Audio Intact",
            "has_audio": True,
        },
        {
            "id": "vid_002",
            "title": "Silent B-Roll Reel Without Audio Stream",
            "url": "https://www.youtube.com/watch?v=vid_002",
            "thumbnail": "https://i.ytimg.com/vi/vid_002/hqdefault.jpg",
            "published_at": "2026-11-18T10:00:00Z",
            "duration_sec": 45,
            "views": 4200,
            "likes": 210,
            "comments": 15,
            "description": "No links here, just clean cinematic footage.",
            "audio_status": "Audio Missing / Muted",
            "has_audio": False,
        },
    ],
}


def test_youtube_flow(client):
    # 1. Register and login
    r_reg = client.post("/auth/register", json=REG)
    assert r_reg.status_code == 201

    # Initially no channel connected
    r_acc = client.get("/youtube/account")
    assert r_acc.status_code == 404

    # Mock LinkAnalyzerService.validate_url to prevent slow TCP timeouts in sandbox
    mock_val = {
        "validation_result": "working",
        "response_status": 200,
        "final_url": "https://example.com",
        "response_time_ms": 45.2,
        "redirect_chain": [],
    }

    # 2. Connect channel with mocked yt-dlp extractor
    with patch("app.routers.youtube._extract_channel_and_videos", return_value=MOCK_CHANNEL_INFO), \
         patch("app.routers.youtube.LinkAnalyzerService.validate_url", return_value=mock_val):
        r_conn = client.post("/youtube/connect", json={"handle": "@arohacreator", "max_videos": 6})
        assert r_conn.status_code == 200
        data = r_conn.json()
        assert data["status"] == "connected"
        assert data["account"]["username"] == "@arohacreator"
        assert data["stats"]["subscribers"] == 54200
        assert data["stats"]["videos_scanned"] == 2
        assert len(data["videos"]) == 2

    # 3. GET /youtube/account
    r_acc2 = client.get("/youtube/account")
    assert r_acc2.status_code == 200
    acc_data = r_acc2.json()
    assert acc_data["username"] == "@arohacreator"
    assert acc_data["subscribers"] == 54200

    # 4. GET /youtube/analytics
    r_an = client.get("/youtube/analytics")
    assert r_an.status_code == 200
    an_data = r_an.json()
    assert an_data["summary"]["subscribers"] == 54200
    assert an_data["summary"]["recent_views"] == 19600  # 15400 + 4200
    assert an_data["summary"]["videos_scanned"] == 2
    assert len(an_data["videos"]) == 2
    assert len(an_data["history"]) >= 1

    # 5. GET /youtube/videos
    r_vids = client.get("/youtube/videos")
    assert r_vids.status_code == 200
    vids_data = r_vids.json()
    assert len(vids_data) == 2
    assert vids_data[0]["id"] in ("vid_001", "vid_002")

    # 6. POST /youtube/sync
    with patch("app.routers.youtube._extract_channel_and_videos", return_value=MOCK_CHANNEL_INFO), \
         patch("app.routers.youtube.LinkAnalyzerService.validate_url", return_value=mock_val):
        r_sync = client.post("/youtube/sync")
        assert r_sync.status_code == 200
        sync_data = r_sync.json()
        assert sync_data["status"] == "connected"

    # 7. POST /youtube/check-link
    with patch("app.routers.youtube.LinkAnalyzerService.validate_url", return_value=mock_val):
        r_chk = client.post("/youtube/check-link", json={"url": "https://example.com"})
        assert r_chk.status_code == 200
        chk_data = r_chk.json()
        assert "url" in chk_data
        assert "is_broken" in chk_data

    # 8. GET /youtube/trends
    class MockFeed:
        entries = [
            {
                "title": "New YouTube Policy in India - TechTimes",
                "summary": "YouTube creators India policy update",
                "link": "https://example.com/news1",
                "published": "Sat, 21 Nov 2026 09:00:00 GMT",
                "source": {"title": "TechTimes"},
            }
        ]

    with patch("app.routers.youtube.feedparser.parse", return_value=MockFeed()):
        r_tr = client.get("/youtube/trends")
        assert r_tr.status_code == 200
        tr_data = r_tr.json()
        assert isinstance(tr_data, list)
        assert len(tr_data) > 0

    # 8.5 GET /youtube/export-dataset
    r_exp = client.get("/youtube/export-dataset")
    assert r_exp.status_code == 200
    assert "text/csv" in r_exp.headers.get("content-type", "")
    assert "channel_handle,subscribers,video_id" in r_exp.text
    assert "@arohacreator" in r_exp.text

    # 8.6 GET /youtube/dataset-stats
    r_ds = client.get("/youtube/dataset-stats")
    assert r_ds.status_code == 200
    ds_data = r_ds.json()
    assert "total_records" in ds_data
    assert ds_data["total_records"] >= 10000
    assert "benchmarks" in ds_data
    assert "cleaned_videos" in ds_data["datasets"]

    # 9. POST /youtube/deep-audit/{video_id}
    deep_payload = {
        "video_id": "vid_001",
        "has_audio": False,
        "audio_status": "Audio Loss / Silent Track",
        "rms_db": -120.5,
        "silence_ratio": 1.0,
        "audio_deep_audited": True,
        "offset_ms": 352.0,
        "lipsync_status": "Drift Detected",
        "lipsync_confidence": 0.88,
        "lipsync_deep_audited": True,
        "diagnostic": "Audio leads video stream by 352.0 ms.",
    }
    with patch("app.routers.youtube._deep_audit_single_video", return_value=deep_payload):
        r_deep = client.post("/youtube/deep-audit/vid_001")
        assert r_deep.status_code == 200
        d_json = r_deep.json()
        assert d_json["audio_status"] == "Audio Loss / Silent Track"
        assert d_json["rms_db"] == -120.5
        assert d_json["silence_ratio"] == 1.0
        assert d_json["offset_ms"] == 352.0
        assert d_json["lipsync_status"] == "Drift Detected"
        assert d_json["issues_flagged"] == 2

    vids_after = client.get("/youtube/videos").json()
    v1 = next(v for v in vids_after if v["id"] == "vid_001")
    assert v1["rms_db"] == -120.5
    assert v1["silence_ratio"] == 1.0
    assert v1["offset_ms"] == 352.0
    assert v1["lipsync_status"] == "Drift Detected"

    # 10. POST /youtube/disconnect
    r_disc = client.post("/youtube/disconnect")
    assert r_disc.status_code == 200
    assert r_disc.json()["status"] == "disconnected"

    # Account now returns 404
    assert client.get("/youtube/account").status_code == 404


def test_scrape_youtube_channel_videos_and_shorts_dedup():
    """Verify _scrape_youtube_channel fetches /videos and /shorts, deduplicates, and interleaves."""
    from app.routers.youtube import _scrape_youtube_channel

    class FakeYDL:
        def __init__(self, opts):
            self.opts = opts

        def __enter__(self):
            return self

        def __exit__(self, exc_type, exc, tb):
            return False

        def extract_info(self, url, download=False):
            if url.endswith("/videos"):
                return {
                    "channel_id": "UC_XYZ",
                    "channel": "Demo",
                    "channel_follower_count": 120,
                    "entries": [{"id": "aaaaaaaaaaa"}, {"id": "bbbbbbbbbbb"}],
                }
            if url.endswith("/shorts"):
                return {
                    "channel_id": "UC_XYZ",
                    "channel": "Demo",
                    "entries": [{"id": "bbbbbbbbbbb"}, {"id": "ccccccccccc"}],
                }
            vid = url.split("v=")[-1]
            return {
                "title": f"Title {vid}",
                "duration": 30,
                "view_count": 10,
                "like_count": 2,
                "comment_count": 1,
                "description": "",
                "formats": [{"acodec": "mp4a.40.2"}],
            }

    with patch("yt_dlp.YoutubeDL", FakeYDL):
        info = _scrape_youtube_channel("@demo", max_videos=6)
        ids = [v["id"] for v in info["videos"]]
        assert ids == ["aaaaaaaaaaa", "bbbbbbbbbbb", "ccccccccccc"]
