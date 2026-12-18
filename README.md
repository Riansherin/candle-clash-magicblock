# Candle Clash — Play the Market

Entry for **MagicBlock Solana Blitz v11** (theme: *Play the Market*;
prizes 500/300/200 USDC; deadline 22 Dec 2026 17:00 WIB).

A 60-second market game: each round a headline drops, you call **LONG** or
**SHORT**, size your stake (10–500 paper USDC) and leverage (1x/2x/5x),
then 30 ticks print over 60 seconds. Cash out early or ride to the close.
Streaks, best-round PnL and a rank ladder (Rekt → Market Wizard) keep the
loop going. Paper money only — no wallet needed to play this build.

## Why MagicBlock

- **Verifiable Randomness (VRF)** seeds every round: the 32-byte word
  deterministically drives the headline and the whole price path
  (`src/logic.mjs`), so the tape is provably fair and reproducible from
  the seed — nobody can reroll a bad round.
- **Ephemeral Rollups (ER)** host the session: initialize + delegate the
  session PDA on Solana, play 30 gasless ticks at ER latency, request
  VRF from the delegated queue (`DEFAULT_EPHEMERAL_QUEUE`), then commit +
  undelegate the settled result back to the base layer.
- The Anchor program implementing exactly that lifecycle is in
  `program/lib.rs` (`#[ephemeral]`, `#[delegate]`, `#[commit]`, VRF
  request/callback via `ephemeral-vrf-sdk`), following
  docs.magicblock.gg (ER quickstart + VRF technical details).

## Honest status of this build

- ✅ Playable game, complete loop, polished UI (`index.html`, `src/`).
- ✅ Live read-only RPC probes in the UI header against Solana devnet and
  the MagicBlock ER endpoint (`https://devnet.magicblock.app`) — real
  slot numbers, no signing.
- ✅ Official endpoints + VRF queue addresses wired in
  `src/magicblock.mjs`; full session lifecycle documented there.
- ⚠️ **Simulated, and labelled as such in the UI:** the VRF word and the
  delegation/commit transactions. Live VRF needs the program deployed
  plus a funded devnet wallet to CPI into the VRF program. Until that
  deploy step, the seed is generated locally (WebCrypto) and the badge
  reads “VRF seed: local simulation”. No on-chain proof is faked.
- Next step to go fully live: scaffold Anchor workspace around
  `program/lib.rs`, deploy to devnet, connect wallet, flip the
  `SESSION_STEPS` flags in `src/magicblock.mjs`.

## Run the demo

```bash
cd magicblock-blitz-v11
python3 -m http.server 8000
# open http://localhost:8000
```

Click **New round** → read the headline → **LONG**/**SHORT** → watch the
ticks → **Cash out** anytime or settle at the close.

## Tests

```bash
node tests/game.test.mjs   # deterministic seed tape, settlement caps,
                           # grade ladder, MagicBlock config sanity
```

All tests pass; local HTTP smoke check returns 200 for the page and JS.
