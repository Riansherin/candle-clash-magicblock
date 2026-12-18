# SUBMIT — MagicBlock Solana Blitz v11 (Play the Market)

Deadline: **22 Dec 2026 17:00 WIB** · Prizes 500/300/200 USDC ·
Portal needs **Telegram login (Bos step — not done by agent)**.

## Remaining before submit
1. Bos: login Telegram di portal submit MagicBlock Build.
2. Agent/Bos: push folder ini ke repo publik GitHub → tempel link repo.
3. Agent/Bos: deploy demo statis (GitHub Pages cukup, tanpa akun berbayar)
   → tempel link demo. Atau rekam video demo 60–90 detik dari
   `python3 -m http.server` lokal.
4. (Opsional penguat, sebelum deadline bila sempat) Deploy program Anchor
   `program/lib.rs` ke devnet dengan wallet devnet terdanai faucet,
   lalu ganti seed simulasi lokal menjadi callback VRF live dan perbarui
   Proof of Work dengan tx signature devnet.
5. Tempel teks di bawah ke form (Purpose / About / Proof of Work),
   cek sekali lagi, submit sebelum 22 Des 17:00 WIB. Berhenti bila
   diminta bayar/deposit apa pun.

---

## Purpose (draft, paste-ready)

Candle Clash turns “Play the Market” into a 60-second game anyone can
play: a headline drops, you call LONG or SHORT, size your stake and
leverage, and 30 ticks decide your PnL. It is entertainment finance with
provably fair rounds — the market tape is seeded by MagicBlock VRF and
the session is designed to run gasless on an Ephemeral Rollup, so rounds
feel instant while results settle back to Solana.

## About (draft, paste-ready)

Candle Clash is a browser game built for Solana Blitz v11. Each round:
(1) a news headline is drawn (ETF inflow, whale move, FUD thread, short
squeeze…), (2) the player picks LONG/SHORT with a 10–500 paper-USDC
stake and 1x/2x/5x leverage, (3) 30 price ticks print over 60 seconds,
(4) the player cashes out early or settles at the close. Streaks,
best-round PnL and a rank ladder (Rekt → Exit Liquidity → Survivor →
Tape Reader → Market Wizard) drive replayability.

MagicBlock integration: the round seed is a 32-byte VRF word that
deterministically generates the headline and the entire price path, so
every round is reproducible and cannot be rerolled. The session
lifecycle follows the Ephemeral Rollups model — initialize and delegate
the session PDA on Solana, play ticks gasless on the ER, request
randomness from the delegated VRF queue (DEFAULT_EPHEMERAL_QUEUE),
consume it in a signer-validated callback, then commit + undelegate the
settled result. The Anchor program implementing this lifecycle is in
`program/lib.rs`; official devnet/ER endpoints and queue addresses are
wired in `src/magicblock.mjs`, and the UI shows live read-only slot
probes for both layers.

Honest status: the game is fully playable today with paper funds. In
this build the VRF word is generated locally and clearly labelled
“local simulation” in the UI, because live VRF requires the program
deployed plus a funded devnet wallet; no on-chain proof is faked. The
deploy step to switch the seed to the live VRF callback is documented
in the README.

## Proof of Work (draft, paste-ready)

- Playable demo: https://riansherin.github.io/candle-clash-magicblock/
- Source repo: https://github.com/Riansherin/candle-clash-magicblock
- Game logic + deterministic seed tape: `src/logic.mjs`
  (same seed → same tape, covered by `tests/game.test.mjs`, all passing)
- MagicBlock layer: `src/magicblock.mjs` (official ER/devnet endpoints,
  VRF queue addresses from docs.magicblock.gg, live read-only RPC slot
  probes in the UI header)
- Anchor program (ER delegate/commit/undelegate + VRF request/callback):
  `program/lib.rs`
- Local run: `python3 -m http.server 8000` → open the page → New round →
  LONG/SHORT → cash out or settle.
- Known limit, stated plainly: VRF seed is locally simulated and
  labelled as such until the devnet deploy step; delegation/commit
  transactions are implemented in the program source, not yet executed
  on-chain in this build.
