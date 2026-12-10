"""SEC-038: the witness measures the loaded AZnet UI, not a section digest."""

from __future__ import annotations

from pathlib import Path

from aznet.canon import sha256_text, witness_digest
from aznet.chain import Ledger
from aznet.errors import WitnessError
from aznet.ui import PAGE, render_page
from aznet.witness import expected_witness


def _memorials(ledger: Ledger) -> list:
    return [row for row in ledger.receipts if row.event_kind == "MEMORIAL" and row.reason == "ui_altered"]


def test_section_digest_alone_does_not_attest(tmp_path: Path) -> None:
    assert witness_digest() != expected_witness()
    ledger = Ledger((), path=tmp_path / "ledger.jsonl")
    try:
        ledger.witness(witness_digest(), timestamp="2026-09-06T12:00:00Z")
        raise AssertionError("section digest must not attest the loaded UI")
    except WitnessError as exc:
        assert "Memorial" in str(exc)
    assert _memorials(ledger)
    assert not any(row.event_kind == "WITNESS" for row in ledger.receipts)


def test_modified_ui_fails_measurement_and_memorializes(tmp_path: Path, monkeypatch) -> None:
    import aznet.ui as ui

    altered = ui.PAGE + "<!-- altered -->"
    monkeypatch.setattr(ui, "PAGE", altered)
    altered_digest = sha256_text(altered)
    assert altered_digest != expected_witness()
    ledger = Ledger((), path=tmp_path / "ledger.jsonl")
    for presented in (expected_witness(), altered_digest):
        try:
            ledger.witness(presented, timestamp="2026-09-06T12:00:00Z")
            raise AssertionError("modified UI was accepted")
        except WitnessError as exc:
            assert "Memorial" in str(exc)
    assert len(_memorials(ledger)) == 2
    assert not any(row.event_kind == "WITNESS" for row in ledger.receipts)


def test_modified_launch_file_memorializes(tmp_path: Path, monkeypatch) -> None:
    import aznet.witness as witness

    original = witness.launch_file_bytes()
    monkeypatch.setattr(witness, "launch_file_bytes", lambda: original + b"\n# altered\n")
    ledger = Ledger((), path=tmp_path / "ledger.jsonl")
    try:
        ledger.witness(expected_witness(), timestamp="2026-09-06T12:00:00Z")
        raise AssertionError("modified launch file was accepted")
    except WitnessError as exc:
        assert "Memorial" in str(exc)
    assert _memorials(ledger)
    assert not any(row.event_kind == "WITNESS" for row in ledger.receipts)


def test_untrusted_launch_path_memorializes(tmp_path: Path, monkeypatch) -> None:
    import aznet.ui as ui

    monkeypatch.setattr(ui, "__file__", str(tmp_path / "other_ui.py"))
    ledger = Ledger((), path=tmp_path / "ledger.jsonl")
    try:
        ledger.witness(expected_witness(), timestamp="2026-09-06T12:00:00Z")
        raise AssertionError("untrusted launch path was accepted")
    except WitnessError as exc:
        assert "Memorial" in str(exc)
    assert _memorials(ledger)


def test_matching_loaded_ui_records_the_measurement(tmp_path: Path) -> None:
    ledger = Ledger((), path=tmp_path / "ledger.jsonl")
    rec = ledger.witness(expected_witness(), timestamp="2026-09-06T12:02:00Z")
    assert rec.event_kind == "WITNESS"
    assert rec.witness_hash == expected_witness()
    assert rec.note == "AZnet UI template and launch file match their pins."
    assert len(rec.note) <= 80
    assert "signature" not in rec.note.lower()


def test_pin_is_the_loaded_template_and_launch_file() -> None:
    import hashlib

    import aznet.witness as witness

    assert witness.trusted_ui_digest() == sha256_text(PAGE)
    assert witness.measure_loaded_ui() == witness.trusted_ui_digest()
    launch = hashlib.sha256(witness.launch_file_bytes()).hexdigest()
    assert witness.trusted_launch_digest() == launch
    assert witness.measure_launch_file() == launch


def test_served_page_embeds_the_pinned_template_digest(tmp_path: Path, monkeypatch) -> None:
    monkeypatch.setenv("AZNET_LEDGER", str(tmp_path / "ledger.jsonl"))
    page = render_page()
    assert f'var WITNESS = "{expected_witness()}";' in page
    assert witness_digest() not in page


def test_witness_claims_name_the_measurement() -> None:
    from aznet.witness import witness_payload

    payload = witness_payload()
    assert payload["product"] == "AZnet"
    assert payload["launch_path"] == "aznet.ui"
    assert payload["measurement_ok"] is True
    assert payload["measured_digest"] == payload["witness_hash"] == expected_witness()
    assert payload["launch_file_digest"] == payload["launch_file_pin"]
    denied = " ".join(payload["does_not_attest"]).lower()
    assert "browser" in denied
    assert "worker" in denied
    assert "signature" in denied
    assert "running code" in denied
    assert "page" in denied
    assert "aznet/ui.py" in denied
    text = str(payload).lower()
    assert "immutable" not in text
    assert "dual-lattice" not in text
    assert " signed " not in text
