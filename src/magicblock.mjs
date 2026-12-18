// MagicBlock integration layer — Candle Clash (Solana Blitz v11).
//
// What is REAL here:
//  - Official MagicBlock devnet endpoints + VRF oracle queue addresses,
//    taken from docs.magicblock.gg (VRF technical details, ER quickstart).
//  - A read-only JSON-RPC health/slot probe against the Ephemeral Rollup
//    endpoint and Solana devnet. No wallet, no signing, no spend.
//  - The full session lifecycle the game is designed around:
//    initialize (base) -> delegate (base) -> play ticks gasless (ER)
//    -> VRF request/callback for the round seed -> commit + undelegate.
//    The matching Anchor program skeleton lives in ../program/.
//
// What is SIMULATED in this build (labelled in the UI, never faked):
//  - The 32-byte randomness word. Live VRF needs the deployed program +
//    a funded devnet wallet to CPI into the VRF program, so until that
//    deploy step is done the word is generated locally with WebCrypto
//    and the UI badge says "VRF: local simulation".
//  - Delegation/commit transactions (same reason: no program deployed,
//    no wallet connected in this build).

export const MAGICBLOCK = {
  cluster: "devnet",
  baseRpc: "https://api.devnet.solana.com",
  erRpc: "https://devnet.magicblock.app",
  erRouter: "https://devnet-router.magicblock.app",
  delegationProgram: "DELeGGvXpWV2fqJUhqcF5ZSYMS4JTLjteaAMARRSaeSh",
  // VRF oracle queues (docs.magicblock.gg — same on mainnet & devnet).
  vrfQueueBase: "Cuj97ggrhhidhbu39TijNVqE74xvKJ69gDervRUXAxGh",       // DEFAULT_QUEUE
  vrfQueueEphemeral: "5hBR571xnXppuCPveTrctfTU7tJLSN94nq7kv7FRK5Tc",  // DEFAULT_EPHEMERAL_QUEUE
};

async function rpc(url, method, params = []) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const json = await res.json();
  if (json.error) throw new Error(json.error.message || "rpc error");
  return json.result;
}

// Read-only liveness probe for both layers. Safe: no signing involved.
export async function probeEndpoints() {
  const out = {};
  for (const [name, url] of [["base", MAGICBLOCK.baseRpc], ["er", MAGICBLOCK.erRpc]]) {
    try {
      const slot = await rpc(url, "getSlot");
      out[name] = { ok: true, slot };
    } catch (e) {
      out[name] = { ok: false, error: String(e.message || e) };
    }
  }
  return out;
}

// Session lifecycle descriptor used by the UI stepper. `live` flips to
// true per-step once the Anchor program is deployed and a wallet signs.
export const SESSION_STEPS = [
  { id: "init",     label: "Initialize session PDA", layer: "Solana devnet", live: false },
  { id: "delegate", label: "Delegate session to ER", layer: "Solana devnet", live: false },
  { id: "play",     label: "Play 30 ticks, gasless", layer: "Ephemeral Rollup", live: false },
  { id: "vrf",      label: "VRF seed request + callback", layer: "Ephemeral Rollup", live: false },
  { id: "commit",   label: "Commit + undelegate result", layer: "ER -> Solana", live: false },
];

// Local simulation word — ONLY used until live VRF callback is wired.
// Returns { word: Uint8Array(32), source: "local-simulation" }.
export function simulatedRandomnessWord() {
  const word = new Uint8Array(32);
  globalThis.crypto.getRandomValues(word);
  return { word, source: "local-simulation" };
}

// Production path (documented, not executed in this build):
// 1. Deploy ../program (Anchor, #[ephemeral] + ephemeral-vrf-sdk).
// 2. Client: initialize + delegate the session PDA on devnet base layer.
// 3. On the ER endpoint (skipPreflight: true), call `start_round`, which
//    CPIs into the VRF program via create_request_randomness_ix with
//    oracle_queue = DEFAULT_EPHEMERAL_QUEUE and callback `consume_seed`.
// 4. consume_seed verifies the VRF signer PDA, stores the 32-byte word,
//    and the client reads it to drive the identical logic in logic.mjs.
// 5. `finish_round` commits + undelegates the result back to Solana.
