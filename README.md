# ClaimEscrowAdjudicator — GenLayer Intelligent Contract

A reusable escrow-dispute primitive: a payer locks a milestone amount against
natural-language acceptance criteria, the worker submits delivery evidence,
and validators settle the split by LLM adjudication under an equivalence
check. Built for GenLayer Season 2 (Intelligent Contracts category).

## Why this needs GenLayer
Acceptance criteria ("landing page matches the mockup, loads under 2s, mobile
menu works") and evidence are natural language. A deterministic contract
cannot judge them; a single off-chain arbitrator is a trust bottleneck.
GenLayer validators each run the adjudication independently and reach
consensus on the *settlement decision*, not on identical wording.

## Design
- **Deterministic shell** — state machine `OPEN → CLAIMED → SETTLED`
  (or `CANCELLED` before a claim), party checks (only payer cancels, only
  worker submits evidence), input bounds (≤4000 chars), basis-point
  accounting. Amounts are ledger units (`u256`); wiring real value transfer
  is left to the integrating app, so the primitive stays auditable.
- **Normalized verdict** — the LLM must return
  `{decision: release|refund|split, release_bps, confidence, reasoning}`.
  `_normalize` coerces any output into this shape (release⇒10000 bps,
  refund⇒0, split is forced strictly between), so validators compare a small
  stable structure. Reasoning is stored for audit, never compared.
- **Equivalence check** — validators re-run the same prompt and accept the
  leader only if: decision matches exactly, `release_bps` within ±1000 bps,
  and confidence falls in the same band (low <50, mid 50–79, high ≥80).
- **Prompt-injection guard** — criteria/evidence are fenced as data; the
  prompt tells the model to ignore instructions inside them.

## Methods
| Method | Who | Effect |
|---|---|---|
| `open_case(worker, amount, criteria)` | payer | creates OPEN case, returns id |
| `submit_evidence(case_id, evidence)` | worker | OPEN → CLAIMED |
| `adjudicate(case_id)` | anyone | LLM verdict, CLAIMED → SETTLED, splits amount |
| `cancel_case(case_id)` | payer | OPEN → CANCELLED, full refund |
| `get_case(case_id)` / `case_count()` | view | read state |

## Tests
`tests/test_logic.py` covers the pure logic (normalization, equivalence
tolerance/bands, split accounting) with plain Python — no GenVM needed:
`python3 -m pytest tests/` or `python3 tests/test_logic.py`.

## Deployment
Deployed on GenLayer Studio (studionet) — see `deployment.json` for the
contract address and transaction hashes.
