/**
 * 5-Chain EVM USDC/USDT Transfer Verifier + HMAC-SHA256 Kit Token + Pure-Node ZIP Builder.
 */

import crypto from "node:crypto";
import { EVM_PAYMENT_CHAINS, LICENSE_SIGNING_SECRET, PAY_TO_ADDRESS, PRICING } from "./config.js";
import { buildSampleKitFiles, buildSanctionPulseKitFiles } from "./kitFiles.js";

const TRANSFER_TOPIC = "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef";

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

export function buildZipBuffer(files = buildSanctionPulseKitFiles(), rootDir = "sanctionpulse-compliance-kit/") {
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const file of files) {
    const nameBuf = Buffer.from(`${rootDir}${file.name}`, "utf8");
    const dataBuf = Buffer.from(file.content, "utf8");
    const crc = crc32(dataBuf);

    const local = Buffer.alloc(30 + nameBuf.length);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6);
    local.writeUInt16LE(0, 8);
    local.writeUInt16LE(0, 10);
    local.writeUInt16LE(0x5421, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(dataBuf.length, 18);
    local.writeUInt32LE(dataBuf.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    local.writeUInt16LE(0, 28);
    nameBuf.copy(local, 30);

    const central = Buffer.alloc(46 + nameBuf.length);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(0, 10);
    central.writeUInt16LE(0, 12);
    central.writeUInt16LE(0x5421, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(dataBuf.length, 20);
    central.writeUInt32LE(dataBuf.length, 24);
    central.writeUInt16LE(nameBuf.length, 28);
    central.writeUInt16LE(0, 30);
    central.writeUInt16LE(0, 32);
    central.writeUInt16LE(0, 34);
    central.writeUInt16LE(0, 36);
    central.writeUInt32LE(0, 38);
    central.writeUInt32LE(offset, 42);
    nameBuf.copy(central, 46);

    localParts.push(local, dataBuf);
    centralParts.push(central);
    offset += local.length + dataBuf.length;
  }

  const centralBuf = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(files.length, 8);
  eocd.writeUInt16LE(files.length, 10);
  eocd.writeUInt32LE(centralBuf.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralBuf, eocd]);
}

export function buildSampleZipBuffer() {
  return buildZipBuffer(buildSampleKitFiles(), "sanctionpulse-sample-kit/");
}

export function getKitManifest() {
  const files = buildSanctionPulseKitFiles();
  return {
    sku: "SANCTIONPULSE-KIT-V1",
    priceUsd: PRICING.kitUsd,
    totalFiles: files.length,
    totalBytes: files.reduce((acc, f) => acc + Buffer.byteLength(f.content, "utf8"), 0),
    files: files.map((f) => ({
      path: f.name,
      bytes: Buffer.byteLength(f.content, "utf8"),
      lines: f.content.split("\n").length,
    })),
  };
}

export function isValidTxHash(hash) {
  return typeof hash === "string" && /^0x[0-9a-fA-F]{64}$/.test(hash.trim());
}

export function issueKitToken({ payer, chain, tokenSymbol = "USDC", txHash, amountUsd }) {
  const payload = {
    sku: "SANCTIONPULSE-KIT-V1",
    payer,
    chain,
    tokenSymbol,
    txHash,
    amountUsd,
    issuedAt: new Date().toISOString(),
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto.createHmac("sha256", LICENSE_SIGNING_SECRET).update(encoded).digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifyKitToken(token) {
  if (!token || typeof token !== "string" || !token.includes(".")) {
    return { valid: false, reason: "Missing or malformed license token" };
  }
  const [encoded, sig] = token.split(".", 2);
  const expected = crypto.createHmac("sha256", LICENSE_SIGNING_SECRET).update(encoded).digest("base64url");
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return { valid: false, reason: "Invalid license token signature" };
  }
  return { valid: true, payload: JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) };
}

export function evaluateStablecoinReceipt({ receipt, chainKey }) {
  const chainCfg = EVM_PAYMENT_CHAINS[chainKey];
  if (!chainCfg) return { verified: false, reason: "Unsupported chain" };
  if (!receipt || receipt.status !== "0x1") return { verified: false, reason: "Transaction failed or pending" };

  const targetAddr = PAY_TO_ADDRESS.toLowerCase();
  const tokenMap = {};
  for (const [sym, info] of Object.entries(chainCfg.tokens)) {
    tokenMap[info.address.toLowerCase()] = { sym, decimals: info.decimals };
  }

  let matchedUsd = 0;
  let matchedToken = null;
  let payer = receipt.from || "unknown";

  for (const log of receipt.logs || []) {
    const tokenMeta = tokenMap[(log.address || "").toLowerCase()];
    if (!tokenMeta) continue;
    const topics = log.topics || [];
    if (topics.length < 3 || (topics[0] || "").toLowerCase() !== TRANSFER_TOPIC) continue;
    const toAddr = "0x" + topics[2].slice(-40).toLowerCase();
    if (toAddr !== targetAddr) continue;
    const amt = Number(BigInt(log.data || "0x0")) / 10 ** tokenMeta.decimals;
    matchedUsd += amt;
    matchedToken = tokenMeta.sym;
    payer = "0x" + topics[1].slice(-40).toLowerCase();
  }

  if (matchedUsd < PRICING.kitUsd * 0.99) {
    return {
      verified: false,
      reason: `Matched ${matchedUsd.toFixed(2)} USD to ${PAY_TO_ADDRESS}, requires $${PRICING.kitUsd} USDC/USDT`,
    };
  }
  return { verified: true, amountUsd: Number(matchedUsd.toFixed(4)), tokenSymbol: matchedToken, payer };
}

async function rpcGetReceipt(chainCfg, txHash, fetchFn) {
  const urls = chainCfg.rpcUrls || [chainCfg.rpcUrl];
  let lastErr = null;
  for (const url of urls) {
    try {
      const res = await fetchFn(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_getTransactionReceipt", params: [txHash] }),
        signal: AbortSignal.timeout(4500),
      });
      const json = await res.json();
      if (json.result) return json.result;
    } catch (err) {
      lastErr = err;
    }
  }
  if (lastErr) throw lastErr;
  return null;
}

export async function verifyOnChainStablecoinOrder({ chain = "base", txHash = "", fetchFn = fetch }) {
  const chainKey = String(chain || "base").toLowerCase().trim();
  if (!EVM_PAYMENT_CHAINS[chainKey]) {
    return { status: 400, verified: false, error: `Unsupported chain '${chain}'` };
  }
  if (!isValidTxHash(txHash)) {
    return { status: 400, verified: false, error: "Invalid transaction hash format (expected 0x + 64 hex)" };
  }
  try {
    const receipt = await rpcGetReceipt(EVM_PAYMENT_CHAINS[chainKey], txHash.trim(), fetchFn);
    const check = evaluateStablecoinReceipt({ receipt, chainKey });
    if (!check.verified) return { status: 402, verified: false, error: check.reason };
    const token = issueKitToken({
      payer: check.payer,
      chain: chainKey,
      tokenSymbol: check.tokenSymbol,
      txHash: txHash.trim(),
      amountUsd: check.amountUsd,
    });
    return {
      status: 200,
      verified: true,
      chain: chainKey,
      tokenSymbol: check.tokenSymbol,
      amountUsd: check.amountUsd,
      downloadUrl: `/api/download-kit?token=${encodeURIComponent(token)}`,
      orderToken: token,
    };
  } catch (err) {
    return { status: 502, verified: false, error: `RPC verification failed: ${err.message}` };
  }
}
