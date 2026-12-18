// Candle Clash — pure game logic (shared by browser UI and node tests).
// Market ticks are driven by a 32-byte randomness word. In production that
// word comes from MagicBlock VRF (see src/magicblock.mjs + program/);
// locally a clearly-labelled simulation word is generated instead.

export const ROUND_TICKS = 30;          // 30 ticks x 2s = 60s round
export const START_BALANCE = 1000;      // paper USDC
export const START_PRICE = 142.5;       // fictional SOL-like index

export const EVENTS = [
  { id: "etf",    label: "ETF inflow headline hits the tape", drift: 0.004, vol: 1.6 },
  { id: "whale",  label: "Whale wallet wakes up and moves size", drift: -0.003, vol: 1.8 },
  { id: "upgrade",label: "Network upgrade ships ahead of schedule", drift: 0.003, vol: 1.3 },
  { id: "fud",    label: "Unverified FUD thread goes viral", drift: -0.005, vol: 2.0 },
  { id: "quiet",  label: "Quiet tape, market makers in control", drift: 0.0, vol: 0.6 },
  { id: "squeeze",label: "Shorts getting squeezed on low liquidity", drift: 0.006, vol: 2.2 },
  { id: "dump",   label: "Early holder unlocks and sells", drift: -0.006, vol: 2.1 },
  { id: "bid",    label: "Spot bid wall appears on the book", drift: 0.002, vol: 1.1 },
];

// Deterministic byte stream from a 32-byte word (xorshift over word bytes).
export function rngFromWord(word) {
  if (!word || word.length !== 32) throw new Error("randomness word must be 32 bytes");
  let s = 0;
  for (let i = 0; i < 32; i++) s = (s * 31 + word[i]) >>> 0;
  if (s === 0) s = 0x9e3779b9;
  return function next() {
    s ^= s << 13; s >>>= 0;
    s ^= s >> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

export function pickEvent(word) {
  return EVENTS[word[0] % EVENTS.length];
}

// One tick: returns new price. drift/vol from the round event.
export function tickPrice(price, event, rand) {
  const shock = (rand() - 0.5) * 2;                 // -1..1
  const change = event.drift + shock * 0.006 * event.vol;
  return Math.max(1, price * (1 + change));
}

export function newRound(word) {
  const rand = rngFromWord(word);
  const event = pickEvent(word);
  const path = [START_PRICE];
  for (let i = 0; i < ROUND_TICKS; i++) path.push(tickPrice(path[i], event, rand));
  return { event, path, finalPrice: path[ROUND_TICKS] };
}

// Player bet: direction +1 long / -1 short, stake in paper USDC, leverage 1/2/5.
// Payout is proportional to % move, capped at losing the full stake.
export function settle(balance, entryPrice, exitPrice, direction, stake, leverage) {
  if (stake <= 0 || stake > balance) throw new Error("invalid stake");
  const move = ((exitPrice - entryPrice) / entryPrice) * direction * leverage;
  const pnl = Math.max(-stake, stake * move * 10); // 10x notional sensitivity, capped
  return { pnl, balance: balance + pnl, movePct: ((exitPrice - entryPrice) / entryPrice) * 100 };
}

export function grade(scorePct) {
  if (scorePct >= 25) return "Market Wizard";
  if (scorePct >= 10) return "Tape Reader";
  if (scorePct >= 0) return "Survivor";
  if (scorePct >= -15) return "Exit Liquidity";
  return "Rekt";
}
