"""UI witness for AZnet.

Measures the UI template this process loaded from ``aznet.ui`` and the
launch file on that path. A caller-supplied digest, including the
section-list digest, does not attest the UI that is loaded.

What a matching witness attests: SHA-256 of ``aznet.ui.PAGE`` (the
template the launch path serves, before per-request substitutions) and
SHA-256 of ``aznet/ui.py``, each compared with the digest pinned here.

What it does not attest: the document a browser has executed, a Worker
deployment, or a signature. No signature is checked.

Author: Aziel Eliab only.
"""

from __future__ import annotations

import hashlib
from pathlib import Path

from aznet.canon import MARKER, PRODUCT, SPEC, WITNESS_SECTIONS, sha256_text
from aznet.errors import WitnessError

# SHA-256 of the UTF-8 ``aznet.ui.PAGE`` template.
TRUSTED_UI_DIGEST = "a40d1c30d26e9ae9d026318f6219e9b0f8682ad555d7b6542862c0f535b0aa1b"
# SHA-256 of the raw ``aznet/ui.py`` launch file.
TRUSTED_LAUNCH_DIGEST = "c35880e3b50128a3f11165189edb59a38670fd20da131288f2ab6c13a1047fa8"

_LAUNCH_MODULE = "aznet.ui"
_MISMATCH = (
    "AZnet UI witness failed. The loaded UI template, the launch file, "
    "or the presented digest does not match the pinned measurement. "
    f"{MARKER}"
)


def trusted_ui_digest() -> str:
    """Pinned digest of the UI template for the aznet.ui launch path."""
    return TRUSTED_UI_DIGEST


def trusted_launch_digest() -> str:
    """Pinned digest of the aznet/ui.py launch file."""
    return TRUSTED_LAUNCH_DIGEST


def expected_witness() -> str:
    """Digest a witness must present.

    This is the pinned measurement of the loaded UI template, not the
    section-list digest.
    """
    return trusted_ui_digest()


def _launch_module():
    try:
        import aznet.ui as ui_mod
    except ImportError as exc:
        raise WitnessError("AZnet UI witness failed. The launch path aznet.ui did not load.") from exc
    loaded = Path(str(getattr(ui_mod, "__file__", "") or "")).resolve()
    if loaded.suffix == ".pyc":
        loaded = loaded.with_suffix(".py")
    trusted = (Path(__file__).resolve().parent / "ui.py").resolve()
    if loaded != trusted:
        raise WitnessError("AZnet UI witness failed. The loaded module is not the launch path aznet.ui.")
    for name in ("render_page", "serve"):
        fn = getattr(ui_mod, name, None)
        if getattr(fn, "__module__", "") != _LAUNCH_MODULE:
            raise WitnessError(f"AZnet UI witness failed. {name} is not the aznet.ui launch path.")
    return ui_mod, trusted


def launch_file_bytes() -> bytes:
    """Current bytes of aznet/ui.py on the trusted launch path."""
    _ui_mod, trusted = _launch_module()
    try:
        return trusted.read_bytes()
    except OSError as exc:
        raise WitnessError("AZnet UI witness failed. The launch file could not be measured.") from exc


def measure_launch_file() -> str:
    """SHA-256 of the launch file bytes."""
    return hashlib.sha256(launch_file_bytes()).hexdigest()


def measure_loaded_ui() -> str:
    """SHA-256 of the UI template bytes the launch path has loaded."""
    ui_mod, _trusted = _launch_module()
    page = getattr(ui_mod, "PAGE", None)
    if not isinstance(page, str) or page == "":
        raise WitnessError("AZnet UI witness failed. aznet.ui did not load a UI template.")
    return sha256_text(page)


def attest_loaded_ui(witness_hash: str | None) -> str:
    """Return the pinned template digest when the loaded UI matches it.

    The template bytes and the launch file are measured first. A
    presented digest that only equals the section-list hash does not pass.
    """
    trusted = trusted_ui_digest()
    if (
        measure_loaded_ui() != trusted
        or measure_launch_file() != trusted_launch_digest()
        or witness_hash != trusted
    ):
        raise WitnessError(_MISMATCH)
    return trusted


def check_witness(witness_hash: str | None) -> str:
    return attest_loaded_ui(witness_hash)


def witness_payload() -> dict[str, object]:
    trusted = trusted_ui_digest()
    launch_pin = trusted_launch_digest()
    measured: str | None = None
    launch: str | None = None
    measure_error: str | None = None
    try:
        measured = measure_loaded_ui()
        launch = measure_launch_file()
    except WitnessError as exc:
        measure_error = str(exc)
    return {
        "product": PRODUCT,
        "marker": MARKER,
        "spec": SPEC,
        "sections": list(WITNESS_SECTIONS),
        "sections_role": "required ids inside the template; the section-list digest is not the measurement",
        "launch_path": _LAUNCH_MODULE,
        "witness_hash": trusted,
        "measured_digest": measured,
        "launch_file_digest": launch,
        "launch_file_pin": launch_pin,
        "measurement_ok": measured == trusted and launch == launch_pin,
        "attests": (
            "SHA-256 of the AZnet UI template bytes loaded from aznet.ui "
            "(PAGE, before per-request substitutions) and SHA-256 of the "
            "aznet/ui.py launch file, each compared with the digest pinned for that path."
        ),
        "does_not_attest": [
            "the document a browser has executed",
            "a Worker deployment",
            "a signature",
            "running code; the witness measures the PAGE template bytes and the aznet/ui.py file bytes",
        ],
        "rule": (
            "If the loaded UI bytes or the launch file differ from the pinned digest, "
            "terminate and write a Memorial (ui_altered)."
        ),
        "measure_error": measure_error,
    }
