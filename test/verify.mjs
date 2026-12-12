import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import http from "node:http";
import path from "node:path";
import { PAY_TO_ADDRESS } from "../src/config.js";
import { routeRequest } from "../src/router.js";
import {
  attestTransfer,
  clearDatasetCache,
  screenAddress,
  screenBatch,
  screenEntity,
  validateAddressParams,
  validateBatchParams,
  validateEntityParams,
} from "../src/sanctionEngine.js";
import {
  buildZipBuffer,
  evaluateStablecoinReceipt,
  getKitManifest,
  verifyKitToken,
  verifyOnChainStablecoinOrder,
} from "../src/txVerifier.js";

const MOCK_SDN_CSV = [
  '36,"AEROCARIBBEAN AIRLINES",-0- ,"CUBA",-0- ,-0- ,-0- ,-0- ,-0- ,-0- ,-0- ,-0- ',
  '24003,"MESRI, Behzad","individual","HRIT-IR] [CYBER2",-0- ,-0- ,-0- ,-0- ,-0- ,-0- ,-0- ,"Digital Currency Address - XBT 12aNKp2iDKuhEde2YfPdd4DFGenRUTKupL; Digital Currency Address - ETH 0x252a8bd2319d8a555b872990601221b3a2053bce."',
  '36512,"GARANTEX EUROPE OU",-0- ,"RUSSIA-EO14024",-0- ,-0- ,-0- ,-0- ,-0- ,-0- ,-0- ,"a.k.a. \'GARANTEX\'; Digital Currency Address - ETH 0x6f1ca141a28907f78ebaa64fb83a9088b02a8352."',
].join("\n") + "\n" + Array.from({ length: 1100 }, (_, i) => `${90000 + i},"FILLER ENTITY ${i}",-0-,-0-,-0-,-0-,-0-,-0-,-0-,-0-,-0-,-0-`).join("\n");

function mockFetchFactory() {
  return async (url, opts = {}) => {
    const u = String(url);
    if (u.includes("SDN.CSV") || u.includes("sdn.csv")) {
      return new Response(MOCK_SDN_CSV, { status: 200 });
    }
    if (u.includes("facilitator.payai.network/verify")) {
      return new Response(JSON.stringify({ isValid: true, payer: "0x1111111111111111111111111111111111111111" }), { status: 200 });
    }
    if (u.includes("facilitator.payai.network/settle")) {
      return new Response(JSON.stringify({ success: true, transaction: "0xsettled" }), { status: 200 });
    }
    if (u.includes("base") || u.includes("arbitrum") || u.includes("rpc")) {
      const body = JSON.parse(opts.body || "{}");
      if (body.method === "eth_getTransactionReceipt") {
        const paddedTo = "0x000000000000000000000000" + PAY_TO_ADDRESS.slice(2).toLowerCase();
        const paddedFrom = "0x0000000000000000000000001111111111111111111111111111111111111111";
        return new Response(
          JSON.stringify({
            result: {
              status: "0x1",
              from: "0x1111111111111111111111111111111111111111",
              logs: [
                {
                  address: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
                  topics: [
                    "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef",
                    paddedFrom,
                    paddedTo,
                  ],
                  data: "0x000000000000000000000000000000000000000000000000000000000121eac0", // 19,000,000
                },
              ],
            },
          }),
          { status: 200 }
        );
      }
    }
    return new Response("not found", { status: 404 });
  };
}

async function runTests() {
  const mockFetch = mockFetchFactory();
  clearDatasetCache();

  // 1. Address screening (sanctioned mixed-case EVM + clean address)
  const hit = await screenAddress({ address: "0x252A8BD2319D8A555B872990601221B3A2053BCE" }, mockFetch);
  assert.equal(hit.sanctioned, true);
  assert.equal(hit.decision, "BLOCK");
  assert.equal(hit.riskScore, 100);
  assert.ok(hit.matches[0].program.includes("CYBER2"));
  assert.equal(hit.auditReceipt.length, 64);

  const clean = await screenAddress({ address: PAY_TO_ADDRESS }, mockFetch);
  assert.equal(clean.sanctioned, false);
  assert.equal(clean.decision, "ALLOW");
  assert.equal(clean.riskScore, 0);

  // 2. Entity & alias fuzzy screening + embargo country
  const entHit = await screenEntity({ name: "Garantex" }, mockFetch);
  assert.equal(entHit.decision, "BLOCK");
  assert.equal(entHit.matches[0].sdnId, "36512");

  const countryHold = await screenEntity({ name: "Acme Normal Corp", country: "IR" }, mockFetch);
  assert.equal(countryHold.decision, "BLOCK");
  assert.equal(countryHold.embargoAlert.name, "Iran");

  // 3. Batch screening & pre-transfer attestation
  const batch = await screenBatch(
    { targets: ["0x252a8bd2319d8a555b872990601221b3a2053bce", PAY_TO_ADDRESS, "GARANTEX EUROPE OU"] },
    mockFetch
  );
  assert.equal(batch.totalScreened, 3);
  assert.equal(batch.blockedCount, 2);
  assert.equal(batch.clearCount, 1);
  assert.equal(batch.overallDecision, "BLOCK");

  const attestBlocked = await attestTransfer(
    { sender: PAY_TO_ADDRESS, recipient: "0x252a8bd2319d8a555b872990601221b3a2053bce", amountUsd: "100", chain: "base" },
    mockFetch
  );
  assert.equal(attestBlocked.decision, "BLOCK");
  assert.equal(attestBlocked.clearance, false);
  assert.ok(attestBlocked.attestationHash.startsWith("0x"));

  const attestClear = await attestTransfer(
    { sender: PAY_TO_ADDRESS, recipient: "0x1111111111111111111111111111111111111111", amountUsd: "100", chain: "base" },
    mockFetch
  );
  assert.equal(attestClear.decision, "ALLOW");
  assert.equal(attestClear.clearance, true);

  // 4. Input validators
  assert.ok(validateAddressParams({ address: "bad" }));
  assert.ok(validateEntityParams({ name: "x" }));
  assert.ok(validateBatchParams({ targets: [] }));

  // 5. ZIP kit + 5-chain USDC verifier + HMAC license token
  const manifest = getKitManifest();
  assert.equal(manifest.totalFiles, 8);
  const zipBuf = buildZipBuffer();
  assert.equal(zipBuf.subarray(0, 2).toString("utf8"), "PK");

  const order = await verifyOnChainStablecoinOrder({
    chain: "base",
    txHash: "0x" + "a".repeat(64),
    fetchFn: mockFetch,
  });
  assert.equal(order.verified, true);
  assert.equal(order.amountUsd, 19);
  assert.equal(verifyKitToken(order.orderToken).valid, true);

  const lowCheck = evaluateStablecoinReceipt({
    chainKey: "base",
    receipt: { status: "0x1", from: "0x1", logs: [] },
  });
  assert.equal(lowCheck.verified, false);

  // 6. HTTP Router + 402-first + Paid x402 Settlement + MCP
  const server = http.createServer((req, res) => routeRequest(req, res, { fetchFn: mockFetch }));
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const port = server.address().port;
  const base = `http://127.0.0.1:${port}`;

  try {
    const rHome = await fetch(`${base}/`);
    assert.equal(rHome.status, 200);
    const html = await rHome.text();
    assert.ok(html.includes("tracker.js"));

    const rHead = await fetch(`${base}/sitemap.xml`, { method: "HEAD" });
    assert.equal(rHead.status, 200);

    const r402 = await fetch(`${base}/api/sanctions/address`);
    assert.equal(r402.status, 402);
    assert.ok(r402.headers.get("payment-required"));
    const body402 = await r402.json();
    assert.equal(body402.accepts[0].amount, "5000");

    const sig = Buffer.from(JSON.stringify({ x402Version: 2, payload: { sig: "0x1" } })).toString("base64");
    const rPaid = await fetch(`${base}/api/sanctions/address?address=0x252a8bd2319d8a555b872990601221b3a2053bce`, {
      headers: { "PAYMENT-SIGNATURE": sig },
    });
    assert.equal(rPaid.status, 200);
    const paidJson = await rPaid.json();
    assert.equal(paidJson.decision, "BLOCK");
    assert.equal(paidJson.x402_settlement.success, true);

    const rMcp = await fetch(`${base}/mcp`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
    });
    const mcpJson = await rMcp.json();
    assert.equal(mcpJson.result.tools.length, 8);
    assert.ok(mcpJson.result.tools.every((t) => t.annotations?.readOnlyHint === true));
  } finally {
    server.close();
  }

  // 7. CLI stdio & --sample smoke test
  const cliPath = path.resolve("bin/cli.mjs");
  const sampleRun = spawnSync("node", [cliPath, "--sample"], { encoding: "utf8" });
  assert.equal(sampleRun.status, 0);
  assert.ok(JSON.parse(sampleRun.stdout).address.decision === "BLOCK");

  const stdioRun = spawnSync(
    "node",
    [cliPath, "--stdio"],
    { input: JSON.stringify({ jsonrpc: "2.0", id: 7, method: "tools/list" }) + "\n", encoding: "utf8" }
  );
  assert.equal(stdioRun.status, 0);
  assert.equal(JSON.parse(stdioRun.stdout.trim()).result.tools.length, 8);

  console.log("ALL SANCTIONPULSE TESTS PASSED (7/7)");
}

runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
