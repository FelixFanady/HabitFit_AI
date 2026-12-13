"""Tes ringkasan satu kalimat untuk layar Diskusi Agen."""

from __future__ import annotations

from ai.summary import FALLBACK_SUMMARY, extract_summary, shorten_to_one_sentence

BODY = """Pertimbangan auditabel
- Menggunakan profil dan batas aman maag.
- Data obat tidak tersedia.

Status keamanan
panduan umum dengan kehati-hatian

Ringkasan utama
{summary}
"""


def test_takes_the_line_under_ringkasan_utama():
    text = BODY.format(summary="Makan 4 kali sehari dan hindari pedas hari ini.")
    assert extract_summary(text) == "Makan 4 kali sehari dan hindari pedas hari ini."


def test_handles_markdown_wrapped_heading_and_bullets():
    text = "Pertimbangan auditabel\n- a\n\n**Ringkasan utama**\n- **Jogging ringan** 30 menit pukul 06.00."
    assert extract_summary(text) == "Jogging ringan 30 menit pukul 06.00."


def test_heading_and_sentence_on_the_same_line():
    assert extract_summary("Ringkasan utama: Minum 8 gelas air hari ini.") == "Minum 8 gelas air hari ini."


def test_only_the_first_sentence_is_kept():
    text = BODY.format(summary="Jaga defisit kecil. Tambahkan protein di setiap makan. Tidur cukup.")
    assert extract_summary(text) == "Jaga defisit kecil."


def test_long_sentence_is_cut_at_a_word_boundary_with_ellipsis():
    long_sentence = "Pilih menu rendah asam " + "dan seimbang " * 30 + "hari ini."
    result = extract_summary(BODY.format(summary=long_sentence))
    assert len(result) <= 140
    assert result.endswith("…")
    assert " " not in result[-2:-1]  # tidak berakhir di tengah spasi ganda


def test_without_heading_uses_last_content_line_not_the_audit_heading():
    text = "Pertimbangan auditabel\n- profil dipakai\n\nBerikan makan kecil tapi sering."
    assert extract_summary(text) == "Berikan makan kecil tapi sering."


def test_empty_or_unusable_text_falls_back():
    assert extract_summary("") == FALLBACK_SUMMARY
    assert extract_summary("Pertimbangan auditabel") == FALLBACK_SUMMARY


def test_shorten_keeps_short_text_untouched():
    assert shorten_to_one_sentence("Cukup pendek.") == "Cukup pendek."


def test_normalize_keywords_cleans_and_limits_each_field():
    from ai.summary import normalize_keywords

    result = normalize_keywords(
        {
            "nutrition": "**defisit kecil, protein tinggi dan sayur setiap hari**",
            "safety": "  Hindari pedas.  ",
            "movement": 123,
            "habit": "",
            "unknown": "diabaikan",
        }
    )
    assert result["nutrition"] == "Defisit kecil, protein tinggi dan"  # maks 5 kata
    assert result["safety"] == "Hindari pedas"
    assert set(result) == {"nutrition", "safety"}


def test_normalize_keywords_rejects_non_dict():
    from ai.summary import normalize_keywords

    assert normalize_keywords(None) == {}
    assert normalize_keywords(["a"]) == {}