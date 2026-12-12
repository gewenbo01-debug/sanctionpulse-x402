/**
 * Streamable HTTP & stdio MCP Server for SanctionPulse x402.
 */

import { PAY_TO_ADDRESS, PRICING, SERVICE_ID, SERVICE_NAME, SERVICE_VERSION } from "./config.js";
import {
  attestTransfer,
  getSampleAddressScreen,
  getSampleAttestScreen,
  getSampleEntityScreen,
  screenAddress,
  screenBatch,
  screenEntity,
  validateAddressParams,
  validateAttestParams,
  validateBatchParams,
  validateEntityParams,
} from "./sanctionEngine.js";
import { buildPaymentRequiredBody, extractPaymentHeader, verifyAndSettleX402 } from "./x402.js";

const TOOL_LIST = [
  {
    name: "screen_sanctions_address",
    description:
      "Screen a crypto wallet address (EVM 0x, Solana, Bitcoin, Tron, Monero) against the US Treasury OFAC SDN digital currency list (or pass sample=true).",
    annotations: {
      title: "OFAC Wallet Address Screener",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        address: { type: "string", maxLength: 128, description: "Wallet address to screen" },
        chain: {
          type: "string",
          enum: ["evm", "ethereum", "base", "arbitrum", "polygon", "optimism", "solana", "btc", "trx", "xmr"],
          maxLength: 20,
          description: "Optional chain hint",
        },
        sample: { type: "boolean" },
      },
    },
  },
  {
    name: "screen_sanctions_entity",
    description:
      "Fuzzy screen a company, individual, vessel, or alias against US Treasury OFAC SDN entities & embargoed countries (or pass sample=true).",
    annotations: {
      title: "OFAC Entity & Alias Screener",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        name: { type: "string", maxLength: 160, description: "Counterparty name or alias" },
        country: { type: "string", maxLength: 32, description: "Optional 2-letter ISO country code" },
        minScore: { type: "string", maxLength: 10, description: "Fuzzy threshold 0.45-1.0 (default 0.72)" },
        sample: { type: "boolean" },
      },
    },
  },
  {
    name: "screen_sanctions_batch",
    description:
      "Batch screen up to 25 wallet addresses or entity names against US Treasury OFAC SDN in a single call (or pass sample=true).",
    annotations: {
      title: "OFAC Batch Sanctions Screener",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        targets: {
          type: "string",
          maxLength: 2400,
          description: "Comma-separated list or JSON array of up to 25 addresses/entities",
        },
        sample: { type: "boolean" },
      },
    },
  },
  {
    name: "attest_transfer_compliance",
    description:
      "Run pre-transfer OFAC compliance screening across sender, recipient, and counterparty entity returning ALLOW/HOLD/BLOCK and SHA-256 attestationHash (or pass sample=true).",
    annotations: {
      title: "Pre-Transfer OFAC Attestation Gate",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        sender: { type: "string", maxLength: 128 },
        recipient: { type: "string", maxLength: 128 },
        entity: { type: "string", maxLength: 160 },
        amountUsd: { type: "string", maxLength: 24 },
        chain: {
          type: "string",
          enum: ["base", "arbitrum", "optimism", "polygon", "ethereum", "solana"],
          maxLength: 20,
        },
        sample: { type: "boolean" },
      },
    },
  },
  {
    name: "screen_sanctions_address_paid",
    description:
      "Paid x402 endpoint ($0.005 Base USDC): live OFAC SDN wallet address screening with SHA-256 auditReceipt.",
    annotations: {
      title: "Paid OFAC Address Screener (x402)",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["address"],
      properties: {
        address: { type: "string", maxLength: 128 },
        chain: {
          type: "string",
          enum: ["evm", "ethereum", "base", "arbitrum", "polygon", "optimism", "solana", "btc", "trx", "xmr"],
          maxLength: 20,
        },
      },
    },
  },
  {
    name: "screen_sanctions_entity_paid",
    description:
      "Paid x402 endpoint ($0.005 Base USDC): live OFAC SDN entity & alias fuzzy screening with SHA-256 auditReceipt.",
    annotations: {
      title: "Paid OFAC Entity Screener (x402)",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["name"],
      properties: {
        name: { type: "string", maxLength: 160 },
        country: { type: "string", maxLength: 32 },
        minScore: { type: "string", maxLength: 10 },
      },
    },
  },
  {
    name: "screen_sanctions_batch_paid",
    description:
      "Paid x402 endpoint ($0.008 Base USDC): batch screen up to 25 addresses/entities with SHA-256 auditReceipt.",
    annotations: {
      title: "Paid OFAC Batch Screener (x402)",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["targets"],
      properties: {
        targets: { type: "string", maxLength: 2400 },
      },
    },
  },
  {
    name: "attest_transfer_compliance_paid",
    description:
      "Paid x402 endpoint ($0.01 Base USDC): pre-transfer OFAC compliance gate & SHA-256 attestationHash.",
    annotations: {
      title: "Paid Pre-Transfer Attestation (x402)",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["sender", "recipient"],
      properties: {
        sender: { type: "string", maxLength: 128 },
        recipient: { type: "string", maxLength: 128 },
        entity: { type: "string", maxLength: 160 },
        amountUsd: { type: "string", maxLength: 24 },
        chain: {
          type: "string",
          enum: ["base", "arbitrum", "optimism", "polygon", "ethereum", "solana"],
          maxLength: 20,
        },
      },
    },
  },
];

function jsonRpcResult(id, result) {
  return { jsonrpc: "2.0", id, result };
}

function jsonRpcError(id, code, message) {
  return { jsonrpc: "2.0", id, error: { code, message } };
}

export async function handleMcpRequest(rpc, { baseUrl = "https://sanctionpulse.psyverse.fun", headers = {}, fetchFn = fetch } = {}) {
  if (!rpc || rpc.jsonrpc !== "2.0" || !rpc.method) {
    return jsonRpcError(rpc?.id ?? null, -32600, "Invalid JSON-RPC 2.0 request");
  }
  const { id, method, params = {} } = rpc;
  if (id === undefined && method.startsWith("notifications/")) return null;

  if (method === "initialize") {
    return jsonRpcResult(id, {
      protocolVersion: "2024-11-05",
      capabilities: { tools: {} },
      serverInfo: { name: SERVICE_ID, title: SERVICE_NAME, version: SERVICE_VERSION },
    });
  }
  if (method === "ping") return jsonRpcResult(id, {});
  if (method === "tools/list") return jsonRpcResult(id, { tools: TOOL_LIST });

  if (method === "tools/call") {
    const toolName = params?.name;
    const args = params?.arguments || {};

    try {
      if (toolName === "screen_sanctions_address") {
        if (args.sample) {
          return jsonRpcResult(id, { content: [{ type: "text", text: JSON.stringify(getSampleAddressScreen(), null, 2) }] });
        }
        const address = args.address || "0x252a8bd2319d8a555b872990601221b3a2053bce";
        const err = validateAddressParams({ address, chain: args.chain });
        if (err) return jsonRpcResult(id, { isError: true, content: [{ type: "text", text: err }] });
        const out = await screenAddress({ address, chain: args.chain || "" }, fetchFn);
        return jsonRpcResult(id, { content: [{ type: "text", text: JSON.stringify(out, null, 2) }] });
      }

      if (toolName === "screen_sanctions_entity") {
        if (args.sample) {
          return jsonRpcResult(id, { content: [{ type: "text", text: JSON.stringify(getSampleEntityScreen(), null, 2) }] });
        }
        const name = args.name || "GARANTEX EUROPE OU";
        const err = validateEntityParams({ name, country: args.country || "", minScore: args.minScore || "0.72" });
        if (err) return jsonRpcResult(id, { isError: true, content: [{ type: "text", text: err }] });
        const out = await screenEntity({ name, country: args.country || "", minScore: Number(args.minScore || 0.72) }, fetchFn);
        return jsonRpcResult(id, { content: [{ type: "text", text: JSON.stringify(out, null, 2) }] });
      }

      if (toolName === "screen_sanctions_batch") {
        const targets = args.sample
          ? "0x252a8bd2319d8a555b872990601221b3a2053bce,GARANTEX EUROPE OU,0x240C74A953Fc04Fe8cD713c68b53e94d9b449F8C"
          : args.targets || "0x252a8bd2319d8a555b872990601221b3a2053bce,GARANTEX EUROPE OU";
        const err = validateBatchParams({ targets });
        if (err) return jsonRpcResult(id, { isError: true, content: [{ type: "text", text: err }] });
        const out = await screenBatch({ targets }, fetchFn);
        return jsonRpcResult(id, { content: [{ type: "text", text: JSON.stringify(out, null, 2) }] });
      }

      if (toolName === "attest_transfer_compliance") {
        if (args.sample) {
          return jsonRpcResult(id, { content: [{ type: "text", text: JSON.stringify(getSampleAttestScreen(), null, 2) }] });
        }
        const paramsNorm = {
          sender: args.sender || PAY_TO_ADDRESS,
          recipient: args.recipient || "0x252a8bd2319d8a555b872990601221b3a2053bce",
          entity: args.entity || "",
          amountUsd: args.amountUsd || "500",
          chain: args.chain || "base",
        };
        const err = validateAttestParams(paramsNorm);
        if (err) return jsonRpcResult(id, { isError: true, content: [{ type: "text", text: err }] });
        const out = await attestTransfer(paramsNorm, fetchFn);
        return jsonRpcResult(id, { content: [{ type: "text", text: JSON.stringify(out, null, 2) }] });
      }

      if (toolName?.endsWith("_paid")) {
        const paymentPayload = extractPaymentHeader(headers);
        const routeCfg =
          toolName === "screen_sanctions_address_paid"
            ? { path: "/api/sanctions/address", atomic: PRICING.addressAtomic, desc: "OFAC wallet screening ($0.005 Base USDC)" }
            : toolName === "screen_sanctions_entity_paid"
            ? { path: "/api/sanctions/entity", atomic: PRICING.entityAtomic, desc: "OFAC entity screening ($0.005 Base USDC)" }
            : toolName === "screen_sanctions_batch_paid"
            ? { path: "/api/sanctions/batch", atomic: PRICING.batchAtomic, desc: "OFAC batch screening ($0.008 Base USDC)" }
            : { path: "/api/sanctions/attest", atomic: PRICING.attestAtomic, desc: "Pre-transfer compliance attestation ($0.01 Base USDC)" };

        if (!paymentPayload) {
          const reqBody = buildPaymentRequiredBody({
            amountAtomic: routeCfg.atomic,
            resourceUrl: `${baseUrl}${routeCfg.path}`,
            description: routeCfg.desc,
          });
          return jsonRpcResult(id, {
            isError: true,
            content: [{ type: "text", text: JSON.stringify({ code: 402, paymentRequired: reqBody }, null, 2) }],
          });
        }

        const settled = await verifyAndSettleX402({
          paymentPayload,
          amountAtomic: routeCfg.atomic,
          resourceUrl: `${baseUrl}${routeCfg.path}`,
          description: routeCfg.desc,
          fetchFn,
        });
        if (!settled.ok) {
          return jsonRpcResult(id, { isError: true, content: [{ type: "text", text: settled.reason }] });
        }

        let out;
        if (toolName === "screen_sanctions_address_paid") {
          out = await screenAddress({ address: args.address, chain: args.chain || "" }, fetchFn);
        } else if (toolName === "screen_sanctions_entity_paid") {
          out = await screenEntity({ name: args.name, country: args.country || "", minScore: Number(args.minScore || 0.72) }, fetchFn);
        } else if (toolName === "screen_sanctions_batch_paid") {
          out = await screenBatch({ targets: args.targets }, fetchFn);
        } else {
          out = await attestTransfer(args, fetchFn);
        }
        return jsonRpcResult(id, {
          content: [{ type: "text", text: JSON.stringify({ ...out, x402_settlement: settled.settlement }, null, 2) }],
        });
      }

      return jsonRpcError(id, -32601, `Unknown tool: ${toolName}`);
    } catch (err) {
      return jsonRpcResult(id, { isError: true, content: [{ type: "text", text: `Execution failed: ${err.message}` }] });
    }
  }

  return jsonRpcError(id, -32601, `Method not found: ${method}`);
}
