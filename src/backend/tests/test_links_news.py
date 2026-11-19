﻿from datetime import datetime, timezone

from app import link_service
from app.routers import news

REG = {"name": "Asha", "email": "asha@example.com", "password": "secret123"}


def test_extract_urls():
    text = "Shop: https://example.com/buy?x=1, also see bit.ly/abc and shop.example.com/sale. mail me a@b.com"
    urls = link_service.extract_urls(text)
    assert "https://example.com/buy?x=1" in urls
    assert "https://shop.example.com/sale" in urls
    assert not any("a@b.com" in u for u in urls)


def test_private_hosts_blocked():
    assert link_service.is_safe_host("127.0.0.1") is False
    assert link_service.is_safe_host("169.254.169.254") is False
    code, result, _ = link_service.check_url("http://localhost:8000/admin")
    assert result == "unreachable" and code is None
    assert link_service.check_url("ftp://example.com")[1] == "invalid"


def test_link_analyze_stores_and_isolates_users(client, monkeypatch):
    # Patch the function the endpoint actually calls (LinkAnalyzerService.
    # validate_url) — the old patch targeted check_url, which /links/analyze
    # never uses, so the endpoint hit the real network instead.
    def fake_validate(cls, url, source_type="caption", context_text=None):
        return {
            "detected_url": url,
            "final_url": url,
            "source_type": source_type,
            "is_promotional": True,
            "response_status": 404,
            "validation_result": "broken",
            "error_category": "http_404",
            "issue_description": "Server returned HTTP 404",
            "redirect_count": 0,
            "redirect_chain": [url],
            "response_time_ms": 12.5,
            "analysis_report": {"redirect_chain": [url], "redirect_count": 0, "response_time_ms": 12.5, "final_url": url},
            "checked_at": datetime.now(timezone.utc),
        }

    monkeypatch.setattr(link_service.LinkAnalyzerService, "validate_url", classmethod(fake_validate))
    client.post("/auth/register", json=REG)
    r = client.post("/links/analyze", json={"text": "visit https://example.com/gone"})
    assert r.status_code == 200
    item = r.json()[0]
    assert item["validation_result"] == "broken"
    assert len(client.get("/links/reports").json()) == 1
    assert client.get(f"/links/reports/{item['id']}").status_code == 200

    client.post("/auth/logout")
    client.post("/auth/register", json={**REG, "email": "other@example.com"})
    assert client.get(f"/links/reports/{item['id']}").status_code == 404
    assert client.get("/links/reports").json() == []


def test_link_analyze_requires_input(client):
    client.post("/auth/register", json=REG)
    assert client.post("/links/analyze", json={"text": "no links here"}).status_code == 422


def test_news_refresh_and_list(client, monkeypatch):
    class FakeParsed:
        feed = {"title": "Social Today"}
        entries = [
            {"title": "Instagram launches new feature", "link": "https://x.test/1", "summary": "<p>Hello</p>"},
            {"title": "Algorithm change hits reach", "link": "https://x.test/2", "summary": "x"},
        ]

    monkeypatch.setattr(news.feedparser, "parse", lambda url: FakeParsed())
    monkeypatch.setattr(news.settings, "news_feeds", ["https://feed.test/rss"])
    client.post("/auth/register", json=REG)
    assert client.post("/news/refresh").json()["added"] == 7  # 2 RSS + 5 curated seeds
    assert client.post("/news/refresh").json()["added"] == 0  # deduplicated by URL

    client.post("/auth/logout")  # reading news is public
    items = client.get("/news").json()
    assert len(items) == 7
    assert {i["category"] for i in items} == {"features", "algorithm", "creators", "ai", "policy"}
    alg_titles = [i["title"] for i in client.get("/news", params={"category": "algorithm"}).json()]
    assert len(alg_titles) == 2 and any(t.startswith("Algorithm") for t in alg_titles)
    assert client.get(f"/news/{items[0]['id']}").status_code == 200
    assert client.get("/news/999").status_code == 404
    assert client.get("/news/categories").status_code == 200
    assert len(client.get("/news/trending").json()) == 7



