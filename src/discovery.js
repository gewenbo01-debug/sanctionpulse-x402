/**
 * Discovery descriptors for SanctionPulse x402: /.well-known/x402.json, /.well-known/mcp.json, /openapi.json, /llms.txt
 */

import {
  BASE_USDC_ADDRESS,
  CANONICAL_URL,
  GITHUB_REPO_URL,
  HUB_URL,
  PAYMENT_PORTAL,
  PAY_TO_ADDRESS,
  PRICING,
  SERVICE_ID,
  SERVICE_NAME,
  SERVICE_VERSION,
} from "./config.js";
import { getSampleAddressScreen, getSampleAttestScreen, getSampleEntityScreen } from "./sanctionEngine.js";

function buildAccept(amountAtomic, description, resourceUrl) {
  return [
    {
      scheme: "exact",
      network: "eip155:8453",
      amount: String(amountAtomic),
      asset: BASE_USDC_ADDRESS,
      payTo: PAY_TO_ADDRESS,
      maxTimeoutSeconds: 120,
      extra: {
        name: "USD Coin",
        version: "2",
        resource: resourceUrl,
        description,
      },
    },
  ];
}

export function buildX402Catalog(baseUrl = CANONICAL_URL) {
  const endpoints = [
    {
      method: "GET",
      url: `${baseUrl}/api/sanctions/address`,
      pricing: "$0.005 USDC (Base)",
      description:
        "Screen an EVM, Solana, Bitcoin, Tron, or Monero address against live US Treasury OFAC SDN digital currency addresses ($0.005 Base USDC)",
      accepts: buildAccept(
        PRICING.addressAtomic,
        "Live US Treasury OFAC SDN crypto wallet address screening ($0.005 Base USDC)",
        `${baseUrl}/api/sanctions/address`
      ),
    },
    {
      method: "GET",
      url: `${baseUrl}/api/sanctions/entity`,
      pricing: "$0.005 USDC (Base)",
      description:
        "Fuzzy screen a company, individual, vessel, or alias against 19,600+ US Treasury OFAC SDN entities & embargoed jurisdictions ($0.005 Base USDC)",
      accepts: buildAccept(
        PRICING.entityAtomic,
        "Live US Treasury OFAC SDN entity & alias fuzzy screening ($0.005 Base USDC)",
        `${baseUrl}/api/sanctions/entity`
      ),
    },
    {
      method: "POST",
      url: `${baseUrl}/api/sanctions/batch`,
      pricing: "$0.008 USDC (Base)",
      description:
        "Batch screen up to 25 wallet addresses or counterparty names against US Treasury OFAC SDN in one call ($0.008 Base USDC)",
      accepts: buildAccept(
        PRICING.batchAtomic,
        "Batch OFAC SDN screening for up to 25 addresses/entities ($0.008 Base USDC)",
        `${baseUrl}/api/sanctions/batch`
      ),
    },
    {
      method: "GET",
      url: `${baseUrl}/api/sanctions/attest`,
      pricing: "$0.01 USDC (Base)",
      description:
        "Pre-transfer USDC/B2B AML compliance gate: screens sender + recipient + counterparty entity and returns SHA-256 attestationHash ($0.01 Base USDC)",
      accepts: buildAccept(
        PRICING.attestAtomic,
        "Pre-transfer OFAC compliance gate & SHA-256 attestation receipt ($0.01 Base USDC)",
        `${baseUrl}/api/sanctions/attest`
      ),
    },
  ];

  return {
    version: "x402/2",
    x402Version: 2,
    service: `${SERVICE_NAME} — US Treasury OFAC SDN Wallet & Entity Sanctions Screening API`,
    payTo: PAY_TO_ADDRESS,
    network: "eip155:8453",
    sampleUrl: `${baseUrl}/api/sample/address`,
    resources: [
      `${baseUrl}/api/sanctions/address`,
      `${baseUrl}/api/sanctions/entity`,
      `${baseUrl}/api/sanctions/batch`,
      `${baseUrl}/api/sanctions/attest`,
    ],
    accepts: endpoints[0].accepts,
    provider: {
      name: SERVICE_NAME,
      description:
        "Zero-API-key US Treasury OFAC SDN crypto wallet & entity sanctions screening, 25-target batch AML check, and SHA-256 pre-transfer compliance attestation via Base USDC x402 or MCP.",
      ens: "gewenbo.eth",
      wallet: PAY_TO_ADDRESS,
      url: baseUrl,
      github: GITHUB_REPO_URL,
      paymentPortal: PAYMENT_PORTAL,
      bundleHub: HUB_URL,
    },
    mcp: {
      transport: "streamable-http",
      url: `${baseUrl}/mcp`,
      tools: [
        "screen_sanctions_address",
        "screen_sanctions_entity",
        "screen_sanctions_batch",
        "attest_transfer_compliance",
        "screen_sanctions_address_paid",
        "screen_sanctions_entity_paid",
        "screen_sanctions_batch_paid",
        "attest_transfer_compliance_paid",
      ],
    },
    endpoints,
  };
}

export function buildMcpManifest(baseUrl = CANONICAL_URL) {
  return {
    name: SERVICE_NAME,
    version: SERVICE_VERSION,
    description:
      "Zero-API-key US Treasury OFAC SDN crypto wallet & entity sanctions screening, batch AML check, and pre-transfer compliance attestation.",
    transport: "streamable-http",
    endpoint: `${baseUrl}/mcp`,
    registryName: `io.github.gewenbo01-debug/${SERVICE_ID}`,
    homepage: baseUrl,
    repository: GITHUB_REPO_URL,
  };
}

export function buildOpenApiSpec(baseUrl = CANONICAL_URL) {
  return {
    openapi: "3.1.0",
    info: {
      title: `${SERVICE_NAME} API`,
      version: SERVICE_VERSION,
      description:
        "Zero-API-key US Treasury OFAC SDN crypto wallet & entity sanctions screening, 25-target batch AML screening, and SHA-256 pre-transfer compliance attestation via Base USDC x402 or MCP.",
      "x-guidance":
        "Use FREE /api/sample/address, /api/sample/entity, and /api/sample/attest to inspect schemas. Use PAID /api/sanctions/address ($0.005), /api/sanctions/entity ($0.005), /api/sanctions/batch ($0.008), or /api/sanctions/attest ($0.01) via Base USDC x402.",
      contact: { name: "Gewenbo", url: PAYMENT_PORTAL },
    },
    servers: [{ url: baseUrl }],
    paths: {
      "/api/health": {
        get: {
          operationId: "healthCheck",
          summary: "Service health & payment config",
          security: [],
          responses: { "200": { description: "Healthy service status" } },
        },
      },
      "/api/sample/address": {
        get: {
          operationId: "sampleAddressScreen",
          summary: "Free OFAC SDN crypto address screening sample",
          security: [],
          responses: {
            "200": {
              description: "Sample OFAC crypto address verdict",
              content: { "application/json": { example: getSampleAddressScreen() } },
            },
          },
        },
      },
      "/api/sample/entity": {
        get: {
          operationId: "sampleEntityScreen",
          summary: "Free OFAC SDN fuzzy entity screening sample",
          security: [],
          responses: {
            "200": {
              description: "Sample OFAC entity match verdict",
              content: { "application/json": { example: getSampleEntityScreen() } },
            },
          },
        },
      },
      "/api/sample/attest": {
        get: {
          operationId: "sampleAttestScreen",
          summary: "Free pre-transfer compliance attestation sample",
          security: [],
          responses: {
            "200": {
              description: "Sample compliance attestation receipt",
              content: { "application/json": { example: getSampleAttestScreen() } },
            },
          },
        },
      },
      "/api/sanctions/address": {
        get: {
          operationId: "getSanctionsAddressX402",
          summary: "Screen a crypto wallet address against US Treasury OFAC SDN ($0.005 Base USDC)",
          "x-payment-info": {
            protocols: [{ x402: { network: "eip155:8453", asset: "USDC" } }],
            price: { mode: "fixed", amount: "0.005", currency: "USD" },
          },
          parameters: [
            {
              name: "address",
              in: "query",
              required: true,
              schema: { type: "string", default: "0x252a8bd2319d8a555b872990601221b3a2053bce" },
            },
            { name: "chain", in: "query", required: false, schema: { type: "string", default: "ethereum" } },
          ],
          responses: {
            "200": {
              description: "OFAC wallet screening result with SHA-256 auditReceipt",
              content: { "application/json": { example: getSampleAddressScreen() } },
            },
            "402": { description: "Payment Required (Base USDC x402)" },
          },
        },
        post: {
          operationId: "postSanctionsAddressX402",
          summary: "Screen a crypto wallet address via POST ($0.005 Base USDC)",
          "x-payment-info": {
            protocols: [{ x402: { network: "eip155:8453", asset: "USDC" } }],
            price: { mode: "fixed", amount: "0.005", currency: "USD" },
          },
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["address"],
                  properties: {
                    address: { type: "string", default: "0x252a8bd2319d8a555b872990601221b3a2053bce" },
                    chain: { type: "string", default: "ethereum" },
                  },
                },
              },
            },
          },
          responses: {
            "200": { description: "OFAC wallet screening result" },
            "402": { description: "Payment Required (Base USDC x402)" },
          },
        },
      },
      "/api/sanctions/entity": {
        get: {
          operationId: "getSanctionsEntityX402",
          summary: "Fuzzy screen an entity/person/alias against OFAC SDN ($0.005 Base USDC)",
          "x-payment-info": {
            protocols: [{ x402: { network: "eip155:8453", asset: "USDC" } }],
            price: { mode: "fixed", amount: "0.005", currency: "USD" },
          },
          parameters: [
            { name: "name", in: "query", required: true, schema: { type: "string", default: "GARANTEX EUROPE OU" } },
            { name: "country", in: "query", required: false, schema: { type: "string", default: "" } },
            { name: "minScore", in: "query", required: false, schema: { type: "string", default: "0.72" } },
          ],
          responses: {
            "200": {
              description: "OFAC entity screening verdict",
              content: { "application/json": { example: getSampleEntityScreen() } },
            },
            "402": { description: "Payment Required (Base USDC x402)" },
          },
        },
      },
      "/api/sanctions/batch": {
        post: {
          operationId: "postSanctionsBatchX402",
          summary: "Batch screen up to 25 addresses or entities ($0.008 Base USDC)",
          "x-payment-info": {
            protocols: [{ x402: { network: "eip155:8453", asset: "USDC" } }],
            price: { mode: "fixed", amount: "0.008", currency: "USD" },
          },
          requestBody: {
            required: true,
            content: {
              "application/json": {
                schema: {
                  type: "object",
                  required: ["targets"],
                  properties: {
                    targets: {
                      type: "array",
                      items: { type: "string" },
                      default: ["0x252a8bd2319d8a555b872990601221b3a2053bce", "GARANTEX EUROPE OU"],
                    },
                  },
                },
              },
            },
          },
          responses: {
            "200": { description: "Batch OFAC screening report" },
            "402": { description: "Payment Required (Base USDC x402)" },
          },
        },
      },
      "/api/sanctions/attest": {
        get: {
          operationId: "getSanctionsAttestX402",
          summary: "Pre-transfer sender + recipient + counterparty OFAC compliance attestation ($0.01 Base USDC)",
          "x-payment-info": {
            protocols: [{ x402: { network: "eip155:8453", asset: "USDC" } }],
            price: { mode: "fixed", amount: "0.01", currency: "USD" },
          },
          parameters: [
            { name: "sender", in: "query", required: true, schema: { type: "string", default: PAY_TO_ADDRESS } },
            {
              name: "recipient",
              in: "query",
              required: true,
              schema: { type: "string", default: "0x252a8bd2319d8a555b872990601221b3a2053bce" },
            },
            { name: "entity", in: "query", required: false, schema: { type: "string", default: "" } },
            { name: "amountUsd", in: "query", required: false, schema: { type: "string", default: "500" } },
            { name: "chain", in: "query", required: false, schema: { type: "string", default: "base" } },
          ],
          responses: {
            "200": {
              description: "Pre-transfer ALLOW/HOLD/BLOCK attestation receipt",
              content: { "application/json": { example: getSampleAttestScreen() } },
            },
            "402": { description: "Payment Required (Base USDC x402)" },
          },
        },
      },
      "/mcp": {
        post: {
          operationId: "mcpJsonRpc",
          summary: "Streamable HTTP MCP server endpoint (8 read-only OFAC compliance tools)",
          security: [],
          responses: { "200": { description: "JSON-RPC 2.0 MCP response" } },
        },
      },
    },
  };
}

export function buildLlmsTxt(baseUrl = CANONICAL_URL) {
  return `# ${SERVICE_NAME}
> Zero-API-key US Treasury OFAC SDN crypto wallet & entity sanctions screening, 25-target batch AML check, and SHA-256 pre-transfer compliance attestation via Base USDC x402 and MCP.

## Free Previews
- ${baseUrl}/api/health
- ${baseUrl}/api/sample/address
- ${baseUrl}/api/sample/entity
- ${baseUrl}/api/sample/attest
- ${baseUrl}/api/kit-manifest

## Paid x402 Endpoints (Base Mainnet USDC -> ${PAY_TO_ADDRESS})
- GET/POST ${baseUrl}/api/sanctions/address ($0.005 USDC) — Screen EVM/Solana/BTC/TRX/XMR address vs OFAC SDN
- GET/POST ${baseUrl}/api/sanctions/entity ($0.005 USDC) — Fuzzy entity, alias (a.k.a.) & embargoed jurisdiction check
- POST ${baseUrl}/api/sanctions/batch ($0.008 USDC) — Screen up to 25 addresses/entities in one call
- GET/POST ${baseUrl}/api/sanctions/attest ($0.010 USDC) — Pre-transfer sender + recipient + counterparty SHA-256 attestation

## Discovery & MCP
- OpenAPI: ${baseUrl}/openapi.json
- x402 Discovery: ${baseUrl}/.well-known/x402.json
- MCP Manifest: ${baseUrl}/.well-known/mcp.json
- Streamable HTTP MCP: ${baseUrl}/mcp
- Local stdio MCP: npx -y github:gewenbo01-debug/sanctionpulse-x402 --stdio
`;
}
