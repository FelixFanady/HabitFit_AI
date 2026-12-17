"""Pencarian video tutorial lewat YouTube Data API v3, dengan cache agar kuota hemat.

Satu pencarian memakai 100 unit dari kuota gratis 10.000 unit per hari (sekitar 100 pencarian).
Hasil disimpan 24 jam per kata kunci, jadi menu atau gerakan yang sama tidak mencari ulang.
"""

from __future__ import annotations

from collections import OrderedDict
import html
import json
import logging
import threading
import time
from typing import Any
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import urlopen

logger = logging.getLogger("habitfit.youtube")

SEARCH_URL = "https://www.googleapis.com/youtube/v3/search"
CACHE_TTL_SECONDS = 24 * 3600
CACHE_SIZE = 500
MAX_RESULTS = 3


class YouTubeError(RuntimeError):
    pass


class YouTubeSearch:
    def __init__(self) -> None:
        self._cache: OrderedDict[str, tuple[float, list[dict[str, str]]]] = OrderedDict()
        self._lock = threading.Lock()

    def search(self, query: str, api_key: str) -> list[dict[str, str]]:
        key = " ".join(query.lower().split())[:100]
        now = time.time()
        with self._lock:
            hit = self._cache.get(key)
            if hit and now - hit[0] < CACHE_TTL_SECONDS:
                self._cache.move_to_end(key)
                return hit[1]
        videos = self._fetch(key, api_key)
        with self._lock:
            self._cache[key] = (now, videos)
            while len(self._cache) > CACHE_SIZE:
                self._cache.popitem(last=False)
        return videos

    @staticmethod
    def _fetch(query: str, api_key: str) -> list[dict[str, str]]:
        params = urlencode(
            {
                "part": "snippet",
                "type": "video",
                "maxResults": MAX_RESULTS,
                "q": query,
                "relevanceLanguage": "id",
                "regionCode": "ID",
                "safeSearch": "strict",
                "videoEmbeddable": "true",
                "key": api_key,
            }
        )
        try:
            with urlopen(f"{SEARCH_URL}?{params}", timeout=10) as response:
                body: dict[str, Any] = json.loads(response.read().decode("utf-8"))
        except (HTTPError, URLError, TimeoutError, ValueError) as error:
            # Jangan catat URL: isinya memuat API key.
            logger.warning("Pencarian YouTube gagal: %s", type(error).__name__)
            raise YouTubeError("Pencarian YouTube gagal.") from error
        return parse_search(body)


def parse_search(body: dict[str, Any]) -> list[dict[str, str]]:
    videos = []
    for item in body.get("items") or []:
        video_id = str((item.get("id") or {}).get("videoId") or "")
        snippet = item.get("snippet") or {}
        if not video_id:
            continue
        thumbs = snippet.get("thumbnails") or {}
        thumb = (thumbs.get("medium") or thumbs.get("default") or {}).get("url", "")
        videos.append(
            {
                "id": video_id,
                # Judul dari API memakai entitas HTML (&#39;, &amp;).
                "title": html.unescape(str(snippet.get("title") or ""))[:120],
                "channel": html.unescape(str(snippet.get("channelTitle") or ""))[:60],
                "thumbnail": str(thumb),
            }
        )
    return videos
