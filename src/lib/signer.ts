/**
 * Key-material abstraction layer (M10).
 *
 * Risk: Private keys derived from the mnemonic live in Node.js heap memory.
 * A server memory dump (OOM killer, --inspect, process snapshot) could expose
 * them. Full mitigation requires AWS KMS / HashiCorp Vault (architecture
 * change). This module provides the best practical defence available without
 * external KMS:
 *
 *  1. Keys are derived and used inside a single function call — never stored
 *     in module-level variables or closures.
 *  2. The key buffer is zeroed immediately after the signing call returns.
 *  3. All callers go through this module, so the pattern is enforced.
 *
 * Binance / major exchange practice at this scale:
 *  - Cold wallets: air-gapped HSM, manual approval for large amounts.
 *  - Warm/hot wallets: AWS KMS or Nitro Enclaves — the private key never
 *    touches general-purpose RAM; signing happens inside the enclave.
 *  - This module mirrors the warm-wallet signing contract without the enclave.
 *    Upgrade path: replace the body of each sign* function with a KMS API
 *    call when the infrastructure is ready.
 */

import { derivePrivateKey, getExchangeWallet, sendUsdt, sendTrx } from "./tron";
import {
  deriveEvmPrivateKey, getEvmExchangeWallet, sendBep20Usdt, sendBnb,
} from "./bsc";

function zeroBuffer(buf: Uint8Array): void {
  buf.fill(0);
}

/** Sign and broadcast a TRC20 USDT transfer, then zero the key. */
export async function signAndSendTrc20Usdt(
  mnemonic: string,
  walletIndex: number,
  fromAddress: string,
  toAddress: string,
  amount: number,
): Promise<string> {
  const privKey = derivePrivateKey(mnemonic, walletIndex);
  try {
    return await sendUsdt(privKey, fromAddress, toAddress, amount);
  } finally {
    zeroBuffer(privKey);
  }
}

/** Sign and broadcast a TRX transfer (gas funding), then zero the key. */
export async function signAndSendTrx(
  mnemonic: string,
  fromAddress: string,
  toAddress: string,
  amount: number,
): Promise<string> {
  const { privateKey } = getExchangeWallet(mnemonic);
  try {
    return await sendTrx(privateKey, fromAddress, toAddress, amount);
  } finally {
    zeroBuffer(privateKey);
  }
}

/** Sign and broadcast a BEP20 USDT transfer from a derived user wallet, then zero the key. */
export async function signAndSendBep20Usdt(
  mnemonic: string,
  walletIndex: number,
  fromAddress: string,
  toAddress: string,
  amount: number,
): Promise<string> {
  const privKey = deriveEvmPrivateKey(mnemonic, walletIndex);
  try {
    return await sendBep20Usdt(privKey, fromAddress, toAddress, amount);
  } finally {
    zeroBuffer(privKey);
  }
}

/** Sign and broadcast a BEP20 USDT transfer from the exchange hot wallet, then zero the key. */
export async function signAndSendBep20UsdtFromHotWallet(
  mnemonic: string,
  fromAddress: string,
  toAddress: string,
  amount: number,
): Promise<string> {
  const { privateKey } = getEvmExchangeWallet(mnemonic);
  try {
    return await sendBep20Usdt(privateKey, fromAddress, toAddress, amount);
  } finally {
    zeroBuffer(privateKey);
  }
}

/** Sign and broadcast a TRC20 USDT transfer from the exchange hot wallet, then zero the key. */
export async function signAndSendTrc20UsdtFromHotWallet(
  mnemonic: string,
  fromAddress: string,
  toAddress: string,
  amount: number,
): Promise<string> {
  const { privateKey } = getExchangeWallet(mnemonic);
  try {
    return await sendUsdt(privateKey, fromAddress, toAddress, amount);
  } finally {
    zeroBuffer(privateKey);
  }
}

/** Sign and broadcast a BNB transfer (gas funding), then zero the key. */
export async function signAndSendBnb(
  mnemonic: string,
  fromAddress: string,
  toAddress: string,
  amount: number,
): Promise<string> {
  const { privateKey } = getEvmExchangeWallet(mnemonic);
  try {
    return await sendBnb(privateKey, fromAddress, toAddress, amount);
  } finally {
    zeroBuffer(privateKey);
  }
}
