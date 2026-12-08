import { ethers } from "ethers";
import { HDKey } from "@scure/bip32";
import * as btc from "@scure/btc-signer";
import { derivePath } from "ed25519-hd-key";
import {
  Connection, Keypair, PublicKey, SystemProgram, Transaction, LAMPORTS_PER_SOL,
} from "@solana/web3.js";

function seedBytes(phrase) {
  const mnemonic = ethers.Mnemonic.fromPhrase(phrase.trim().toLowerCase());
  return ethers.getBytes(mnemonic.computeSeed());
}

/* ---------------- Bitcoin (BIP84 native SegWit, p2wpkh) ---------------- */

export const BTC_NETWORKS = [
  {
    id: "btc-testnet", name: "Bitcoin Testnet", testnet: true, symbol: "tBTC",
    api: "https://blockstream.info/testnet/api",
    explorer: "https://blockstream.info/testnet",
    coinType: 1, network: btc.TEST_NETWORK,
  },
  {
    id: "btc-mainnet", name: "Bitcoin Mainnet", testnet: false, symbol: "BTC",
    api: "https://blockstream.info/api",
    explorer: "https://blockstream.info",
    coinType: 0, network: btc.NETWORK,
  },
];

export function btcAccountFromMnemonic(phrase, network, index = 0) {
  const root = HDKey.fromMasterSeed(seedBytes(phrase));
  const path = `m/84'/${network.coinType}'/0'/0/${index}`;
  const child = root.derive(path);
  const payment = btc.p2wpkh(child.publicKey, network.network);
  return {
    index,
    path,
    address: payment.address,
    privateKey: child.privateKey,
    publicKey: child.publicKey,
    script: payment.script,
  };
}

export async function btcBalance(network, address) {
  const res = await fetch(`${network.api}/address/${address}`);
  if (!res.ok) throw new Error(`Bitcoin API error (${res.status}). Try again shortly.`);
  const data = await res.json();
  const sats =
    data.chain_stats.funded_txo_sum - data.chain_stats.spent_txo_sum +
    data.mempool_stats.funded_txo_sum - data.mempool_stats.spent_txo_sum;
  return { sats: BigInt(sats), formatted: (sats / 1e8).toFixed(8) };
}

export function parseBtcAmount(amountBtc) {
  const n = Number(amountBtc);
  if (!Number.isFinite(n) || n <= 0) throw new Error("Enter a valid amount, for example 0.001");
  const sats = BigInt(Math.round(n * 1e8));
  if (sats <= 546n) throw new Error("Amount is below the dust limit (546 satoshis).");
  return sats;
}

// Pure UTXO selection + fee estimation (unit-tested, no network).
export function selectUtxos(utxos, amountSats, feeRateSatVb) {
  const sorted = [...utxos].sort((a, b) => b.value - a.value);
  const selected = [];
  let total = 0n;
  for (const u of sorted) {
    selected.push(u);
    total += BigInt(u.value);
    // vsize estimate: 10.5 overhead + 68/input (p2wpkh) + 31/output; assume change output.
    const vsize = Math.ceil(10.5 + selected.length * 68 + 2 * 31);
    const fee = BigInt(Math.ceil(vsize * feeRateSatVb));
    if (total >= amountSats + fee) {
      const change = total - amountSats - fee;
      // Fold dust change into the fee instead of creating an unspendable output.
      return { selected, total, fee: change <= 546n ? total - amountSats : fee, change: change <= 546n ? 0n : change, vsize };
    }
  }
  throw new Error("Insufficient Bitcoin balance for amount + network fee.");
}

// selected UTXOs may come from several rotated addresses; each carries its
// own account (script + private key) so every input is signed correctly.
// NOTE (privacy): spending UTXOs from multiple addresses in one transaction
// links those addresses on-chain. The UI warns about this before confirming.
export function buildBtcTransaction(network, changeAccount, selected, recipient, amountSats, changeSats) {
  btc.Address(network.network).decode(recipient);
  const tx = new btc.Transaction();
  for (const u of selected) {
    const owner = u.account ?? changeAccount;
    tx.addInput({
      txid: u.txid,
      index: u.vout,
      witnessUtxo: { script: owner.script, amount: BigInt(u.value) },
    });
  }
  tx.addOutputAddress(recipient, amountSats, network.network);
  if (changeSats > 0n) tx.addOutputAddress(changeAccount.address, changeSats, network.network);
  const signers = new Map();
  for (const u of selected) {
    const owner = u.account ?? changeAccount;
    signers.set(owner.address, owner.privateKey);
  }
  for (const priv of signers.values()) tx.sign(priv);
  tx.finalize();
  return { hex: tx.hex, txid: tx.id, vsize: tx.vsize };
}

// Scan derived addresses (gap limit) for balances. Returns per-address rows
// plus the total, so funds on any earlier rotated address still show up.
export async function btcScanBalances(network, accounts) {
  const rows = await Promise.all(accounts.map(async (account) => {
    try {
      const b = await btcBalance(network, account.address);
      return { account, sats: b.sats, formatted: b.formatted };
    } catch {
      return { account, sats: null, formatted: null };
    }
  }));
  const totalSats = rows.reduce((sum, r) => sum + (r.sats ?? 0n), 0n);
  return { rows, totalSats, totalFormatted: (Number(totalSats) / 1e8).toFixed(8) };
}

// accounts: every scanned rotated account (funds may sit on any of them).
// changeAccount: where change goes (the current fresh receiving address).
export async function prepareBtcSend(network, accounts, recipient, amountBtc, changeAccount) {
  const accountList = Array.isArray(accounts) ? accounts : [accounts];
  const change = changeAccount ?? accountList[0];
  const amountSats = parseBtcAmount(amountBtc);
  try {
    btc.Address(network.network).decode(recipient.trim());
  } catch {
    throw new Error(`That is not a valid ${network.name} address.`);
  }
  const feeRes = await fetch(`${network.api}/fee-estimates`);
  const utxoLists = await Promise.all(accountList.map(async (account) => {
    const res = await fetch(`${network.api}/address/${account.address}/utxo`);
    if (!res.ok) return [];
    const list = await res.json();
    return list.filter((u) => u.status?.confirmed).map((u) => ({ ...u, account }));
  }));
  const utxos = utxoLists.flat();
  if (!utxos.length) throw new Error("No confirmed Bitcoin balance available to spend yet.");
  let feeRate = 2;
  if (feeRes.ok) {
    const estimates = await feeRes.json();
    feeRate = Math.max(1, Math.ceil(estimates["6"] ?? estimates["3"] ?? 2));
  }
  const { selected, fee, change: changeSats } = selectUtxos(utxos, amountSats, feeRate);
  const fromAddresses = [...new Set(selected.map((u) => u.account.address))];
  return { recipient: recipient.trim(), amountSats, feeSats: fee, changeSats, feeRate, selected, changeAccount: change, fromAddresses };
}

export async function broadcastBtc(network, account, prepared) {
  const built = buildBtcTransaction(
    network, prepared.changeAccount ?? account, prepared.selected, prepared.recipient, prepared.amountSats, prepared.changeSats
  );
  const res = await fetch(`${network.api}/tx`, { method: "POST", body: built.hex });
  const text = await res.text();
  if (!res.ok) throw new Error(`Broadcast failed: ${text.slice(0, 200)}`);
  return { txid: text.trim() || built.txid };
}

/* ---------------- Solana (ed25519, SLIP-0010) ---------------- */

export const SOL_NETWORKS = [
  {
    id: "sol-devnet", name: "Solana Devnet", testnet: true, symbol: "SOL",
    rpcUrl: "https://api.devnet.solana.com",
    explorer: "https://explorer.solana.com",
    explorerSuffix: "?cluster=devnet",
  },
  {
    id: "sol-mainnet", name: "Solana Mainnet", testnet: false, symbol: "SOL",
    rpcUrl: "https://api.mainnet-beta.solana.com",
    explorer: "https://explorer.solana.com",
    explorerSuffix: "",
  },
];

export const SOL_PATH = "m/44'/501'/0'/0'";
export function solPath(index = 0) {
  return `m/44'/501'/${index}'/0'`;
}

export function solKeypairFromMnemonic(phrase, index = 0) {
  const seedHex = [...seedBytes(phrase)].map((b) => b.toString(16).padStart(2, "0")).join("");
  const { key } = derivePath(solPath(index), seedHex);
  return Keypair.fromSeed(key);
}

export async function solBalance(network, address) {
  const connection = new Connection(network.rpcUrl, "confirmed");
  const lamports = await connection.getBalance(new PublicKey(address));
  return { lamports, formatted: (lamports / LAMPORTS_PER_SOL).toFixed(9) };
}

export async function prepareSolSend(network, keypair, recipient, amountSol) {
  let to;
  try {
    to = new PublicKey(recipient.trim());
  } catch {
    throw new Error("That recipient address is not a valid Solana address.");
  }
  const n = Number(amountSol);
  if (!Number.isFinite(n) || n <= 0) throw new Error("Enter a valid amount, for example 0.1");
  const lamports = Math.round(n * LAMPORTS_PER_SOL);
  const connection = new Connection(network.rpcUrl, "confirmed");
  const balance = await connection.getBalance(keypair.publicKey);
  // 5000 lamports is the standard base fee per signature.
  if (balance < lamports + 5000) {
    throw new Error(
      `Insufficient balance. You have ${(balance / LAMPORTS_PER_SOL).toFixed(9)} SOL, ` +
      `but amount + network fee needs about ${((lamports + 5000) / LAMPORTS_PER_SOL).toFixed(9)} SOL.`
    );
  }
  return { connection, to, lamports, balance };
}

export async function sendSol(keypair, prepared) {
  const tx = new Transaction().add(
    SystemProgram.transfer({
      fromPubkey: keypair.publicKey,
      toPubkey: prepared.to,
      lamports: prepared.lamports,
    })
  );
  const { blockhash, lastValidBlockHeight } =
    await prepared.connection.getLatestBlockhash("confirmed");
  tx.recentBlockhash = blockhash;
  tx.feePayer = keypair.publicKey;
  tx.sign(keypair);
  const signature = await prepared.connection.sendRawTransaction(tx.serialize());
  await prepared.connection.confirmTransaction(
    { signature, blockhash, lastValidBlockHeight }, "confirmed"
  );
  return { signature };
}
