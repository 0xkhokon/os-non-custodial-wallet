// Foundation configuration — voluntary donations only.
//
// Khokon's decision (2026-12-08): the wallet charges NO fee at all.
// There is no per-transaction fee, no accrual ledger, and no deposit
// system. Users pay only the network fee of each chain, which goes to
// that chain's miners/validators — never to this project.
//
// The proposed foundation (see FOUNDATION.md) is funded only by
// voluntary donations to a public multisig treasury, for a security
// reserve against new threats (quantum-computer hacking, AI-driven
// attacks), audits, and education. Donating is always optional and
// never required to use any part of the wallet.

/** The wallet's fee, in US dollars. Zero — and it stays zero. */
export const WALLET_FEE_USD = 0;

/**
 * Foundation donation addresses, one per chain family.
 *
 * ⚠️ INTENTIONALLY EMPTY — do not invent addresses. These stay empty
 * until the foundation multisig (recommended 3-of-5, see FOUNDATION.md)
 * is set up and its addresses are published and announced. While an
 * entry is empty, the donate action for that chain stays disabled and
 * the UI says donations are not open yet.
 */
export const FOUNDATION_ADDRESSES = {
  evm: "",
  bitcoin: "",
  solana: "",
};

// UI tabs use short keys ("btc", "sol"); normalize to the config keys above.
const CHAIN_ALIASES = {
  evm: "evm",
  btc: "bitcoin",
  bitcoin: "bitcoin",
  sol: "solana",
  solana: "solana",
};

export function normalizeFoundationChain(chain) {
  const key = CHAIN_ALIASES[String(chain ?? "").toLowerCase()];
  if (!key) throw new Error(`Unknown chain for foundation donation: ${chain}`);
  return key;
}

/**
 * The configured foundation donation address for a chain, or null when
 * none is set (the current state for every chain). Accepts an explicit
 * address map so tests/governance tooling can pass one without touching
 * the real config.
 */
export function donationAddressFor(chain, addresses = FOUNDATION_ADDRESSES) {
  const value = addresses?.[normalizeFoundationChain(chain)];
  const address = typeof value === "string" ? value.trim() : "";
  return address ? address : null;
}

/** True only when a donation address is configured for the chain. */
export function isDonationAddressConfigured(chain, addresses = FOUNDATION_ADDRESSES) {
  return donationAddressFor(chain, addresses) !== null;
}
