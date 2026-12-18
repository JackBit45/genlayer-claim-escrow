"""Pure-logic tests: extract helpers from the contract without GenVM."""
import re, pathlib

src = pathlib.Path(__file__).parent.parent.joinpath("claim_escrow.py").read_text()
helpers = src[src.index("MAX_TEXT"):src.index("class ClaimEscrowAdjudicator")]
ns = {}
exec("import json\n" + helpers, ns)
_normalize, _equivalent = ns["_normalize"], ns["_equivalent"]


def test_release_forces_full_bps():
    v = _normalize({"decision": "release", "release_bps": 10, "confidence": 90})
    assert v["release_bps"] == 10000

def test_refund_and_garbage_default_to_zero():
    assert _normalize({"decision": "refund", "release_bps": 9000})["release_bps"] == 0
    assert _normalize("not json")["decision"] == "refund"
    assert _normalize({"decision": "banana"})["decision"] == "refund"

def test_split_must_actually_split_and_clamps():
    assert _normalize({"decision": "split", "release_bps": 0})["release_bps"] == 5000
    assert _normalize({"decision": "split", "release_bps": 99999})["release_bps"] == 5000
    assert _normalize({"decision": "split", "release_bps": 2600})["release_bps"] == 2500

def test_equivalence_tolerance_and_bands():
    a = _normalize({"decision": "split", "release_bps": 6000, "confidence": 85})
    b = _normalize({"decision": "split", "release_bps": 6900, "confidence": 99})
    c = _normalize({"decision": "split", "release_bps": 7500, "confidence": 85})
    d = _normalize({"decision": "release", "release_bps": 10000, "confidence": 85})
    assert not _equivalent(a, b) and not _equivalent(a, c) and not _equivalent(a, d)
    same = _normalize({"decision": "split", "release_bps": 6000, "confidence": 99})
    assert _equivalent(a, same)  # exact bps, confidence band, reasoning may differ

def test_split_accounting():
    amount, bps = 1_000_000, 6000
    released = amount * bps // 10000
    assert released + (amount - released) == amount

if __name__ == "__main__":
    for name, fn in sorted(globals().items()):
        if name.startswith("test_"):
            fn(); print("PASS", name)
