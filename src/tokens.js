import { ethers } from "ethers";
import { Connection, PublicKey, Transaction, TransactionInstruction, SystemProgram } from "@solana/web3.js";
import { providerFor } from "./wallet.js";

/* Curated token registry. Every contract/mint below was verified
   on-chain (symbol + decimals read from the contract / mint supply)
   before being added. Uncertain addresses are omitted, never guessed.
   The wallet charges no fee on token transfers either — only the
   network's own gas, paid in the chain's native coin. */

const t = (symbol, name, address, decimals, stable = false) =>
  ({ symbol, name, address, decimals, stable });

export const EVM_TOKENS = {
  sepolia: [
    t("USDC", "USD Coin (testnet)", "0x1c7D4B196Cb0C7B01d743Fbc6116a902379C7238", 6, true),
  ],
  ethereum: [
    t("USDT", "Tether USD", "0xdAC17F958D2ee523a2206206994597C13D831ec7", 6, true),
    t("USDC", "USD Coin", "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48", 6, true),
    t("DAI", "Dai Stablecoin", "0x6B175474E89094C44Da98b954EedeAC495271d0F", 18, true),
    t("WETH", "Wrapped Ether", "0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2", 18),
    t("WBTC", "Wrapped BTC", "0x2260FAC5E5542a773Aa44fBCfeDf7C193bc2C599", 8),
    t("UNI", "Uniswap", "0x1f9840a85d5aF5bf1D1762F925BDADdC4201F984", 18),
  ],
  polygon: [
    t("USDT", "Tether USD (USDT0)", "0xc2132D05D31c914a87C6611C10748AEb04B58e8F", 6, true),
    t("USDC", "USD Coin", "0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359", 6, true),
    t("USDC.e", "USD Coin (PoS bridged)", "0x2791Bca1f2de4661ED88A30C99A7a9449Aa84174", 6, true),
    t("DAI", "(PoS) Dai Stablecoin", "0x8f3Cf7ad23Cd3CaDbD9735AFf958023239c6A063", 18, true),
    t("WETH", "Wrapped Ether", "0x7ceB23fD6bC0adD59E62ac25578270cFf1b9f619", 18),
    t("WBTC", "(PoS) Wrapped BTC", "0x1BFD67037B42Cf73acF2047067bd4F2C47D9BfD6", 8),
    t("LINK", "ChainLink Token", "0x53E0bca35eC356BD5ddDFebbD1Fc0fD03FaBad39", 18),
  ],
  bnb: [
    t("USDT", "Tether USD (BEP20)", "0x55d398326f99059fF775485246999027B3197955", 18, true),
    t("USDC", "USD Coin (BEP20)", "0x8AC76a51cc950d9822D68b83fE1Ad97B32Cd580d", 18, true),
    t("BUSD", "BUSD Token", "0xe9e7CEA3DedcA5984780Bafc599bD69ADd087D56", 18, true),
    t("DAI", "Dai Token (BEP20)", "0x1AF3F329e8BE154074D8769D1FFa4eE058B1DBc3", 18, true),
    t("WBNB", "Wrapped BNB", "0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c", 18),
    t("BTCB", "BTCB Token", "0x7130d2A12B9BCbFAe4f2634d864A1Ee1Ce3Ead9c", 18),
    t("ETH", "Ethereum Token (BEP20)", "0x2170Ed0880ac9A755fd29B2688956BD959F933F8", 18),
  ],
  arbitrum: [
    t("USDT", "Tether USD (USDT0)", "0xFd086bC7CD5C481DCC9C85ebE478A1C0b69FCbb9", 6, true),
    t("USDC", "USD Coin", "0xaf88d065e77c8cC2239327C5EDb3A432268e5831", 6, true),
    t("DAI", "Dai Stablecoin", "0xDA10009cBd5D07dd0CeCc66161FC93D7c9000da1", 18, true),
    t("WETH", "Wrapped Ether", "0x82aF49447D8a07e3bd95BD0d56f35241523fBab1", 18),
    t("WBTC", "Wrapped BTC", "0x2f2a2543B76A4166549F7aaB2e75Bef0aefC5B0f", 8),
    t("ARB", "Arbitrum", "0x912CE59144191C1204E64559FE8253a0e49E6548", 18),
  ],
  base: [
    t("USDC", "USD Coin", "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913", 6, true),
    t("DAI", "Dai Stablecoin", "0x50c5725949A6F0c72E6C4a641F24049A917DB0Cb", 18, true),
    t("WETH", "Wrapped Ether", "0x4200000000000000000000000000000000000006", 18),
  ],
};

export const SPL_TOKENS = {
  "sol-devnet": [
    { symbol: "USDC", name: "USD Coin (devnet)", mint: "4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU", decimals: 6, stable: true },
  ],
  "sol-mainnet": [
    { symbol: "USDT", name: "Tether USD (SPL)", mint: "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB", decimals: 6, stable: true },
    { symbol: "USDC", name: "USD Coin (SPL)", mint: "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v", decimals: 6, stable: true },
  ],
};

/* ---------------- Custom tokens (stored locally only) ---------------- */

export const CUSTOM_TOKENS_KEY = "os-noncustodial-wallet:custom-tokens:v1";

export function loadCustomTokens(storage = globalThis.localStorage) {
  try {
    const raw = JSON.parse(storage?.getItem(CUSTOM_TOKENS_KEY) || "{}");
    return raw && typeof raw === "object" ? raw : {};
  } catch {
    return {};
  }
}
export function saveCustomToken(networkId, token, storage = globalThis.localStorage) {
  const all = loadCustomTokens(storage);
  const list = Array.isArray(all[networkId]) ? all[networkId] : [];
  const id = (token.address || token.mint || "").toLowerCase();
  if (!list.some((x) => (x.address || x.mint || "").toLowerCase() === id)) list.push(token);
  all[networkId] = list;
  try { storage?.setItem(CUSTOM_TOKENS_KEY, JSON.stringify(all)); } catch { /* ignore */ }
  return all;
}
export function tokensForNetwork(tabId, networkId, storage) {
  const curated = tabId === "sol" ? (SPL_TOKENS[networkId] || [])
    : tabId === "evm" ? (EVM_TOKENS[networkId] || []) : [];
  const custom = loadCustomTokens(storage)[networkId] || [];
  const seen = new Set(curated.map((x) => (x.address || x.mint).toLowerCase()));
  return [...curated, ...custom.filter((x) => !seen.has((x.address || x.mint || "").toLowerCase()))];
}

/* ---------------- ERC-20 ---------------- */

export const ERC20_ABI = [
  "function balanceOf(address) view returns (uint256)",
  "function transfer(address,uint256) returns (bool)",
  "function symbol() view returns (string)",
  "function name() view returns (string)",
  "function decimals() view returns (uint8)",
];

export function formatTokenAmount(raw, decimals) {
  return ethers.formatUnits(raw, decimals);
}
export function parseTokenAmount(amount, decimals) {
  return ethers.parseUnits(String(amount).trim(), decimals);
}

export async function erc20Balance(network, token, address) {
  const contract = new ethers.Contract(token.address, ERC20_ABI, providerFor(network));
  const raw = await contract.balanceOf(address);
  return { raw, formatted: formatTokenAmount(raw, token.decimals) };
}

export async function fetchErc20Metadata(network, address) {
  if (!ethers.isAddress(address)) throw new Error("That is not a valid contract address.");
  const contract = new ethers.Contract(address, ERC20_ABI, providerFor(network));
  const [symbol, decimals] = await Promise.all([contract.symbol(), contract.decimals()]);
  let name = symbol;
  try { name = await contract.name(); } catch { /* name is optional */ }
  return { symbol, name, address: ethers.getAddress(address), decimals: Number(decimals), stable: false, custom: true };
}

export async function prepareErc20Send(network, wallet, token, recipient, amount) {
  if (!ethers.isAddress(recipient)) {
    throw new Error("That recipient address is not a valid Ethereum address.");
  }
  let value;
  try {
    value = parseTokenAmount(amount, token.decimals);
  } catch {
    throw new Error("Enter a valid amount, for example 10");
  }
  if (value <= 0n) throw new Error("Amount must be greater than zero.");
  const provider = providerFor(network);
  const signer = wallet.connect(provider);
  const contract = new ethers.Contract(token.address, ERC20_ABI, signer);
  const [tokenBalance, nativeBalance, feeData] = await Promise.all([
    contract.balanceOf(wallet.address),
    provider.getBalance(wallet.address),
    provider.getFeeData(),
  ]);
  if (tokenBalance < value) {
    throw new Error(
      `Insufficient ${token.symbol}. You have ${formatTokenAmount(tokenBalance, token.decimals)} ${token.symbol} at this address.`
    );
  }
  const gasEstimate = await contract.transfer.estimateGas(recipient, value);
  const gasPrice = feeData.maxFeePerGas ?? feeData.gasPrice ?? 0n;
  const gasCost = gasEstimate * gasPrice;
  if (nativeBalance < gasCost) {
    throw new Error(
      `Not enough ${network.symbol} for network gas. This address has ` +
      `${ethers.formatEther(nativeBalance)} ${network.symbol}; estimated gas is ` +
      `${ethers.formatEther(gasCost)} ${network.symbol}. The wallet itself charges no fee.`
    );
  }
  return { contract, recipient, value, gasEstimate, gasCost, tokenBalance };
}
export async function sendPreparedErc20(prepared) {
  return prepared.contract.transfer(prepared.recipient, prepared.value);
}

/* ---------------- SPL tokens ---------------- */

export const TOKEN_PROGRAM_ID = new PublicKey("TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA");
export const ATA_PROGRAM_ID = new PublicKey("ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL");

export function associatedTokenAddress(owner, mint) {
  const [ata] = PublicKey.findProgramAddressSync(
    [new PublicKey(owner).toBuffer(), TOKEN_PROGRAM_ID.toBuffer(), new PublicKey(mint).toBuffer()],
    ATA_PROGRAM_ID
  );
  return ata;
}

export async function splBalance(network, token, ownerAddress) {
  const connection = new Connection(network.rpcUrl, "confirmed");
  const accounts = await connection.getParsedTokenAccountsByOwner(
    new PublicKey(ownerAddress), { mint: new PublicKey(token.mint) }
  );
  let raw = 0n;
  for (const { account } of accounts.value) {
    raw += BigInt(account.data.parsed.info.tokenAmount.amount);
  }
  return { raw, formatted: formatTokenAmount(raw, token.decimals) };
}

export async function fetchSplMetadata(network, mintAddress) {
  let mint;
  try { mint = new PublicKey(mintAddress.trim()); } catch {
    throw new Error("That is not a valid Solana mint address.");
  }
  const connection = new Connection(network.rpcUrl, "confirmed");
  const supply = await connection.getTokenSupply(mint);
  return {
    symbol: "SPL", name: `Custom SPL token ${mintAddress.slice(0, 6)}…`,
    mint: mint.toBase58(), decimals: supply.value.decimals, stable: false, custom: true,
  };
}

/* TransferChecked instruction, encoded by hand (no spl-token dependency):
   opcode 12 + u64 amount (LE) + u8 decimals. */
export function transferCheckedInstruction({ source, mint, destination, owner, amount, decimals }) {
  const data = Buffer.alloc(10);
  data[0] = 12;
  data.writeBigUInt64LE(BigInt(amount), 1);
  data[9] = decimals;
  return new TransactionInstruction({
    programId: TOKEN_PROGRAM_ID,
    keys: [
      { pubkey: source, isSigner: false, isWritable: true },
      { pubkey: mint, isSigner: false, isWritable: false },
      { pubkey: destination, isSigner: false, isWritable: true },
      { pubkey: owner, isSigner: true, isWritable: false },
    ],
    data,
  });
}
export function createAtaIdempotentInstruction({ payer, owner, mint }) {
  const ata = associatedTokenAddress(owner, mint);
  return new TransactionInstruction({
    programId: ATA_PROGRAM_ID,
    keys: [
      { pubkey: payer, isSigner: true, isWritable: true },
      { pubkey: ata, isSigner: false, isWritable: true },
      { pubkey: new PublicKey(owner), isSigner: false, isWritable: false },
      { pubkey: new PublicKey(mint), isSigner: false, isWritable: false },
      { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
      { pubkey: TOKEN_PROGRAM_ID, isSigner: false, isWritable: false },
    ],
    data: Buffer.from([1]), // CreateIdempotent
  });
}

export async function prepareSplSend(network, keypair, token, recipient, amount) {
  let to;
  try { to = new PublicKey(recipient.trim()); } catch {
    throw new Error("That recipient address is not a valid Solana address.");
  }
  let value;
  try { value = parseTokenAmount(amount, token.decimals); } catch {
    throw new Error("Enter a valid amount, for example 10");
  }
  if (value <= 0n) throw new Error("Amount must be greater than zero.");
  const connection = new Connection(network.rpcUrl, "confirmed");
  const mint = new PublicKey(token.mint);
  const source = associatedTokenAddress(keypair.publicKey, mint);
  const destination = associatedTokenAddress(to, mint);
  const [balance, solLamports, destInfo] = await Promise.all([
    splBalance(network, token, keypair.publicKey.toBase58()),
    connection.getBalance(keypair.publicKey),
    connection.getAccountInfo(destination),
  ]);
  if (balance.raw < value) {
    throw new Error(
      `Insufficient ${token.symbol}. You have ${balance.formatted} ${token.symbol} at this address.`
    );
  }
  // Base fee 5000 lamports; creating the recipient token account also
  // needs rent (~0.00204 SOL) paid by the sender. Wallet fee: zero.
  const rentNeeded = destInfo ? 0 : 2039280;
  if (solLamports < 5000 + rentNeeded) {
    throw new Error(
      `Not enough SOL for the network fee${rentNeeded ? " and recipient token-account rent" : ""}. ` +
      `This address has ${(solLamports / 1e9).toFixed(9)} SOL. The wallet itself charges no fee.`
    );
  }
  return { connection, to, mint, source, destination, value, needsAta: !destInfo, rentNeeded };
}

export async function sendPreparedSpl(keypair, token, prepared) {
  const tx = new Transaction();
  if (prepared.needsAta) {
    tx.add(createAtaIdempotentInstruction({
      payer: keypair.publicKey, owner: prepared.to, mint: prepared.mint,
    }));
  }
  tx.add(transferCheckedInstruction({
    source: prepared.source, mint: prepared.mint,
    destination: prepared.destination, owner: keypair.publicKey,
    amount: prepared.value, decimals: token.decimals,
  }));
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
