"""Accuracy bar for the Broken Link Analyzer (NLP-assisted extraction +
validation): extraction precision AND recall must be >= 95% on the
labelled caption set, and the validation mapping must follow the SRS rule
(only a proven-dead destination is "broken"; 403/429/5xx/timeout are
"unverified", never "broken").

Run:  pytest tests/test_link_extraction.py -q
"""
import httpx
import pytest

from app.link_service import LinkAnalyzerService

EXTRACTION_CASES = [
    ("New reel is out! Shop here https://amzn.in/d/01VZ", ["https://amzn.in/d/01VZ"]),
    ("Get it here amzn.in/d/01VZ", ["https://amzn.in/d/01VZ"]),
    ("Link in bio: linktr.ee/aroha_lmt", ["https://linktr.ee/aroha_lmt"]),
]
EXTRACTION_CASES += [
    ("Watch on youtu.be/dQw4w9WgXcQ", ["https://youtu.be/dQw4w9WgXcQ"]),
    ("My site: www.aroha-shop.com/deals", ["https://www.aroha-shop.com/deals"]),
    ("Check bit.ly/3xYz9Ab for the drop", ["https://bit.ly/3xYz9Ab"]),
    ("New blog: example.ai/blog/launch", ["https://example.ai/blog/launch"]),
    ("Dev log at my-site.dev/notes", ["https://my-site.dev/notes"]),
    (
        "Shop: https://example.com/buy?x=1, also see shop.example.com/sale.",
        ["https://example.com/buy?x=1", "https://shop.example.com/sale"],
    ),
]
EXTRACTION_CASES += [
    ("DM me @shop.com for orders", []),
    ("Follow @aroha_lmt and check #deal.com", []),
    ("Mail me a@b.com for collabs", []),
    ("Link in bio", []),
    ("Out now! (https://example.com/new)", ["https://example.com/new"]),
    ("Get 20% off - https://shop.example.com/sale!", ["https://shop.example.com/sale"]),
]
EXTRACTION_CASES += [
    (
        "See https://example.com/a and https://example.com/b",
        ["https://example.com/a", "https://example.com/b"],
    ),
    ("Same link twice https://example.com/x https://example.com/x", ["https://example.com/x"]),
    ("Version 2.0 is out, e.g. the new edit", []),
    ("Read more at HTTPS://EXAMPLE.COM/UPPER", ["https://example.com/UPPER"]),
]
EXTRACTION_CASES += [
    ("My blog: example.blog/post-1", ["https://example.blog/post-1"]),
    ("My portfolio: aroha-portfolio.site/work", ["https://aroha-portfolio.site/work"]),
    ("Join: discord.gg/aroha", ["https://discord.gg/aroha"]),
    ("No links here, just text and #hashtag @mention", []),
    ("Check this out... https://example.com/page.", ["https://example.com/page"]),
    (
        "Read https://en.wikipedia.org/wiki/Link_(film) for details",
        ["https://en.wikipedia.org/wiki/Link_(film)"],
    ),
    ("Port: https://example.com:8080/path", ["https://example.com:8080/path"]),
    ("Check example.com/path?x=1&y=2", ["https://example.com/path?x=1&y=2"]),
    ("linktr.ee/aroha?fbclid=xyz", ["https://linktr.ee/aroha?fbclid=xyz"]),
    ("UPPER: AMZN.IN/D/01VZ", ["https://amzn.in/D/01VZ"]),
    (
        "Same link, two cases: https://AMZN.IN/d/01VZ and amzn.in/d/01VZ",
        ["https://amzn.in/d/01VZ"],
    ),
    ("Email me at hi@example.com or visit example.com", ["https://example.com"]),
    ("Our store: shop.example.co.uk/sale", ["https://shop.example.co.uk/sale"]),
    ("Short: amzn.to/3abc", ["https://amzn.to/3abc"]),
    ("Deal: https://example.com/sale#section", ["https://example.com/sale#section"]),
    ("Text with (see https://example.com/x) in brackets", ["https://example.com/x"]),
    ("(@shop.com) is not a link but shop.com is", ["https://shop.com"]),
    ("Bio: https://linktr.ee/aroha | shop: https://amzn.in/d/01VZ",
     ["https://linktr.ee/aroha", "https://amzn.in/d/01VZ"]),
    ("i.e. the link is dead, e.g. https://example.com/dead", ["https://example.com/dead"]),
]


@pytest.mark.parametrize("text,expected", EXTRACTION_CASES)
def test_extract_urls_labelled_case(text, expected):
    assert LinkAnalyzerService.extract_urls(text) == expected


def test_extraction_precision_recall_at_least_95_percent():
    """Aggregate bar: precision and recall over the whole labelled set."""
    tp = fp = fn = 0
    for text, expected in EXTRACTION_CASES:
        got = LinkAnalyzerService.extract_urls(text)
        for url in got:
            if url in expected:
                tp += 1
            else:
                fp += 1
        for url in expected:
            if url not in got:
                fn += 1
    precision = tp / (tp + fp) if (tp + fp) else 1.0
    recall = tp / (tp + fn) if (tp + fn) else 1.0
    print(f"\nextraction: precision={precision:.1%} recall={recall:.1%} "
          f"(tp={tp} fp={fp} fn={fn})")
    assert precision >= 0.95, f"precision {precision:.1%} < 95%"
    assert recall >= 0.95, f"recall {recall:.1%} < 95%"


# ---------------------------------------------------------------------------
# 2. Validation mapping: (URL, canned hop, expected validation_result)
#    Transport + DNS are mocked - no real network is used.
# ---------------------------------------------------------------------------
class _FakeResponse:
    def __init__(self, status, url, headers=None):
        self.status_code = status
        self.url = httpx.URL(url)
        self.headers = headers or {}

    @property
    def is_redirect(self):
        return self.status_code in (301, 302, 303, 307, 308) and "location" in self.headers


class _FakeClient:
    def __init__(self, mapping):
        self.mapping = mapping

    def __enter__(self):
        return self

    def __exit__(self, *exc):
        return False

    def get(self, url, follow_redirects=False):
        entry = self.mapping.get(str(url))
        if isinstance(entry, Exception):
            raise entry
        status, headers = entry
        return _FakeResponse(status, url, headers)


def _run_validate(monkeypatch, url, mapping, ssrf_ok=True):
    monkeypatch.setattr(
        LinkAnalyzerService, "is_ssrf_safe",
        classmethod(lambda cls, u: (True, None) if ssrf_ok else (False, "DNS Resolution Failed for host")),
    )
    monkeypatch.setattr(httpx, "Client", lambda *a, **k: _FakeClient(mapping))
    return LinkAnalyzerService.validate_url(url, source_type="caption")


@pytest.mark.parametrize("url,mapping,expected", [
    ("https://example.com/ok", {"https://example.com/ok": (200, {})}, "working"),
    ("https://example.com/moved",
     {"https://example.com/moved": (301, {"location": "https://example.com/ok"}),
      "https://example.com/ok": (200, {})}, "working"),
    ("https://example.com/gone", {"https://example.com/gone": (404, {})}, "broken"),
    ("https://example.com/gone2", {"https://example.com/gone2": (410, {})}, "broken"),
    ("https://example.com/no", {"https://example.com/no": (403, {})}, "unverified"),
    ("https://example.com/slow", {"https://example.com/slow": (429, {})}, "unverified"),
    ("https://example.com/err", {"https://example.com/err": (500, {})}, "unverified"),
    ("https://example.com/timeout",
     {"https://example.com/timeout": httpx.ConnectTimeout(
         "timed out", request=httpx.Request("GET", "https://example.com/timeout"))},
     "unverified"),
])
def test_validation_mapping(monkeypatch, url, mapping, expected):
    result = _run_validate(monkeypatch, url, mapping)
    assert result["validation_result"] == expected, result


def test_validation_dns_failure_is_broken(monkeypatch):
    result = _run_validate(monkeypatch, "https://dead-domain.invalid/x", {}, ssrf_ok=False)
    assert result["validation_result"] == "broken"
    assert result["error_category"] == "dns_failure"
