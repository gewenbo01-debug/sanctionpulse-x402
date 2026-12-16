# SanctionPulse x402 · 链上制裁合规筛查

[![Indexed on TensorBlock MCP Index](https://mcp-index.tensorblock.co/v1/servers/github-gewenbo01-debug-sanctionpulse-x402-a0f37d05/badge.svg)](https://www.tensorblock.co/mcp/servers/github-gewenbo01-debug-sanctionpulse-x402-a0f37d05)

Zero-API-key US Treasury OFAC SDN crypto wallet & entity sanctions screening, 25-target batch AML check, and SHA-256 pre-transfer compliance attestation via Base Mainnet USDC x402 and MCP.

## Links

- **Live:** [sanctionpulse.psyverse.fun](https://sanctionpulse.psyverse.fun)
- **GitHub:** [github.com/gewenbo01-debug/sanctionpulse-x402](https://github.com/gewenbo01-debug/sanctionpulse-x402)
- **Glama MCP:** [glama.ai/mcp/connectors/io.github.gewenbo01-debug/sanctionpulse-x402](https://glama.ai/mcp/connectors/io.github.gewenbo01-debug/sanctionpulse-x402)
- **Bundle Hub:** [sovereign-ai.psyverse.fun](https://sovereign-ai.psyverse.fun)

## Paid x402 Endpoints (Base USDC -> `0x240C74A953Fc04Fe8cD713c68b53e94d9b449F8C`)

- `GET/POST /api/sanctions/address` (`$0.005`) — Screen EVM, Solana, BTC, TRX, and XMR addresses against 528+ OFAC SDN digital currency addresses
- `GET/POST /api/sanctions/entity` (`$0.005`) — Fuzzy screen individuals, companies, vessels & `a.k.a.` aliases across 19,600+ OFAC SDN records
- `POST /api/sanctions/batch` (`$0.008`) — Screen up to 25 addresses or entities in one atomic call
- `GET/POST /api/sanctions/attest` (`$0.010`) — Pre-transfer sender + recipient + counterparty entity `ALLOW/HOLD/BLOCK` + SHA-256 `attestationHash`

## Quick CLI & Local MCP

```bash
npx -y github:gewenbo01-debug/sanctionpulse-x402 --sample
npx -y github:gewenbo01-debug/sanctionpulse-x402 --address 0x252a8bd2319d8a555b872990601221b3a2053bce
npx -y github:gewenbo01-debug/sanctionpulse-x402 --stdio
```

## Self-Host Compliance Gate Kit (`$19`)

Send `$19` USDC/USDT on Base, Arbitrum, Optimism, Polygon, or Ethereum to `0x240C74A953Fc04Fe8cD713c68b53e94d9b449F8C` (`gewenbo.eth`) and verify your `txHash` on `sanctionpulse.psyverse.fun/#kit` (or unlock all 52 kits for `$59` at `sovereign-ai.psyverse.fun`).

## About

Part of the [Psyverse](https://psyverse.fun) portfolio by [Gewenbo](https://psyverse.fun).
