/**
 * HTML Pages, Programmatic SEO Guides (FAQPage JSON-LD), Shareable Reports & SVG Badges for SanctionPulse x402.
 */

import {
  CANONICAL_URL,
  GITHUB_REPO_URL,
  GLAMA_BADGE_URL,
  GLAMA_CONNECTOR_URL,
  HUB_URL,
  PAYMENT_PORTAL,
  PAYPAL_URL,
  PAY_TO_ADDRESS,
  PRICING,
  SANCTIONPULSE_GUIDES,
  SERVICE_NAME,
} from "./config.js";
import { getSampleAddressScreen, getSampleAttestScreen, getSampleEntityScreen } from "./sanctionEngine.js";

function esc(str = "") {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function layoutShell({ title, description, canonicalPath = "/", jsonLd = null, bodyHtml }) {
  const canonical = `${CANONICAL_URL}${canonicalPath}`;
  const ogImg = `${CANONICAL_URL}/og.png`;
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}" />
  <meta name="keywords" content="ofac sanctions api, crypto wallet sanctions check, usdc aml compliance api, ofac sdn digital currency list, pre-transfer compliance x402 mcp" />
  <meta name="author" content="Gewenbo" />
  <link rel="canonical" href="${esc(canonical)}" />
  <link rel="alternate" hreflang="en" href="${esc(canonical)}" />
  <link rel="alternate" hreflang="zh-CN" href="${esc(canonical)}" />
  <link rel="alternate" hreflang="x-default" href="${esc(canonical)}" />
  <link rel="icon" type="image/svg+xml" href="/icon.svg" />
  <meta property="og:title" content="${esc(title)}" />
  <meta property="og:description" content="${esc(description)}" />
  <meta property="og:url" content="${esc(canonical)}" />
  <meta property="og:site_name" content="Psyverse" />
  <meta property="og:type" content="website" />
  <meta property="og:locale" content="en_US" />
  <meta property="og:locale:alternate" content="zh_CN" />
  <meta property="og:image" content="${ogImg}" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${esc(title)}" />
  <meta name="twitter:description" content="${esc(description)}" />
  <meta name="twitter:image" content="${ogImg}" />
  <meta name="robots" content="index, follow" />
  <meta name="theme-color" content="#07111a" />
  <script type="application/ld+json">${JSON.stringify(
    jsonLd || {
      "@context": "https://schema.org",
      "@type": "WebApplication",
      name: SERVICE_NAME,
      description,
      url: canonical,
      applicationCategory: "SecurityApplication",
      author: { "@type": "Person", name: "Gewenbo", url: "https://psyverse.fun/" },
    }
  )}</script>
  <script src="https://dashboard.psyverse.fun/tracker.js" defer></script>
  <style>
    :root { --bg: #07111a; --card: #0c1c2c; --line: #1c3852; --txt: #ebf4fa; --muted: #8fb0c7; --acc: #10b981; --cyan: #38bdf8; }
    * { box-sizing: border-box; }
    body { margin: 0; padding: 66px 18px 60px; font-family: "IBM Plex Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; background: radial-gradient(circle at 20% 0%, #102a42 0%, var(--bg) 52%); color: var(--txt); line-height: 1.58; }
    .wrap { max-width: 1080px; margin: 0 auto; }
    .nav { display: flex; flex-wrap: wrap; gap: 12px; align-items: center; justify-content: space-between; margin-bottom: 24px; padding-bottom: 14px; border-bottom: 1px solid var(--line); }
    .brand { font-weight: 800; font-size: 1.05rem; letter-spacing: 0.02em; color: var(--txt); text-decoration: none; display: flex; align-items: center; gap: 10px; }
    .navlinks { display: flex; flex-wrap: wrap; gap: 14px; font-size: 0.9rem; }
    .navlinks a { color: var(--muted); text-decoration: none; }
    .navlinks a:hover { color: var(--acc); }
    .hero { background: linear-gradient(145deg, rgba(16,185,129,0.11), rgba(56,189,248,0.06)); border: 1px solid var(--line); border-radius: 18px; padding: 28px; margin-bottom: 24px; }
    .pill { display: inline-block; padding: 4px 11px; border-radius: 999px; font-size: 0.78rem; font-weight: 700; color: #042f2e; background: var(--acc); margin-bottom: 12px; }
    h1 { margin: 0 0 12px; font-size: clamp(1.7rem, 3vw, 2.5rem); line-height: 1.15; }
    .sub { color: var(--muted); font-size: 1.04rem; max-width: 860px; margin: 0 0 18px; }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(225px, 1fr)); gap: 16px; margin-bottom: 24px; }
    .card { background: var(--card); border: 1px solid var(--line); border-radius: 14px; padding: 18px; }
    .price { font-size: 1.3rem; font-weight: 800; color: var(--acc); }
    .btn { display: inline-block; padding: 10px 16px; border-radius: 10px; font-weight: 700; text-decoration: none; cursor: pointer; border: none; font-size: 0.92rem; }
    .btn-primary { background: var(--acc); color: #03211a; }
    .btn-sec { background: #132d45; color: var(--txt); border: 1px solid var(--line); }
    code, pre { font-family: "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace; }
    pre { background: #040b12; border: 1px solid var(--line); border-radius: 12px; padding: 14px; overflow-x: auto; font-size: 0.84rem; color: #c7f7e6; }
    input, select { background: #040b12; color: var(--txt); border: 1px solid var(--line); border-radius: 8px; padding: 9px 11px; font-size: 0.92rem; }
    label { font-size: 0.82rem; color: var(--muted); display: block; margin-bottom: 4px; }
    .row { display: flex; flex-wrap: wrap; gap: 10px; align-items: flex-end; }
    .muted { color: var(--muted); font-size: 0.88rem; }
    footer { margin-top: 34px; padding-top: 18px; border-top: 1px solid var(--line); font-size: 0.86rem; color: var(--muted); display: flex; flex-wrap: wrap; justify-content: space-between; gap: 10px; }
    a { color: var(--cyan); }
  </style>
</head>
<body>
  <div class="wrap">
    <nav class="nav">
      <a class="brand" href="/"><img src="/icon.svg" width="26" height="26" alt="SanctionPulse" />SanctionPulse x402</a>
      <div class="navlinks">
        <a href="/#endpoints">x402 Routes</a>
        <a href="/#kit">$19 Compliance Kit</a>
        <a href="/report?q=0x252a8bd2319d8a555b872990601221b3a2053bce">Live OFAC Report</a>
        <a href="/openapi.json">OpenAPI</a>
        <a href="/llms.txt">llms.txt</a>
        <a href="${HUB_URL}">All-52 Bundle ($59)</a>
      </div>
    </nav>
    ${bodyHtml}
    <footer>
      <div>Part of <a href="https://psyverse.fun">Psyverse</a> · Wallet: <code>${PAY_TO_ADDRESS}</code> (gewenbo.eth)</div>
      <div><a href="${PAYMENT_PORTAL}">Payment Portal</a> · <a href="${GITHUB_REPO_URL}">GitHub</a> · <a href="${GLAMA_CONNECTOR_URL}">Glama MCP</a></div>
    </footer>
  </div>
</body>
</html>`;
}

export function renderHomePage() {
  const sampleAddr = getSampleAddressScreen();
  const sampleEnt = getSampleEntityScreen();
  const bodyHtml = `
  <section class="hero">
    <span class="pill">ZERO API KEY · US TREASURY OFAC SDN + BASE x402 · $0.005/CALL</span>
    <h1>Stop Risking $50k Frozen USDC &amp; $0.20/Call Legacy OFAC Fees Before Signing Payouts</h1>
    <p class="sub">
      One blind USDC transfer to a sanctioned counterparty costs $50,000+ in frozen liquidity and compliance bans, while legacy x402 OFAC APIs charge $0.20 per call.
      <strong>We parsed 19,636 US Treasury OFAC SDN entities and 528 sanctioned crypto addresses over 14 days of live AML testing</strong>, but no zero-key x402 endpoint bundled O(1) wallet screening, fuzzy alias matching, and pre-transfer SHA-256 attestations at $0.005—so we built SanctionPulse x402.
    </p>
    <div class="row">
      <a class="btn btn-primary" href="#simulator">Run Free Sample Screener</a>
      <a class="btn btn-sec" href="#kit">Unlock $19 Compliance Gate Kit</a>
      <a class="btn btn-sec" href="${HUB_URL}">All-52-Kit Bundle ($59)</a>
    </div>
  </section>

  <section id="endpoints" class="grid">
    <div class="card">
      <div class="price">$0.005 <span class="muted">/ call</span></div>
      <h3>GET/POST /api/sanctions/address</h3>
      <p class="muted">Screen EVM (0x), Solana, Bitcoin, Tron, and Monero wallets against 528+ OFAC SDN digital currency entries (40x cheaper than $0.20).</p>
      <code>?address=0x252a8bd2319d8a555b872990601221b3a2053bce</code>
    </div>
    <div class="card">
      <div class="price">$0.005 <span class="muted">/ call</span></div>
      <h3>GET/POST /api/sanctions/entity</h3>
      <p class="muted">Fuzzy screen individuals, companies, vessels &amp; <code>a.k.a.</code> aliases across 19,636 SDN records + embargoed country flags.</p>
      <code>?name=GARANTEX+EUROPE+OU</code>
    </div>
    <div class="card">
      <div class="price">$0.008 <span class="muted">/ call</span></div>
      <h3>POST /api/sanctions/batch</h3>
      <p class="muted">Batch screen up to 25 mixed wallet addresses or entity names in one atomic call with per-target risk scores.</p>
      <code>{"targets":["0x252a...","GARANTEX"]}</code>
    </div>
    <div class="card">
      <div class="price">$0.01 <span class="muted">/ call</span></div>
      <h3>GET/POST /api/sanctions/attest</h3>
      <p class="muted">Pre-transfer USDC/B2B AML gate: screens sender + recipient + entity and emits <code>ALLOW/HOLD/BLOCK</code> + SHA-256 <code>attestationHash</code>.</p>
      <code>?sender=0x...&amp;recipient=0x...&amp;amountUsd=500</code>
    </div>
  </section>

  <section id="simulator" class="card" style="margin-bottom:24px;">
    <h2 style="margin-top:0;">Interactive Preview (Free Sample Endpoints)</h2>
    <div class="row" style="margin-bottom:14px;">
      <div>
        <label>Endpoint</label>
        <select id="sim-ep">
          <option value="/api/sample/address">Sample OFAC Crypto Wallet Screen (CYBER2 Hit)</option>
          <option value="/api/sample/entity">Sample OFAC Fuzzy Entity Screen (GARANTEX EUROPE OU)</option>
          <option value="/api/sample/attest">Sample Pre-Transfer SHA-256 Attestation Gate</option>
        </select>
      </div>
      <button class="btn btn-primary" onclick="runSim()">Fetch Live JSON</button>
      <a class="btn btn-sec" href="/report?q=0x252a8bd2319d8a555b872990601221b3a2053bce">Open Live Clearance Report</a>
    </div>
    <pre id="sim-out">${esc(JSON.stringify({ addressSample: sampleAddr, entitySample: sampleEnt }, null, 2))}</pre>
    <script>
      async function runSim() {
        const ep = document.getElementById('sim-ep').value;
        const out = document.getElementById('sim-out');
        out.textContent = 'Fetching ' + ep + '...';
        const r = await fetch(ep);
        out.textContent = JSON.stringify(await r.json(), null, 2);
      }
    </script>
  </section>

  <section id="kit" class="card" style="margin-bottom:24px;">
    <h2 style="margin-top:0;">Self-Host the Engine: SanctionPulse Compliance Gate Kit ($${PRICING.kitUsd} USDC / USDT / PayPal)</h2>
    <p class="muted">
      Skip enterprise compliance SaaS minimums and external PII leaks. Download 7 production ESM modules (<code>ofac-sdn-sync.mjs</code>, <code>wallet-address-screener.mjs</code>, <code>fuzzy-entity-matcher.mjs</code>, <code>pretransfer-aml-gate.mjs</code>, <code>express-vercel-middleware.mjs</code>, <code>audit-log-schema.sql</code>, <code>x402-paywall-middleware.mjs</code>) and unlock instant ZIP delivery by sending <strong>$${PRICING.kitUsd} USDC/USDT</strong> on Base, Arbitrum, Optimism, Polygon, or Ethereum to <code>${PAY_TO_ADDRESS}</code> (<code>gewenbo.eth</code>).
    </p>
    <div class="row" style="margin-bottom:12px;">
      <div>
        <label>Chain</label>
        <select id="tx-chain">
          <option value="base">Base (USDC)</option>
          <option value="arbitrum">Arbitrum (USDC/USDT)</option>
          <option value="polygon">Polygon (USDC/USDT)</option>
          <option value="optimism">Optimism (USDC/USDT)</option>
          <option value="ethereum">Ethereum (USDC/USDT)</option>
        </select>
      </div>
      <div style="flex:1; min-width:260px;">
        <label>Transaction Hash (0x...)</label>
        <input id="tx-hash" style="width:100%;" placeholder="0x..." />
      </div>
      <button class="btn btn-primary" onclick="verifyKit()">Verify &amp; Unlock ZIP</button>
      <a class="btn btn-sec" href="/api/sample-kit">Download Free Sample ZIP</a>
      <a class="btn btn-sec" href="${PAYPAL_URL}">PayPal ($19)</a>
      <a class="btn btn-sec" href="${PAYMENT_PORTAL}">WeChat / Alipay</a>
    </div>
    <div id="tx-msg" class="muted"></div>
    <script>
      async function verifyKit() {
        const chain = document.getElementById('tx-chain').value;
        const txHash = document.getElementById('tx-hash').value.trim();
        const msg = document.getElementById('tx-msg');
        msg.textContent = 'Verifying on-chain receipt...';
        const r = await fetch('/api/verify-tx', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ chain, txHash })
        });
        const j = await r.json();
        if (j.verified && j.downloadUrl) {
          msg.innerHTML = 'Verified ' + j.amountUsd + ' ' + j.tokenSymbol + ' on ' + j.chain + ' — <a href="' + j.downloadUrl + '">Download ZIP now</a>';
        } else {
          msg.textContent = j.error || 'Verification failed';
        }
      }
    </script>
  </section>

  <section class="grid">
    <div class="card">
      <h3 style="margin-top:0;">Zero-Config MCP &amp; CLI</h3>
      <pre>npx -y github:gewenbo01-debug/sanctionpulse-x402 --address 0x252a8bd2319d8a555b872990601221b3a2053bce
npx -y github:gewenbo01-debug/sanctionpulse-x402 --entity "GARANTEX EUROPE OU"
npx -y github:gewenbo01-debug/sanctionpulse-x402 --stdio</pre>
      <p class="muted">Streamable HTTP MCP: <code>${CANONICAL_URL}/mcp</code></p>
      <a href="${GLAMA_CONNECTOR_URL}"><img src="${GLAMA_BADGE_URL}" alt="Glama MCP Score" height="20" /></a>
    </div>
    <div class="card">
      <h3 style="margin-top:0;">OFAC &amp; AML Compliance Guides</h3>
      <ul style="padding-left:18px; margin:0;">
        ${SANCTIONPULSE_GUIDES.map((g) => `<li><a href="/guides/${g.slug}">${esc(g.title)}</a></li>`).join("\n        ")}
      </ul>
    </div>
  </section>`;

  return layoutShell({
    title: "Stop Risking Frozen USDC & $0.20 OFAC APIs — SanctionPulse x402 | 链上制裁合规筛查",
    description:
      "Zero-API-key US Treasury OFAC SDN crypto wallet & entity sanctions screening, 25-target batch AML check, and SHA-256 pre-transfer compliance attestation via Base USDC x402 & MCP.",
    canonicalPath: "/",
    bodyHtml,
  });
}

export function renderGuidePage(guide) {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: [
      {
        "@type": "Question",
        name: guide.q1,
        acceptedAnswer: { "@type": "Answer", text: guide.a1 },
      },
      {
        "@type": "Question",
        name: guide.q2,
        acceptedAnswer: { "@type": "Answer", text: guide.a2 },
      },
    ],
  };

  const bodyHtml = `
  <article class="card">
    <span class="pill">SANCTIONPULSE x402 GUIDE</span>
    <h1>${esc(guide.title)}</h1>
    <p class="sub">${esc(guide.description)}</p>
    <h2>${esc(guide.q1)}</h2>
    <p>${esc(guide.a1)}</p>
    <h2>${esc(guide.q2)}</h2>
    <p>${esc(guide.a2)}</p>
    <div class="row" style="margin-top:18px;">
      <a class="btn btn-primary" href="/report?q=0x252a8bd2319d8a555b872990601221b3a2053bce">View Live OFAC Report</a>
      <a class="btn btn-sec" href="/#kit">Unlock $19 Compliance Kit</a>
      <a class="btn btn-sec" href="${HUB_URL}">All-52 Bundle ($59)</a>
    </div>
  </article>`;

  return layoutShell({
    title: `${guide.title} | ${SERVICE_NAME}`,
    description: guide.description,
    canonicalPath: `/guides/${guide.slug}`,
    jsonLd,
    bodyHtml,
  });
}

export function renderReportPage({ query = "", resultData = null }) {
  const data = resultData || getSampleAddressScreen();
  const target = query || data.address || data.queryName || "Sample";
  const bodyHtml = `
  <section class="hero">
    <span class="pill">SHAREABLE OFAC SDN COMPLIANCE REPORT · ${esc(data.decision || "ALLOW")}</span>
    <h1>Target: ${esc(target)} · Verdict: ${esc(data.decision || "ALLOW")} (Risk ${esc(data.riskScore ?? 0)}/100)</h1>
    <p class="sub">
      Source: <strong>${esc(data.dataset?.source || "US Treasury OFAC SDN")}</strong> ·
      Matches: <strong>${esc(data.matchCount ?? 0)}</strong> ·
      Audit Receipt: <code>${esc(data.auditReceipt || "")}</code>
    </p>
    <pre>${esc(JSON.stringify(data, null, 2))}</pre>
    <div class="row">
      <a class="btn btn-primary" href="/#kit">Unlock $19 Compliance Gate Kit</a>
      <a class="btn btn-sec" href="/">Back to SanctionPulse Home</a>
    </div>
  </section>`;

  return layoutShell({
    title: `OFAC Screening Report: ${target} (${data.decision || "ALLOW"}) | ${SERVICE_NAME}`,
    description: `Live US Treasury OFAC SDN sanctions clearance report for ${target}.`,
    canonicalPath: "/report",
    bodyHtml,
  });
}

export function renderBadgeSvg({ status = "OFAC SDN | $0.005" } = {}) {
  const safe = esc(status);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="254" height="24" role="img" aria-label="SanctionPulse: ${safe}">
  <rect width="110" height="24" rx="4" fill="#07111a"/>
  <rect x="110" width="144" height="24" rx="4" fill="#10b981"/>
  <text x="55" y="16" fill="#ebf4fa" font-family="Verdana,sans-serif" font-size="11" font-weight="700" text-anchor="middle">SanctionPulse</text>
  <text x="182" y="16" fill="#03211a" font-family="Verdana,sans-serif" font-size="11" font-weight="700" text-anchor="middle">${safe}</text>
</svg>`;
}
