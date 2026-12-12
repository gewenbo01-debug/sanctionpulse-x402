/**
 * US Treasury OFAC SDN screening engine:
 * - Zero-API-key live SDN.CSV ingestion with 6-hour in-memory TTL cache
 * - Deterministic fallback to bundled 528+ crypto addresses & priority entities
 * - O(1) address lookup (case-insensitive EVM, exact Base58 BTC/SOL/TRX)
 * - Fuzzy entity + a.k.a. alias matching + embargoed jurisdiction check
 * - Batch screening (up to 25 targets) & pre-transfer SHA-256 compliance attestation
 */

import crypto from "node:crypto";
import { EMBARGOED_JURISDICTIONS, OFAC_SOURCES } from "./config.js";
import { SNAPSHOT_CRYPTO_ADDRESSES, SNAPSHOT_ENTITIES, SNAPSHOT_META } from "./ofacSnapshot.js";

const CACHE_TTL_MS = 6 * 60 * 60 * 1000;
let liveDatasetCache = null;
let liveDatasetExpiresAt = 0;

function normalizeAddressKey(addr) {
  const s = String(addr || "").trim();
  return /^0x[0-9a-fA-F]{40}$/.test(s) ? s.toLowerCase() : s;
}

export function detectAddressChainHint(addr) {
  const s = String(addr || "").trim();
  if (/^0x[0-9a-fA-F]{40}$/.test(s)) return "EVM";
  if (/^T[1-9A-HJ-NP-Za-km-z]{33}$/.test(s)) return "TRX";
  if (/^(bc1|[13])[a-zA-HJ-NP-Z0-9]{25,62}$/.test(s)) return "BTC";
  if (/^[48][0-9AB][1-9A-HJ-NP-Za-km-z]{93}$/.test(s)) return "XMR";
  if (/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(s)) return "SOL";
  return "UNKNOWN";
}

export function isLikelyCryptoAddress(value) {
  const s = String(value || "").trim();
  if (s.length < 20 || s.length > 128 || /\s/.test(s)) return false;
  return (
    /^0x[0-9a-fA-F]{40}$/.test(s) ||
    /^T[1-9A-HJ-NP-Za-km-z]{24,35}$/.test(s) ||
    /^(bc1|[13])[a-zA-HJ-NP-Z0-9]{20,62}$/.test(s) ||
    /^[1-9A-HJ-NP-Za-km-z]{32,96}$/.test(s)
  );
}

const LEGAL_SUFFIX_RE = /\b(llc|inc|ltd|limited|corp|corporation|co|sa|gmbh|jsc|pjsc|ooo|ao|plc|pte|bv|nv)\b/g;

export function normalizeName(name) {
  return String(name || "")
    .toLowerCase()
    .replace(/['"`.,\/\\()[\]{}:;-]+/g, " ")
    .replace(LEGAL_SUFFIX_RE, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function tokenize(norm) {
  if (!norm) return [];
  return norm.split(" ").filter((t) => t.length >= 2);
}

function bigrams(str) {
  const s = str.replace(/\s+/g, "");
  if (s.length < 2) return [s];
  const out = [];
  for (let i = 0; i < s.length - 1; i++) out.push(s.slice(i, i + 2));
  return out;
}

export function similarityScore(aRaw, bRaw) {
  const a = normalizeName(aRaw);
  const b = normalizeName(bRaw);
  if (!a || !b) return 0;
  if (a === b) return 1;

  const ta = new Set(tokenize(a));
  const tb = new Set(tokenize(b));
  let overlap = 0;
  for (const t of ta) {
    if (tb.has(t)) overlap++;
  }
  const union = new Set([...ta, ...tb]).size || 1;
  const jaccard = overlap / union;

  const ba = bigrams(a);
  const bb = bigrams(b);
  const counts = new Map();
  for (const g of ba) counts.set(g, (counts.get(g) || 0) + 1);
  let hits = 0;
  for (const g of bb) {
    const c = counts.get(g) || 0;
    if (c > 0) {
      hits++;
      counts.set(g, c - 1);
    }
  }
  const dice = (2 * hits) / (ba.length + bb.length || 1);

  const containsBoost = a.length >= 6 && b.length >= 6 && (b.includes(a) || a.includes(b)) ? 0.14 : 0;
  const minTokens = Math.min(ta.size, tb.size);
  const queryRecall = minTokens > 0 ? overlap / minTokens : 0;
  const tokenExactFloor = a.length >= 6 && b.length >= 6 && queryRecall === 1 ? 0.88 : 0;
  return Math.min(0.99, Number(Math.max(tokenExactFloor, 0.55 * dice + 0.45 * jaccard + containsBoost).toFixed(4)));
}

function parseCsvRows(text) {
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else if (ch !== "\r") {
      field += ch;
    }
  }
  if (field.length || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

export function buildDatasetFromCsv(csvText) {
  const rows = parseCsvRows(csvText);
  const addressMap = new Map();
  const entities = [];

  for (const row of rows) {
    if (row.length < 12) continue;
    const id = String(row[0] || "").trim();
    const name = String(row[1] || "").trim();
    if (!id || !name) continue;
    const typeRaw = String(row[2] || "").trim();
    const progRaw = String(row[3] || "").trim();
    const remRaw = String(row[11] || "").trim();
    const type = typeRaw && typeRaw !== "-0-" ? typeRaw : "Entity";
    const program = progRaw && progRaw !== "-0-" ? progRaw : "";
    const remarks = remRaw && remRaw !== "-0-" ? remRaw : "";

    const akas = [];
    const akaRe = /a\.k\.a\.\s*'([^']+)'/g;
    let m;
    while ((m = akaRe.exec(remarks)) !== null) {
      akas.push(m[1].trim());
    }

    const addrRe = /Digital Currency Address - ([A-Z0-9]+)\s+([A-Za-z0-9]+)/g;
    let am;
    while ((am = addrRe.exec(remarks)) !== null) {
      const asset = am[1];
      const address = am[2];
      const key = normalizeAddressKey(address);
      if (!addressMap.has(key)) addressMap.set(key, []);
      addressMap.get(key).push({ id, name, type, program, asset, address });
    }

    entities.push({
      id,
      name,
      norm: normalizeName(name),
      type,
      program,
      akas,
      normAkas: akas.map((a) => normalizeName(a)),
    });
  }

  return {
    source: "US Treasury OFAC SDN.CSV (live)",
    loadedAt: new Date().toISOString(),
    addressCount: addressMap.size,
    entityCount: entities.length,
    addressMap,
    entities,
  };
}

function buildSnapshotDataset() {
  const addressMap = new Map();
  for (const rec of SNAPSHOT_CRYPTO_ADDRESSES) {
    const key = normalizeAddressKey(rec.address);
    if (!addressMap.has(key)) addressMap.set(key, []);
    addressMap.get(key).push(rec);
  }
  const entities = SNAPSHOT_ENTITIES.map((e) => ({
    ...e,
    norm: normalizeName(e.name),
    normAkas: (e.akas || []).map((a) => normalizeName(a)),
  }));
  return {
    source: `${SNAPSHOT_META.source} (bundled snapshot)`,
    loadedAt: "snapshot",
    addressCount: addressMap.size,
    entityCount: entities.length,
    addressMap,
    entities,
  };
}

const SNAPSHOT_DATASET = buildSnapshotDataset();

export function clearDatasetCache() {
  liveDatasetCache = null;
  liveDatasetExpiresAt = 0;
}

export async function getOfacDataset(fetchFn = fetch, { live = true } = {}) {
  if (!live) return SNAPSHOT_DATASET;
  const now = Date.now();
  if (liveDatasetCache && now < liveDatasetExpiresAt) {
    return liveDatasetCache;
  }

  for (const url of OFAC_SOURCES) {
    try {
      const res = await fetchFn(url, {
        headers: { "User-Agent": "SanctionPulse-x402/1.0" },
        signal: AbortSignal.timeout(4500),
      });
      if (!res.ok) continue;
      const text = await res.text();
      if (text && text.length > 50_000) {
        const parsed = buildDatasetFromCsv(text);
        if (parsed.entityCount > 1000) {
          liveDatasetCache = parsed;
          liveDatasetExpiresAt = now + CACHE_TTL_MS;
          return parsed;
        }
      }
    } catch {
      // Fall through to next mirror or bundled snapshot
    }
  }
  return SNAPSHOT_DATASET;
}

export function validateAddressParams({ address = "", chain = "" } = {}) {
  const a = String(address || "").trim();
  if (!a) return "address is required (e.g. 0x... EVM, Solana, Bitcoin, or Tron wallet address)";
  if (a.length < 20 || a.length > 128 || /\s/.test(a)) {
    return "address must be a valid 20-128 char non-whitespace blockchain address";
  }
  if (!/^[a-zA-Z0-9:_-]+$/.test(a)) {
    return "address contains invalid characters";
  }
  if (chain && String(chain).length > 32) {
    return "chain must be <= 32 characters";
  }
  return null;
}

export function validateEntityParams({ name = "", country = "", minScore = "0.72" } = {}) {
  const n = String(name || "").trim();
  if (n.length < 2 || n.length > 160) {
    return "name must be between 2 and 160 characters";
  }
  if (country && !/^[A-Za-z]{2,32}$/.test(String(country).trim())) {
    return "country must be an ISO code or alphabetic name";
  }
  const ms = Number(minScore);
  if (Number.isNaN(ms) || ms < 0.45 || ms > 1) {
    return "minScore must be between 0.45 and 1.0";
  }
  return null;
}

export function validateBatchParams({ targets } = {}) {
  let list = targets;
  if (typeof targets === "string") {
    const trimmed = targets.trim();
    if (trimmed.startsWith("[")) {
      try {
        list = JSON.parse(trimmed);
      } catch {
        return "targets JSON array is malformed";
      }
    } else {
      list = trimmed.split(",").map((s) => s.trim()).filter(Boolean);
    }
  }
  if (!Array.isArray(list) || list.length === 0) {
    return "targets must be a non-empty array or comma-separated list (1-25 items)";
  }
  if (list.length > 25) {
    return "targets supports at most 25 items per batch call";
  }
  for (const item of list) {
    const val = typeof item === "string" ? item.trim() : String(item?.value || item?.target || "").trim();
    if (val.length < 2 || val.length > 160) {
      return "each target must be 2-160 characters";
    }
  }
  return null;
}

export function validateAttestParams({ sender = "", recipient = "", entity = "", amountUsd = "0", chain = "base" } = {}) {
  const errS = validateAddressParams({ address: sender, chain });
  if (errS) return `sender invalid: ${errS}`;
  const errR = validateAddressParams({ address: recipient, chain });
  if (errR) return `recipient invalid: ${errR}`;
  if (entity && (String(entity).trim().length < 2 || String(entity).trim().length > 160)) {
    return "entity must be 2-160 characters when provided";
  }
  const amt = Number(amountUsd);
  if (Number.isNaN(amt) || amt < 0 || amt > 100_000_000) {
    return "amountUsd must be a valid number between 0 and 100000000";
  }
  return null;
}

function makeReceipt(payload) {
  return crypto.createHash("sha256").update(JSON.stringify(payload)).digest("hex");
}

function screenAddressSync(dataset, { address, chain = "" }) {
  const cleaned = String(address).trim();
  const key = normalizeAddressKey(cleaned);
  const matches = dataset.addressMap.get(key) || [];
  const detectedChain = chain ? String(chain).toUpperCase() : detectAddressChainHint(cleaned);
  const sanctioned = matches.length > 0;
  const decision = sanctioned ? "BLOCK" : "ALLOW";
  const riskScore = sanctioned ? 100 : 0;

  const core = {
    queryType: "address",
    address: cleaned,
    normalizedKey: key,
    detectedChain,
    sanctioned,
    decision,
    riskScore,
    matchCount: matches.length,
    matches: matches.map((m) => ({
      sdnId: m.id,
      entityName: m.name,
      sdnType: m.type,
      program: m.program,
      asset: m.asset,
      matchedAddress: m.address,
    })),
    dataset: {
      source: dataset.source,
      indexedAddresses: dataset.addressCount,
      indexedEntities: dataset.entityCount,
    },
    checkedAt: new Date().toISOString(),
  };
  return { ...core, auditReceipt: makeReceipt(core) };
}

function screenEntitySync(dataset, { name, country = "", minScore = 0.72 }) {
  const cleaned = String(name).trim();
  const normQuery = normalizeName(cleaned);
  const threshold = Number(minScore) || 0.72;
  const hits = [];

  for (const ent of dataset.entities) {
    let best = 0;
    let matchedVia = "primary_name";
    if (ent.norm === normQuery) {
      best = 1.0;
    } else {
      best = similarityScore(cleaned, ent.name);
      for (let i = 0; i < (ent.akas || []).length; i++) {
        const aka = ent.akas[i];
        const akaScore = ent.normAkas[i] === normQuery ? 1.0 : similarityScore(cleaned, aka);
        if (akaScore > best) {
          best = akaScore;
          matchedVia = `aka:${aka}`;
        }
      }
    }
    if (best >= threshold) {
      hits.push({
        sdnId: ent.id,
        entityName: ent.name,
        sdnType: ent.type,
        program: ent.program,
        similarity: best,
        matchedVia,
        akas: (ent.akas || []).slice(0, 4),
      });
    }
  }

  hits.sort((a, b) => b.similarity - a.similarity);
  const topHits = hits.slice(0, 5);
  const topScore = topHits[0]?.similarity || 0;
  const iso = String(country || "").trim().toUpperCase();
  const jurisdiction = EMBARGOED_JURISDICTIONS[iso] || null;

  let decision = "ALLOW";
  if (topScore >= 0.85 || jurisdiction?.severity === "HIGH") {
    decision = "BLOCK";
  } else if (topScore >= threshold || jurisdiction) {
    decision = "HOLD";
  }

  const riskScore = Math.max(
    Math.round(topScore * 100),
    jurisdiction?.severity === "HIGH" ? 95 : jurisdiction ? 65 : 0
  );

  const core = {
    queryType: "entity",
    queryName: cleaned,
    country: iso || null,
    embargoAlert: jurisdiction,
    sanctioned: decision === "BLOCK",
    decision,
    riskScore,
    matchCount: topHits.length,
    matches: topHits,
    dataset: {
      source: dataset.source,
      indexedAddresses: dataset.addressCount,
      indexedEntities: dataset.entityCount,
    },
    checkedAt: new Date().toISOString(),
  };
  return { ...core, auditReceipt: makeReceipt(core) };
}

export async function screenAddress({ address, chain = "" }, fetchFn = fetch, opts = {}) {
  const dataset = await getOfacDataset(fetchFn, opts);
  return screenAddressSync(dataset, { address, chain });
}

export async function screenEntity({ name, country = "", minScore = 0.72 }, fetchFn = fetch, opts = {}) {
  const dataset = await getOfacDataset(fetchFn, opts);
  return screenEntitySync(dataset, { name, country, minScore });
}

export async function screenBatch({ targets }, fetchFn = fetch, opts = {}) {
  let list = targets;
  if (typeof targets === "string") {
    const t = targets.trim();
    list = t.startsWith("[") ? JSON.parse(t) : t.split(",").map((s) => s.trim()).filter(Boolean);
  }
  const dataset = await getOfacDataset(fetchFn, opts);
  const results = list.map((item) => {
    const val = typeof item === "string" ? item.trim() : String(item?.value || item?.target || "").trim();
    const explicitType = typeof item === "object" && item?.type ? String(item.type).toLowerCase() : "";
    const isAddr = explicitType === "address" || (explicitType !== "entity" && isLikelyCryptoAddress(val));
    if (isAddr) {
      const r = screenAddressSync(dataset, { address: val });
      return {
        target: val,
        type: "address",
        decision: r.decision,
        riskScore: r.riskScore,
        sanctioned: r.sanctioned,
        topMatch: r.matches[0] || null,
      };
    }
    const r = screenEntitySync(dataset, { name: val });
    return {
      target: val,
      type: "entity",
      decision: r.decision,
      riskScore: r.riskScore,
      sanctioned: r.sanctioned,
      topMatch: r.matches[0] || null,
    };
  });

  const blockedCount = results.filter((r) => r.decision === "BLOCK").length;
  const holdCount = results.filter((r) => r.decision === "HOLD").length;
  const overallDecision = blockedCount > 0 ? "BLOCK" : holdCount > 0 ? "HOLD" : "ALLOW";

  const core = {
    queryType: "batch",
    totalScreened: results.length,
    blockedCount,
    holdCount,
    clearCount: results.length - blockedCount - holdCount,
    overallDecision,
    results,
    dataset: {
      source: dataset.source,
      indexedAddresses: dataset.addressCount,
      indexedEntities: dataset.entityCount,
    },
    checkedAt: new Date().toISOString(),
  };
  return { ...core, auditReceipt: makeReceipt(core) };
}

export async function attestTransfer(
  { sender, recipient, entity = "", amountUsd = "0", chain = "base" },
  fetchFn = fetch,
  opts = {}
) {
  const dataset = await getOfacDataset(fetchFn, opts);
  const senderCheck = screenAddressSync(dataset, { address: sender, chain });
  const recipientCheck = screenAddressSync(dataset, { address: recipient, chain });
  const entityCheck = entity ? screenEntitySync(dataset, { name: entity }) : null;

  const decisions = [senderCheck.decision, recipientCheck.decision, entityCheck?.decision].filter(Boolean);
  const decision = decisions.includes("BLOCK") ? "BLOCK" : decisions.includes("HOLD") ? "HOLD" : "ALLOW";
  const maxRisk = Math.max(senderCheck.riskScore, recipientCheck.riskScore, entityCheck?.riskScore || 0);

  const core = {
    queryType: "attest",
    chain: String(chain || "base").toLowerCase(),
    amountUsd: Number(amountUsd || 0),
    decision,
    clearance: decision === "ALLOW",
    maxRiskScore: maxRisk,
    sender: {
      address: senderCheck.address,
      decision: senderCheck.decision,
      riskScore: senderCheck.riskScore,
      matches: senderCheck.matches,
    },
    recipient: {
      address: recipientCheck.address,
      decision: recipientCheck.decision,
      riskScore: recipientCheck.riskScore,
      matches: recipientCheck.matches,
    },
    counterpartyEntity: entityCheck
      ? {
          queryName: entityCheck.queryName,
          decision: entityCheck.decision,
          riskScore: entityCheck.riskScore,
          matches: entityCheck.matches,
        }
      : null,
    dataset: {
      source: dataset.source,
      indexedAddresses: dataset.addressCount,
      indexedEntities: dataset.entityCount,
    },
    attestedAt: new Date().toISOString(),
  };
  const attestationHash = `0x${makeReceipt(core)}`;
  return { ...core, attestationHash, auditReceipt: attestationHash.slice(2) };
}

export function getSampleAddressScreen() {
  return screenAddressSync(SNAPSHOT_DATASET, {
    address: "0x252a8bd2319d8a555b872990601221b3a2053bce",
    chain: "ethereum",
  });
}

export function getSampleEntityScreen() {
  return screenEntitySync(SNAPSHOT_DATASET, {
    name: "GARANTEX EUROPE OU",
    country: "",
    minScore: 0.72,
  });
}

export function getSampleAttestScreen() {
  const senderCheck = screenAddressSync(SNAPSHOT_DATASET, {
    address: "0x240C74A953Fc04Fe8cD713c68b53e94d9b449F8C",
    chain: "base",
  });
  const recipientCheck = screenAddressSync(SNAPSHOT_DATASET, {
    address: "0x252a8bd2319d8a555b872990601221b3a2053bce",
    chain: "base",
  });
  const core = {
    queryType: "attest",
    chain: "base",
    amountUsd: 500,
    decision: "BLOCK",
    clearance: false,
    maxRiskScore: 100,
    sender: {
      address: senderCheck.address,
      decision: senderCheck.decision,
      riskScore: senderCheck.riskScore,
      matches: senderCheck.matches,
    },
    recipient: {
      address: recipientCheck.address,
      decision: recipientCheck.decision,
      riskScore: recipientCheck.riskScore,
      matches: recipientCheck.matches,
    },
    counterpartyEntity: null,
    dataset: senderCheck.dataset,
    attestedAt: "2026-12-13T00:00:00.000Z",
  };
  const attestationHash = `0x${makeReceipt(core)}`;
  return { ...core, attestationHash, auditReceipt: attestationHash.slice(2) };
}
