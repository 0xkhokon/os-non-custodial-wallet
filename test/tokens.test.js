import test from "node:test";
import assert from "node:assert/strict";
import { ethers } from "ethers";
import { PublicKey } from "@solana/web3.js";
import {
  EVM_TOKENS, SPL_TOKENS, tokensForNetwork, saveCustomToken, loadCustomTokens,
  formatTokenAmount, parseTokenAmount, associatedTokenAddress,
  transferCheckedInstruction, TOKEN_PROGRAM_ID,
} from "../src/tokens.js";

test("token registry: mainnet only, valid checksummed addresses, sane decimals, stablecoins everywhere", () => {
  assert.deepEqual(Object.keys(EVM_TOKENS).sort(),
    ["arbitrum", "base", "bnb", "ethereum", "polygon"]);
  assert.deepEqual(Object.keys(SPL_TOKENS), ["sol-mainnet"]);
  for (const [network, tokens] of Object.entries(EVM_TOKENS)) {
    assert.ok(tokens.length > 0, `${network} has tokens`);
    assert.ok(tokens.some((x) => x.stable), `${network} has a stablecoin`);
    const seen = new Set();
    for (const token of tokens) {
      assert.equal(ethers.getAddress(token.address), token.address,
        `${network} ${token.symbol} checksum`);
      assert.ok(!seen.has(token.address.toLowerCase()), "no duplicates");
      seen.add(token.address.toLowerCase());
      assert.ok(Number.isInteger(token.decimals) && token.decimals >= 0 && token.decimals <= 18);
      assert.ok(token.symbol && token.name);
    }
  }
  // BNB Chain stablecoins are 18 decimals (unlike Ethereum's 6) — a
  // classic footgun, pinned here.
  const bnbUsdt = EVM_TOKENS.bnb.find((x) => x.symbol === "USDT");
  assert.equal(bnbUsdt.decimals, 18);
  assert.equal(EVM_TOKENS.ethereum.find((x) => x.symbol === "USDT").decimals, 6);
  for (const tokens of Object.values(SPL_TOKENS)) {
    assert.ok(tokens.some((x) => x.stable));
    for (const token of tokens) {
      assert.doesNotThrow(() => new PublicKey(token.mint));
      assert.equal(token.decimals, 6);
    }
  }
});

test("token amounts respect decimals", () => {
  assert.equal(formatTokenAmount(1500000n, 6), "1.5");
  assert.equal(parseTokenAmount("1.5", 6), 1500000n);
  assert.equal(parseTokenAmount("2", 18), 2000000000000000000n);
  assert.equal(formatTokenAmount(0n, 6), "0.0");
});

test("custom tokens persist locally and merge without duplicates", () => {
  const store = new Map();
  const fake = {
    getItem: (k) => store.get(k) ?? null,
    setItem: (k, v) => store.set(k, v),
  };
  const custom = { symbol: "XYZ", name: "XYZ Token",
    address: "0x0000000000000000000000000000000000000001", decimals: 18, custom: true };
  saveCustomToken("ethereum", custom, fake);
  saveCustomToken("ethereum", custom, fake);
  assert.equal(loadCustomTokens(fake).ethereum.length, 1);
  const merged = tokensForNetwork("evm", "ethereum", fake);
  assert.ok(merged.some((x) => x.symbol === "XYZ"));
  assert.ok(merged.some((x) => x.symbol === "USDT"));
  // Bitcoin has no token list.
  assert.deepEqual(tokensForNetwork("btc", "btc-mainnet", fake), []);
});

test("SPL associated token address + TransferChecked encoding", () => {
  const owner = new PublicKey("11111111111111111111111111111112");
  const mint = new PublicKey(SPL_TOKENS["sol-mainnet"][1].mint);
  const ata1 = associatedTokenAddress(owner, mint);
  const ata2 = associatedTokenAddress(owner.toBase58(), mint.toBase58());
  assert.equal(ata1.toBase58(), ata2.toBase58());
  const ix = transferCheckedInstruction({
    source: ata1, mint, destination: ata1, owner, amount: 1500000n, decimals: 6,
  });
  assert.equal(ix.programId.toBase58(), TOKEN_PROGRAM_ID.toBase58());
  assert.equal(ix.data[0], 12); // TransferChecked opcode
  assert.equal(ix.data.readBigUInt64LE(1), 1500000n);
  assert.equal(ix.data[9], 6);
  assert.equal(ix.keys.length, 4);
});
