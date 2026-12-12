/**
 * Shared HTTP router for Vercel Serverless (api/index.js) and local Node server (server.js).
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  CANONICAL_URL,
  PAY_TO_ADDRESS,
  PRICING,
  SANCTIONPULSE_GUIDES,
  SERVICE_ID,
  SERVICE_NAME,
  SERVICE_VERSION,
} from "./config.js";
import { buildLlmsTxt, buildMcpManifest, buildOpenApiSpec, buildX402Catalog } from "./discovery.js";
import { handleMcpRequest } from "./mcp.js";
import { renderBadgeSvg, renderGuidePage, renderHomePage, renderReportPage } from "./pages.js";
import {
  attestTransfer,
  getSampleAddressScreen,
  getSampleAttestScreen,
  getSampleEntityScreen,
  isLikelyCryptoAddress,
  screenAddress,
  screenBatch,
  screenEntity,
  validateAddressParams,
  validateAttestParams,
  validateBatchParams,
  validateEntityParams,
} from "./sanctionEngine.js";
import {
  buildSampleZipBuffer,
  buildZipBuffer,
  getKitManifest,
  verifyKitToken,
  verifyOnChainStablecoinOrder,
} from "./txVerifier.js";
import {
  buildCompactPaymentHeader,
  buildPaymentRequiredBody,
  encodeBase64Json,
  extractPaymentHeader,
  verifyAndSettleX402,
} from "./x402.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.resolve(__dirname, "..", "public");

function corsHeaders(extra = {}) {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, HEAD, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, PAYMENT-SIGNATURE, X-PAYMENT, Authorization",
    "Access-Control-Expose-Headers": "PAYMENT-REQUIRED, PAYMENT-RESPONSE, X-PAYMENT-RESPONSE",
    ...extra,
  };
}

function sendRaw(req, res, statusCode, body, headers = {}) {
  res.writeHead(statusCode, corsHeaders(headers));
  if (req.method === "HEAD") {
    res.end();
    return;
  }
  res.end(body);
}

function sendJson(req, res, statusCode, data, extraHeaders = {}) {
  sendRaw(req, res, statusCode, JSON.stringify(data, null, 2), {
    "Content-Type": "application/json; charset=utf-8",
    ...extraHeaders,
  });
}

function sendHtml(req, res, statusCode, html) {
  sendRaw(req, res, statusCode, html, {
    "Content-Type": "text/html; charset=utf-8",
  });
}

async function readJsonBody(req) {
  if (req.body && typeof req.body === "object") return req.body;
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const raw = Buffer.concat(chunks).toString("utf8").trim();
  if (!raw) return {};
  return JSON.parse(raw);
}

function getBaseUrl(req) {
  const host = req.headers["x-forwarded-host"] || req.headers.host || "";
  if (host.includes("sanctionpulse.psyverse.fun")) return CANONICAL_URL;
  if (!host) return CANONICAL_URL;
  const proto =
    req.headers["x-forwarded-proto"] ||
    (host.startsWith("127.0.0.1") || host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

async function handlePaidX402Route({
  req,
  res,
  baseUrl,
  amountAtomic,
  description,
  bazaarMeta,
  validateInput,
  runner,
  fetchFn = fetch,
}) {
  const resourceUrl = `${baseUrl}${new URL(req.url, baseUrl).pathname}`;
  const paymentPayload = extractPaymentHeader(req.headers);

  if (!paymentPayload) {
    const body = buildPaymentRequiredBody({ amountAtomic, resourceUrl, description, bazaarMeta });
    const encoded = encodeBase64Json(body);
    return sendJson(req, res, 402, body, {
      "PAYMENT-REQUIRED":
        encoded.length <= 8192 ? encoded : buildCompactPaymentHeader({ amountAtomic, resourceUrl, description }),
    });
  }

  const inputError = validateInput ? validateInput() : null;
  if (inputError) {
    return sendJson(req, res, 400, { error: inputError });
  }

  let settled;
  try {
    settled = await verifyAndSettleX402({ paymentPayload, amountAtomic, resourceUrl, description, fetchFn });
  } catch (err) {
    return sendJson(req, res, 400, { error: err?.message || "Invalid request parameters" });
  }

  if (!settled.ok) {
    const body = {
      ...buildPaymentRequiredBody({ amountAtomic, resourceUrl, description, bazaarMeta }),
      verificationFailedReason: settled.reason,
    };
    const encoded = encodeBase64Json(body);
    return sendJson(req, res, 402, body, {
      "PAYMENT-REQUIRED":
        encoded.length <= 8192 ? encoded : buildCompactPaymentHeader({ amountAtomic, resourceUrl, description }),
    });
  }

  const result = await runner();
  const receiptHeader = encodeBase64Json({ success: true, payer: settled.payer, settlement: settled.settlement });
  return sendJson(
    req,
    res,
    200,
    { ...result, x402_settlement: settled.settlement },
    { "PAYMENT-RESPONSE": receiptHeader, "X-PAYMENT-RESPONSE": receiptHeader }
  );
}

export async function routeRequest(req, res, { fetchFn = fetch } = {}) {
  if (req.method === "OPTIONS") {
    res.writeHead(204, corsHeaders());
    res.end();
    return;
  }

  const baseUrl = getBaseUrl(req);
  const urlObj = new URL(req.url || "/", baseUrl);
  const pathname = urlObj.pathname;
  const sp = urlObj.searchParams;

  if (pathname === "/icon.svg") {
    const svg = fs.readFileSync(path.join(PUBLIC_DIR, "icon.svg"));
    return sendRaw(req, res, 200, svg, { "Content-Type": "image/svg+xml; charset=utf-8" });
  }

  if (pathname === "/og.png") {
    const ogPath = path.join(PUBLIC_DIR, "og.png");
    if (fs.existsSync(ogPath)) {
      return sendRaw(req, res, 200, fs.readFileSync(ogPath), { "Content-Type": "image/png" });
    }
    return sendJson(req, res, 404, { error: "og.png not generated yet" });
  }

  if (pathname === "/robots.txt") {
    return sendRaw(req, res, 200, `User-agent: *\nAllow: /\nSitemap: ${CANONICAL_URL}/sitemap.xml\n`, {
      "Content-Type": "text/plain; charset=utf-8",
    });
  }

  if (pathname === "/sitemap.xml") {
    const urls = ["/", "/report", ...SANCTIONPULSE_GUIDES.map((g) => `/guides/${g.slug}`)];
    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
      .map((u) => `  <url><loc>${CANONICAL_URL}${u}</loc></url>`)
      .join("\n")}\n</urlset>\n`;
    return sendRaw(req, res, 200, xml, { "Content-Type": "application/xml; charset=utf-8" });
  }

  if (pathname === "/llms.txt") {
    return sendRaw(req, res, 200, buildLlmsTxt(baseUrl), { "Content-Type": "text/plain; charset=utf-8" });
  }

  if (pathname === "/.well-known/x402.json" || pathname === "/.well-known/x402") {
    return sendJson(req, res, 200, buildX402Catalog(baseUrl));
  }

  if (pathname === "/.well-known/mcp.json") {
    return sendJson(req, res, 200, buildMcpManifest(baseUrl));
  }

  if (pathname === "/openapi.json") {
    return sendJson(req, res, 200, buildOpenApiSpec(baseUrl));
  }

  if (pathname === "/api/health") {
    return sendJson(req, res, 200, {
      ok: true,
      service: SERVICE_ID,
      name: SERVICE_NAME,
      version: SERVICE_VERSION,
      payTo: PAY_TO_ADDRESS,
      network: "eip155:8453",
      kitPriceUsd: PRICING.kitUsd,
    });
  }

  if (pathname === "/api/kit-manifest") {
    return sendJson(req, res, 200, getKitManifest());
  }

  if (pathname === "/api/sample-kit") {
    return sendRaw(req, res, 200, buildSampleZipBuffer(), {
      "Content-Type": "application/zip",
      "Content-Disposition": 'attachment; filename="sanctionpulse-sample-kit.zip"',
    });
  }

  if (pathname === "/api/verify-tx") {
    const body = req.method === "POST" ? await readJsonBody(req).catch(() => ({})) : {};
    const chain = sp.get("chain") || body.chain || "base";
    const txHash = sp.get("txHash") || body.txHash || "";
    const out = await verifyOnChainStablecoinOrder({ chain, txHash, fetchFn });
    return sendJson(req, res, out.status, out);
  }

  if (pathname === "/api/download-kit") {
    const token = sp.get("token") || "";
    const check = verifyKitToken(token);
    if (!check.valid) return sendJson(req, res, 403, { error: check.reason });
    return sendRaw(req, res, 200, buildZipBuffer(), {
      "Content-Type": "application/zip",
      "Content-Disposition": 'attachment; filename="sanctionpulse-compliance-kit-v1.0.zip"',
    });
  }

  if (pathname === "/api/sample/address") {
    return sendJson(req, res, 200, getSampleAddressScreen());
  }
  if (pathname === "/api/sample/entity") {
    return sendJson(req, res, 200, getSampleEntityScreen());
  }
  if (pathname === "/api/sample/attest") {
    return sendJson(req, res, 200, getSampleAttestScreen());
  }

  if (pathname === "/api/sanctions/address" && (req.method === "GET" || req.method === "POST" || req.method === "HEAD")) {
    const body = req.method === "POST" ? await readJsonBody(req).catch(() => ({})) : {};
    const params = {
      address: sp.get("address") || body.address || "0x252a8bd2319d8a555b872990601221b3a2053bce",
      chain: sp.get("chain") || body.chain || "",
    };
    return handlePaidX402Route({
      req,
      res,
      baseUrl,
      amountAtomic: PRICING.addressAtomic,
      description: "Screen EVM, Solana, BTC, TRX, or XMR wallet address against US Treasury OFAC SDN ($0.005 Base USDC)",
      bazaarMeta: {
        method: req.method === "POST" ? "POST" : "GET",
        ...(req.method === "POST" ? { bodyParams: params } : { queryParams: params }),
        outputExample: getSampleAddressScreen(),
      },
      validateInput: () => validateAddressParams(params),
      runner: () => screenAddress(params, fetchFn),
      fetchFn,
    });
  }

  if (pathname === "/api/sanctions/entity" && (req.method === "GET" || req.method === "POST" || req.method === "HEAD")) {
    const body = req.method === "POST" ? await readJsonBody(req).catch(() => ({})) : {};
    const params = {
      name: sp.get("name") || body.name || "GARANTEX EUROPE OU",
      country: sp.get("country") || body.country || "",
      minScore: String(sp.get("minScore") || body.minScore || "0.72"),
    };
    return handlePaidX402Route({
      req,
      res,
      baseUrl,
      amountAtomic: PRICING.entityAtomic,
      description: "Fuzzy screen entity, individual, vessel & a.k.a. alias against US Treasury OFAC SDN ($0.005 Base USDC)",
      bazaarMeta: {
        method: req.method === "POST" ? "POST" : "GET",
        ...(req.method === "POST" ? { bodyParams: params } : { queryParams: params }),
        outputExample: getSampleEntityScreen(),
      },
      validateInput: () => validateEntityParams(params),
      runner: () => screenEntity({ name: params.name, country: params.country, minScore: Number(params.minScore) }, fetchFn),
      fetchFn,
    });
  }

  if (pathname === "/api/sanctions/batch" && (req.method === "GET" || req.method === "POST" || req.method === "HEAD")) {
    const body = req.method === "POST" ? await readJsonBody(req).catch(() => ({})) : {};
    const targets =
      sp.get("targets") ||
      body.targets ||
      ["0x252a8bd2319d8a555b872990601221b3a2053bce", "GARANTEX EUROPE OU", PAY_TO_ADDRESS];
    return handlePaidX402Route({
      req,
      res,
      baseUrl,
      amountAtomic: PRICING.batchAtomic,
      description: "Batch screen up to 25 wallet addresses or entity names against US Treasury OFAC SDN ($0.008 Base USDC)",
      bazaarMeta: {
        method: req.method === "POST" ? "POST" : "GET",
        ...(req.method === "POST"
          ? { bodyParams: { targets: "0x252a8bd2319d8a555b872990601221b3a2053bce,GARANTEX EUROPE OU" } }
          : { queryParams: { targets: "0x252a8bd2319d8a555b872990601221b3a2053bce,GARANTEX EUROPE OU" } }),
        outputExample: getSampleAddressScreen(),
      },
      validateInput: () => validateBatchParams({ targets }),
      runner: () => screenBatch({ targets }, fetchFn),
      fetchFn,
    });
  }

  if (pathname === "/api/sanctions/attest" && (req.method === "GET" || req.method === "POST" || req.method === "HEAD")) {
    const body = req.method === "POST" ? await readJsonBody(req).catch(() => ({})) : {};
    const params = {
      sender: sp.get("sender") || body.sender || PAY_TO_ADDRESS,
      recipient: sp.get("recipient") || body.recipient || "0x252a8bd2319d8a555b872990601221b3a2053bce",
      entity: sp.get("entity") || body.entity || "",
      amountUsd: String(sp.get("amountUsd") || body.amountUsd || "500"),
      chain: sp.get("chain") || body.chain || "base",
    };
    return handlePaidX402Route({
      req,
      res,
      baseUrl,
      amountAtomic: PRICING.attestAtomic,
      description: "Pre-transfer USDC/B2B AML compliance gate & SHA-256 attestationHash ($0.01 Base USDC)",
      bazaarMeta: {
        method: req.method === "POST" ? "POST" : "GET",
        ...(req.method === "POST" ? { bodyParams: params } : { queryParams: params }),
        outputExample: getSampleAttestScreen(),
      },
      validateInput: () => validateAttestParams(params),
      runner: () => attestTransfer(params, fetchFn),
      fetchFn,
    });
  }

  if (pathname === "/mcp" && req.method === "POST") {
    try {
      const rpc = await readJsonBody(req);
      const out = await handleMcpRequest(rpc, { baseUrl, headers: req.headers, fetchFn });
      if (out === null) return sendRaw(req, res, 202, "");
      return sendJson(req, res, 200, out);
    } catch (err) {
      return sendJson(req, res, 400, { jsonrpc: "2.0", id: null, error: { code: -32700, message: err.message } });
    }
  }

  if (pathname === "/" && (req.method === "GET" || req.method === "HEAD")) {
    return sendHtml(req, res, 200, renderHomePage());
  }

  if (pathname === "/badge.svg" && (req.method === "GET" || req.method === "HEAD")) {
    const q = sp.get("q") || "";
    const status = q ? `${q.slice(0, 12)} | OFAC` : "OFAC SDN | $0.005";
    return sendRaw(req, res, 200, renderBadgeSvg({ status }), {
      "Content-Type": "image/svg+xml; charset=utf-8",
    });
  }

  if (pathname === "/report" && (req.method === "GET" || req.method === "HEAD")) {
    const q = (sp.get("q") || "0x252a8bd2319d8a555b872990601221b3a2053bce").trim();
    let resultData = null;
    try {
      if (isLikelyCryptoAddress(q) && !validateAddressParams({ address: q })) {
        resultData = await screenAddress({ address: q }, fetchFn, { live: false });
      } else if (!validateEntityParams({ name: q })) {
        resultData = await screenEntity({ name: q }, fetchFn, { live: false });
      }
    } catch {
      resultData = null;
    }
    return sendHtml(req, res, 200, renderReportPage({ query: q, resultData }));
  }

  if (pathname.startsWith("/guides/") && (req.method === "GET" || req.method === "HEAD")) {
    const slug = pathname.slice("/guides/".length).replace(/\/+$/, "");
    const guide = SANCTIONPULSE_GUIDES.find((g) => g.slug === slug);
    if (!guide) return sendJson(req, res, 404, { error: "Guide not found" });
    return sendHtml(req, res, 200, renderGuidePage(guide));
  }

  return sendJson(req, res, 404, { error: "Not found", service: SERVICE_ID });
}
