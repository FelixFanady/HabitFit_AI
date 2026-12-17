"""Ringkasan satu kalimat dari keluaran panjang agen spesialis."""

from __future__ import annotations

import re

MAX_SUMMARY_CHARS = 140
FALLBACK_SUMMARY = "Saran utama belum tersedia."

_HEADING_RE = re.compile(r"^\s*(?:#{1,6}\s*)?[*_]*\s*ringkasan\s+utama\s*[*_]*\s*:?\s*[*_]*\s*(.*)$", re.I)
_PREFIX_RE = re.compile(r"^(?:status keamanan|saran utama|rekomendasi|ringkasan)\s*:\s*", re.I)
_SENTENCE_END_RE = re.compile(r"(?<=[.!?])\s+(?=[A-Z0-9\"'(])")
_AUDIT_HEADING_RE = re.compile(r"^\s*(?:#{1,6}\s*)?[*_]*\s*pertimbangan\s+auditabel", re.I)


def _strip_markdown(line: str) -> str:
    text = re.sub(r"^\s*(?:#{1,6}\s*|[-*•]\s+|\d+[.)]\s+)", "", line)
    text = re.sub(r"[*_`]+", "", text)
    text = _PREFIX_RE.sub("", text.strip())
    return " ".join(text.split())


def shorten_to_one_sentence(text: str, max_chars: int = MAX_SUMMARY_CHARS) -> str:
    """Ambil kalimat pertama dan potong di batas kata bila masih terlalu panjang."""
    text = " ".join(text.split())
    if not text:
        return text
    first = _SENTENCE_END_RE.split(text, maxsplit=1)[0].strip()
    if len(first) <= max_chars:
        return first
    cut = first[: max_chars - 1].rsplit(" ", 1)[0].rstrip(",;:-– ")
    return cut + "…"


def extract_summary(markdown_text: str, max_chars: int = MAX_SUMMARY_CHARS) -> str:
    """Kesimpulan satu kalimat dari keluaran agen.

    Urutan: teks tepat di bawah heading "Ringkasan utama" (termasuk bila dibungkus tanda
    markdown atau satu baris dengan judulnya), lalu baris terakhir yang bukan judul bagian.
    """
    cleaned = re.sub(r"```(?:text|markdown)?|```", "", markdown_text).strip()
    lines = [ln for ln in cleaned.splitlines() if ln.strip()]

    candidate = ""
    for index, line in enumerate(lines):
        match = _HEADING_RE.match(line)
        if not match:
            continue
        inline = _strip_markdown(match.group(1))
        if inline:
            candidate = inline
        elif index + 1 < len(lines):
            candidate = _strip_markdown(lines[index + 1])
        break

    if not candidate:
        for line in reversed(lines):
            stripped = _strip_markdown(line)
            is_heading = line.lstrip().startswith("#") or stripped.endswith(":")
            if stripped and not is_heading and not _AUDIT_HEADING_RE.match(line):
                candidate = stripped
                break

    summary = shorten_to_one_sentence(candidate, max_chars)
    return summary or FALLBACK_SUMMARY


MAX_COORDINATOR_CHARS = 110
_CLAUSE_BREAKS = (",", ";", " dan ", " serta ", " lalu ", " agar ", " supaya ")


def coordinator_message(text: object, max_chars: int = MAX_COORDINATOR_CHARS) -> str:
    """Pesan Coordinator di Beranda: satu kalimat utuh yang diakhiri titik, tanpa elipsis.

    Bila model menulis terlalu panjang, kalimat dipotong di batas anak kalimat (koma, "dan",
    "agar", ...) supaya yang tersisa tetap kalimat lengkap, bukan potongan kata.
    """
    flat = _strip_markdown(" ".join(str(text or "").split()))
    first = _SENTENCE_END_RE.split(flat, maxsplit=1)[0].strip().rstrip("…")
    if not first:
        return ""
    if len(first) > max_chars:
        head = first[:max_chars]
        cut = max(head.rfind(mark) for mark in _CLAUSE_BREAKS)
        first = head[:cut] if cut >= max_chars * 0.4 else head.rsplit(" ", 1)[0]
        first = first.rstrip(",;:-– ")
    if first[-1] not in ".!?":
        first += "."
    return first[0].upper() + first[1:]


KEYWORD_FIELDS = ("nutrition", "safety", "movement", "habit", "progress")
MAX_KEYWORD_WORDS = 5
MAX_KEYWORD_CHARS = 36


def normalize_keywords(raw: object) -> dict[str, str]:
    """Rapikan `keywords` dari model: hanya string, tanpa markdown, maksimal 5 kata."""
    if not isinstance(raw, dict):
        return {}
    result: dict[str, str] = {}
    for field in KEYWORD_FIELDS:
        value = raw.get(field)
        if not isinstance(value, str):
            continue
        text = " ".join(re.sub(r"[*_`#]+", "", value).split()).strip(" .;:-")
        if not text:
            continue
        text = " ".join(text.split(" ")[:MAX_KEYWORD_WORDS])
        if len(text) > MAX_KEYWORD_CHARS:
            text = text[: MAX_KEYWORD_CHARS - 1].rsplit(" ", 1)[0].rstrip(",;:- ") + "…"
        result[field] = text[0].upper() + text[1:]
    return result