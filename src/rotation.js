// Privacy address rotation state (non-secret metadata only: indices, no keys).
// For each chain we remember how many receiving addresses have been shown, so a
// fresh address is generated for every receive and an old one is never shown as
// the receive address again by default. Stored in localStorage; losing it only
// means the wallet rescans from index 0 (gap-limit scan) — funds are never lost
// because every address is re-derivable from the seed phrase.

const KEY = "os-noncustodial-wallet:rotation:v1";
export const GAP_LIMIT = 20;

const DEFAULTS = {
  evm: { shown: 1, opened: false },        // index 0 is shown first
  sol: { shown: 1, opened: false },
  "btc-testnet": { shown: 1, opened: false },
  "btc-mainnet": { shown: 1, opened: false },
};

export function freshRotationState() {
  return JSON.parse(JSON.stringify(DEFAULTS));
}

export function loadRotation(storage = globalThis.localStorage) {
  try {
    const raw = storage?.getItem(KEY);
    if (!raw) return freshRotationState();
    const parsed = JSON.parse(raw);
    const state = freshRotationState();
    for (const k of Object.keys(state)) {
      const n = Number(parsed?.[k]?.shown);
      if (Number.isInteger(n) && n >= 1) state[k].shown = n;
      if (parsed?.[k]?.opened === true) state[k].opened = true;
    }
    return state;
  } catch {
    return freshRotationState();
  }
}

export function saveRotation(state, storage = globalThis.localStorage) {
  try {
    storage?.setItem(KEY, JSON.stringify(state));
  } catch {
    /* storage unavailable: rotation still works for this session */
  }
}

// Current fresh receiving index for a chain (the latest shown, never reused
// once a newer one is generated).
export function currentIndex(state, chainKey) {
  return state[chainKey].shown - 1;
}

// Generate the next receiving address index. Monotonic: never repeats.
export function generateNextIndex(state, chainKey) {
  state[chainKey].shown += 1;
  return currentIndex(state, chainKey);
}

// Auto-rotation trigger: call exactly once per Receive-screen open.
// First ever open shows index 0; every later open (including after relaunch,
// or switching chain and coming back) advances to a fresh index. Re-renders
// and balance refreshes must NOT call this, so one open = one new address.
export function openReceiveIndex(state, chainKey) {
  if (!state[chainKey].opened) {
    state[chainKey].opened = true;
    return currentIndex(state, chainKey);
  }
  return generateNextIndex(state, chainKey);
}

// All shown indices, oldest first: [0, 1, ..., shown-1]
export function shownIndices(state, chainKey) {
  return Array.from({ length: state[chainKey].shown }, (_, i) => i);
}

// Indices to scan for balance/UTXOs: everything shown plus a gap-limit lookahead,
// so funds sent to an address generated on another device still appear.
export function scanIndices(state, chainKey) {
  const count = state[chainKey].shown + GAP_LIMIT;
  return Array.from({ length: count }, (_, i) => i);
}
