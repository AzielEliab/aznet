"""AUD-057: pair_token is minted from a CSPRNG and presented tokens are verified."""

from __future__ import annotations

import hashlib
from pathlib import Path

import pytest

from aznet.canon import MARKER, sha256_text
from aznet.chain import Ledger
from aznet.errors import PairError

AZBROWSER = "https://github.com/AzielEliab/azbrowser"


def test_pair_token_is_random_not_derived(tmp_path: Path) -> None:
    ts = "2026-09-06T12:00:00Z"
    a = Ledger((), path=tmp_path / "a.jsonl").pair(timestamp=ts)
    b = Ledger((), path=tmp_path / "b.jsonl").pair(timestamp=ts)
    assert a.pair_token and b.pair_token
    assert len(a.pair_token) == 64 and len(b.pair_token) == 64
    int(a.pair_token, 16)
    assert a.pair_token != b.pair_token
    legacy = sha256_text(f"device-local|{AZBROWSER}|{MARKER}|{a.timestamp}")
    assert a.pair_token != legacy
    assert a.pair_token != hashlib.sha256(f"device-local|{AZBROWSER}|{MARKER}|{ts}".encode()).hexdigest()


def test_repair_rotates_token(tmp_path: Path) -> None:
    ledger = Ledger((), path=tmp_path / "l.jsonl")
    a = ledger.pair(timestamp="2026-09-06T12:00:00Z")
    b = ledger.pair(timestamp="2026-09-06T12:00:00Z")
    assert a.pair_token != b.pair_token
    assert ledger.pair_token() == b.pair_token


def test_unlock_and_stamp_verify_presented_token(tmp_path: Path) -> None:
    path = tmp_path / "l.jsonl"
    ledger = Ledger((), path=path)
    a = ledger.pair(timestamp="2026-09-06T12:00:00Z")
    before = path.read_text(encoding="utf-8")
    with pytest.raises(PairError):
        ledger.unlock(pair_token="0" * 64)
    with pytest.raises(PairError):
        ledger.unlock(pair_token="")
    assert path.read_text(encoding="utf-8") == before
    u = ledger.unlock(pair_token=a.pair_token, timestamp="2026-09-06T12:01:00Z")
    assert u.pair_token == a.pair_token
    with pytest.raises(PairError):
        ledger.stamp("a" * 64, pair_token="f" * 64)
    s = ledger.stamp("a" * 64, pair_token=a.pair_token)
    assert s.pair_token == a.pair_token
    # Local callers that present no token keep working (backward compatible).
    ledger.stamp("b" * 64)
    assert ledger.verify().ok


def test_rows_after_pair_copy_stored_token(tmp_path: Path) -> None:
    path = tmp_path / "l.jsonl"
    ledger = Ledger((), path=path)
    a = ledger.pair(timestamp="2026-09-06T12:00:00Z")
    b = ledger.unlock(timestamp="2026-09-06T12:01:00Z")
    assert b.pair_token == a.pair_token
    assert Ledger.load(path).verify().ok
