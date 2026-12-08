import { ethers } from "ethers";

export const NETWORKS = [
  {
    id: "sepolia",
    name: "Sepolia Testnet",
    chainId: 11155111,
    symbol: "ETH",
    rpcUrl: "https://ethereum-sepolia-rpc.publicnode.com",
    explorer: "https://sepolia.etherscan.io",
    testnet: true,
  },
  {
    id: "ethereum",
    name: "Ethereum Mainnet",
    chainId: 1,
    symbol: "ETH",
    rpcUrl: "https://ethereum-rpc.publicnode.com",
    explorer: "https://etherscan.io",
    testnet: false,
  },
  {
    id: "polygon",
    name: "Polygon Mainnet",
    chainId: 137,
    symbol: "POL",
    rpcUrl: "https://polygon-bor-rpc.publicnode.com",
    explorer: "https://polygonscan.com",
    testnet: false,
  },
  {
    id: "bnb",
    name: "BNB Chain Mainnet",
    chainId: 56,
    symbol: "BNB",
    rpcUrl: "https://bsc-rpc.publicnode.com",
    explorer: "https://bscscan.com",
    testnet: false,
  },
  {
    id: "arbitrum",
    name: "Arbitrum One",
    chainId: 42161,
    symbol: "ETH",
    rpcUrl: "https://arbitrum-one-rpc.publicnode.com",
    explorer: "https://arbiscan.io",
    testnet: false,
  },
  {
    id: "base",
    name: "Base Mainnet",
    chainId: 8453,
    symbol: "ETH",
    rpcUrl: "https://base-rpc.publicnode.com",
    explorer: "https://basescan.org",
    testnet: false,
  },
];

// New wallets use a 24-word BIP39 mnemonic (256-bit entropy).
// Import accepts both 24-word and 12-word phrases (see isValidMnemonic).
export function createMnemonic() {
  return ethers.Mnemonic.fromEntropy(ethers.randomBytes(32)).phrase;
}

export function isValidMnemonic(phrase) {
  try {
    return ethers.Mnemonic.isValidMnemonic(phrase.trim().toLowerCase());
  } catch {
    return false;
  }
}

// Standard Ethereum derivation path m/44'/60'/0'/0/i (i = account/address index).
export function walletFromMnemonic(phrase, index = 0) {
  const mnemonic = ethers.Mnemonic.fromPhrase(phrase.trim().toLowerCase());
  return ethers.HDNodeWallet.fromMnemonic(mnemonic, `m/44'/60'/0'/0/${index}`);
}

export function providerFor(network) {
  return new ethers.JsonRpcProvider(network.rpcUrl, network.chainId, {
    staticNetwork: true,
  });
}

export async function getBalance(network, address) {
  const provider = providerFor(network);
  const wei = await provider.getBalance(address);
  return { wei, formatted: ethers.formatEther(wei) };
}

// Sanity-check a send before the confirmation screen: recipient, amount,
// balance and estimated gas. Returns everything the confirm screen needs.
export async function prepareSend(network, wallet, recipient, amountEth) {
  if (!ethers.isAddress(recipient)) {
    throw new Error("That recipient address is not a valid Ethereum address.");
  }
  let value;
  try {
    value = ethers.parseEther(String(amountEth).trim());
  } catch {
    throw new Error("Enter a valid amount, for example 0.01");
  }
  if (value <= 0n) throw new Error("Amount must be greater than zero.");

  const provider = providerFor(network);
  const signer = wallet.connect(provider);
  const [balance, gasEstimate, feeData] = await Promise.all([
    provider.getBalance(wallet.address),
    provider.estimateGas({ from: wallet.address, to: recipient, value }),
    provider.getFeeData(),
  ]);
  const gasPrice = feeData.maxFeePerGas ?? feeData.gasPrice ?? 0n;
  const gasCost = gasEstimate * gasPrice;
  if (balance < value + gasCost) {
    throw new Error(
      `Insufficient balance. You have ${ethers.formatEther(balance)} ${network.symbol}, ` +
      `but amount + estimated gas is ${ethers.formatEther(value + gasCost)} ${network.symbol}.`
    );
  }
  return { signer, recipient, value, gasEstimate, gasCost, balance };
}

export async function sendPrepared(prepared) {
  const tx = await prepared.signer.sendTransaction({
    to: prepared.recipient,
    value: prepared.value,
  });
  return tx;
}
