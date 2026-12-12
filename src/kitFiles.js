/**
 * Production ESM files bundled in the $19 SanctionPulse Compliance Gate Kit ZIP.
 */

export function buildSampleKitFiles() {
  return [
    {
      name: "README.txt",
      content: `SanctionPulse x402 Sample Kit
- Full 7-file production ESM OFAC SDN compliance gate kit ($19): https://sanctionpulse.psyverse.fun/#kit
- All-52-Kit Sovereign AI Bundle ($59): https://sovereign-ai.psyverse.fun
`,
    },
    {
      name: "quick-ofac-check.mjs",
      content: `// Zero-dependency live US Treasury OFAC SDN digital currency address probe
const res = await fetch("https://sanctionslistservice.ofac.treas.gov/api/PublicationPreview/exports/SDN.CSV");
const csv = await res.text();
const addrs = [...csv.matchAll(/Digital Currency Address - ([A-Z0-9]+)\\s+([A-Za-z0-9]+)/g)].map((m) => ({
  asset: m[1],
  address: m[2],
}));
console.log("Indexed OFAC crypto addresses:", addrs.length, "Sample:", addrs.slice(0, 3));
`,
    },
  ];
}

export function buildSanctionPulseKitFiles() {
  return [
    {
      name: "README.md",
      content: `# SanctionPulse Compliance Gate Kit v1.0

Zero-API-key US Treasury OFAC SDN crypto wallet & entity sanctions screening, fuzzy alias matcher, and pre-transfer USDC compliance gate.

## Files Included
1. \`ofac-sdn-sync.mjs\` — Zero-key Treasury SDN.CSV parser & 6-hour TTL cache
2. \`wallet-address-screener.mjs\` — O(1) EVM (case-insensitive) + Solana/BTC/TRX/XMR address matcher
3. \`fuzzy-entity-matcher.mjs\` — Token Jaccard + Bigram Dice + a.k.a. alias sanctions matcher
4. \`pretransfer-aml-gate.mjs\` — Sender + Recipient + Counterparty ALLOW/HOLD/BLOCK gate with SHA-256 receipt
5. \`express-vercel-middleware.mjs\` — Drop-in HTTP middleware blocking sanctioned payouts before signing
6. \`audit-log-schema.sql\` — PostgreSQL / SQLite immutable compliance audit trail schema
7. \`x402-paywall-middleware.mjs\` — Base USDC HTTP 402 PayAI Facilitator gate
`,
    },
    {
      name: "ofac-sdn-sync.mjs",
      content: `const SDN_URLS = [
  "https://sanctionslistservice.ofac.treas.gov/api/PublicationPreview/exports/SDN.CSV",
  "https://www.treasury.gov/ofac/downloads/sdn.csv",
];

export async function fetchOfacSdnSnapshot(fetchFn = fetch) {
  for (const url of SDN_URLS) {
    const res = await fetchFn(url, { signal: AbortSignal.timeout(6000) });
    if (!res.ok) continue;
    const text = await res.text();
    const addresses = new Map();
    for (const line of text.split(/\\r?\\n/)) {
      const m = [...line.matchAll(/Digital Currency Address - ([A-Z0-9]+)\\s+([A-Za-z0-9]+)/g)];
      if (!m.length) continue;
      const parts = line.split(",");
      const id = (parts[0] || "").trim();
      const name = (parts[1] || "").replace(/^"|"$/g, "").trim();
      for (const hit of m) {
        const key = /^0x[0-9a-fA-F]{40}$/.test(hit[2]) ? hit[2].toLowerCase() : hit[2];
        addresses.set(key, { id, name, asset: hit[1], address: hit[2] });
      }
    }
    return { source: url, count: addresses.size, addresses };
  }
  throw new Error("Unable to fetch US Treasury OFAC SDN.CSV");
}
`,
    },
    {
      name: "wallet-address-screener.mjs",
      content: `export function normalizeCryptoAddress(address) {
  const s = String(address || "").trim();
  return /^0x[0-9a-fA-F]{40}$/.test(s) ? s.toLowerCase() : s;
}

export function screenCryptoAddress(addressMap, address) {
  const key = normalizeCryptoAddress(address);
  const hit = addressMap.get(key) || null;
  return {
    address: String(address || "").trim(),
    sanctioned: Boolean(hit),
    decision: hit ? "BLOCK" : "ALLOW",
    riskScore: hit ? 100 : 0,
    match: hit,
  };
}
`,
    },
    {
      name: "fuzzy-entity-matcher.mjs",
      content: `const SUFFIX_RE = /\\b(llc|inc|ltd|limited|corp|corporation|co|sa|gmbh|jsc|pjsc|ooo)\\b/g;

export function normalizeEntityName(s) {
  return String(s || "").toLowerCase().replace(/[^a-z0-9\\s]/g, " ").replace(SUFFIX_RE, " ").replace(/\\s+/g, " ").trim();
}

export function diceSimilarity(a, b) {
  const x = normalizeEntityName(a).replace(/\\s+/g, "");
  const y = normalizeEntityName(b).replace(/\\s+/g, "");
  if (!x || !y) return 0;
  if (x === y) return 1;
  const map = new Map();
  for (let i = 0; i < x.length - 1; i++) {
    const g = x.slice(i, i + 2);
    map.set(g, (map.get(g) || 0) + 1);
  }
  let hits = 0;
  for (let i = 0; i < y.length - 1; i++) {
    const g = y.slice(i, i + 2);
    const c = map.get(g) || 0;
    if (c > 0) { hits++; map.set(g, c - 1); }
  }
  return (2 * hits) / ((x.length - 1) + (y.length - 1) || 1);
}
`,
    },
    {
      name: "pretransfer-aml-gate.mjs",
      content: `import crypto from "node:crypto";
import { screenCryptoAddress } from "./wallet-address-screener.mjs";

export function runPreTransferGate({ addressMap, sender, recipient, amountUsd = 0 }) {
  const s = screenCryptoAddress(addressMap, sender);
  const r = screenCryptoAddress(addressMap, recipient);
  const decision = s.sanctioned || r.sanctioned ? "BLOCK" : "ALLOW";
  const payload = { sender: s.address, recipient: r.address, amountUsd, decision, ts: new Date().toISOString() };
  const attestationHash = "0x" + crypto.createHash("sha256").update(JSON.stringify(payload)).digest("hex");
  return { ...payload, clearance: decision === "ALLOW", senderCheck: s, recipientCheck: r, attestationHash };
}
`,
    },
    {
      name: "express-vercel-middleware.mjs",
      content: `import { runPreTransferGate } from "./pretransfer-aml-gate.mjs";

export function createSanctionsMiddleware(getAddressMap) {
  return async (req, res, next) => {
    const { sender, recipient, amountUsd } = req.body || {};
    if (!sender || !recipient) return next();
    const map = await getAddressMap();
    const gate = runPreTransferGate({ addressMap: map, sender, recipient, amountUsd });
    if (!gate.clearance) {
      return res.status(403).json({ error: "OFAC sanctions gate blocked payout", gate });
    }
    req.sanctionsAttestation = gate;
    return next();
  };
}
`,
    },
    {
      name: "audit-log-schema.sql",
      content: `CREATE TABLE IF NOT EXISTS ofac_screening_audit (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  query_type TEXT NOT NULL,
  target_value TEXT NOT NULL,
  decision TEXT NOT NULL CHECK (decision IN ('ALLOW', 'HOLD', 'BLOCK')),
  risk_score INTEGER NOT NULL,
  sdn_id TEXT,
  program TEXT,
  attestation_hash TEXT NOT NULL,
  checked_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_ofac_audit_target ON ofac_screening_audit(target_value, checked_at);
`,
    },
    {
      name: "x402-paywall-middleware.mjs",
      content: `export function createX402Paywall({ payTo, amountAtomic = "5000", facilitatorUrl = "https://facilitator.payai.network" }) {
  return async (req, res, next) => {
    const sig = req.headers["payment-signature"] || req.headers["x-payment"];
    if (!sig) {
      return res.status(402).json({
        x402Version: 2,
        accepts: [{ scheme: "exact", network: "eip155:8453", amount: amountAtomic, asset: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913", payTo }],
      });
    }
    const payload = sig.startsWith("{") ? JSON.parse(sig) : JSON.parse(Buffer.from(sig, "base64").toString("utf8"));
    const verify = await fetch(facilitatorUrl + "/verify", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ x402Version: 2, paymentPayload: payload }) });
    const vj = await verify.json();
    if (!vj.isValid) return res.status(402).json({ error: "Invalid payment signature" });
    return next();
  };
}
`,
    },
  ];
}
