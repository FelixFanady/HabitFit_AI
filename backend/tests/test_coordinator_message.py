"""Pesan Coordinator di Beranda: selalu satu kalimat utuh, tidak terpotong di tengah kata."""

from __future__ import annotations

from ai.summary import MAX_COORDINATOR_CHARS, coordinator_message


def test_short_sentence_gets_a_period_and_capital():
    assert coordinator_message("hari ini fokus jalan kaki 30 menit") == "Hari ini fokus jalan kaki 30 menit."


def test_only_first_sentence_and_markdown_removed():
    text = "**Ringkasan:** Makan teratur 4 kali hari ini. Kalimat kedua tidak tampil."
    assert coordinator_message(text) == "Makan teratur 4 kali hari ini."


def test_long_sentence_is_cut_at_a_clause_not_mid_word():
    text = (
        "Hari ini fokus makan teratur empat kali dengan porsi kecil yang aman untuk lambung, "
        "lalu jalan kaki ringan tiga puluh menit setelah makan malam agar pencernaan lancar"
    )
    result = coordinator_message(text)
    assert len(result) <= MAX_COORDINATOR_CHARS + 1
    assert result.endswith(".")
    assert "…" not in result
    assert result == "Hari ini fokus makan teratur empat kali dengan porsi kecil yang aman untuk lambung."


def test_trailing_ellipsis_from_model_is_replaced_by_period():
    assert coordinator_message("Jaga porsi makan…") == "Jaga porsi makan."


def test_empty_input_returns_empty_string():
    assert coordinator_message("") == ""
    assert coordinator_message(None) == ""
