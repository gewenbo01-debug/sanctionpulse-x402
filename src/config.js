/**
 * Core configuration for SanctionPulse x402.
 */

export const SERVICE_ID = "sanctionpulse-x402";
export const SERVICE_NAME = "SanctionPulse x402";
export const SERVICE_VERSION = "1.0.0";
export const CANONICAL_URL = "https://sanctionpulse.psyverse.fun";
export const GITHUB_REPO_URL = "https://github.com/gewenbo01-debug/sanctionpulse-x402";
export const GLAMA_CONNECTOR_URL =
  "https://glama.ai/mcp/connectors/io.github.gewenbo01-debug/sanctionpulse-x402";
export const GLAMA_BADGE_URL =
  "https://glama.ai/mcp/connectors/io.github.gewenbo01-debug/sanctionpulse-x402/badges/score.svg";
export const HUB_URL = "https://sovereign-ai.psyverse.fun";

export const PAY_TO_ADDRESS = "0x240C74A953Fc04Fe8cD713c68b53e94d9b449F8C";
export const BASE_USDC_ADDRESS = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";
export const FACILITATOR_URL = process.env.X402_FACILITATOR_URL || "https://facilitator.payai.network";
export const PAYMENT_PORTAL = "https://psyverse.fun/payment";
export const PAYPAL_URL = "https://paypal.me/gewenbo888/19";

export const LICENSE_SIGNING_SECRET =
  process.env.SANCTIONPULSE_LICENSE_SECRET || "sanctionpulse-x402-compliance-kit-secret-2026";

export const PRICING = {
  addressAtomic: "5000", // $0.005 USDC on Base (40x cheaper than $0.20 legacy OFAC APIs)
  entityAtomic: "5000", // $0.005 USDC on Base
  batchAtomic: "8000", // $0.008 USDC on Base (up to 25 targets)
  attestAtomic: "10000", // $0.010 USDC on Base
  kitUsd: 19,
  kitAtomic: 19_000_000,
};

export const OFAC_SOURCES = [
  "https://sanctionslistservice.ofac.treas.gov/api/PublicationPreview/exports/SDN.CSV",
  "https://www.treasury.gov/ofac/downloads/sdn.csv",
];

export const EMBARGOED_JURISDICTIONS = {
  CU: { name: "Cuba", regime: "US Comprehensive Embargo (CACR)", severity: "HIGH" },
  IR: { name: "Iran", regime: "US Comprehensive Embargo (ITSR)", severity: "HIGH" },
  KP: { name: "North Korea (DPRK)", regime: "US Comprehensive Embargo (NKSR)", severity: "HIGH" },
  SY: { name: "Syria", regime: "US Comprehensive Embargo (SySR)", severity: "HIGH" },
  RU: { name: "Russia (Sectoral / Crimea / DNR / LNR)", regime: "EO 14024 / Crimea Embargo", severity: "ELEVATED" },
  BY: { name: "Belarus", regime: "EO 14038 Sectoral Sanctions", severity: "ELEVATED" },
  VE: { name: "Venezuela (State Entities)", regime: "EO 13884", severity: "MEDIUM" },
};

export const EVM_PAYMENT_CHAINS = {
  base: {
    name: "Base Mainnet",
    chainId: 8453,
    nativeSymbol: "ETH",
    rpcUrl: "https://mainnet.base.org",
    rpcUrls: ["https://mainnet.base.org", "https://base-rpc.publicnode.com", "https://1rpc.io/base"],
    tokens: {
      USDC: { address: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913", decimals: 6 },
    },
    explorer: "https://basescan.org/tx/",
  },
  arbitrum: {
    name: "Arbitrum One",
    chainId: 42161,
    nativeSymbol: "ETH",
    rpcUrl: "https://arb1.arbitrum.io/rpc",
    rpcUrls: ["https://arb1.arbitrum.io/rpc", "https://arbitrum-one-rpc.publicnode.com", "https://1rpc.io/arb"],
    tokens: {
      USDC: { address: "0xaf88d065e77c8cC2239327C5EDb3A432268e5831", decimals: 6 },
      USDT: { address: "0xFd086bC7CD5C481DCC9C85ebE478A1C0b69FCbb9", decimals: 6 },
    },
    explorer: "https://arbiscan.io/tx/",
  },
  optimism: {
    name: "Optimism",
    chainId: 10,
    nativeSymbol: "ETH",
    rpcUrl: "https://mainnet.optimism.io",
    rpcUrls: ["https://mainnet.optimism.io", "https://optimism-rpc.publicnode.com", "https://1rpc.io/op"],
    tokens: {
      USDC: { address: "0x0b2C639c533813f4Aa9D7837CAf62653d097Ff85", decimals: 6 },
      USDT: { address: "0x94b008aA00579c1307B0EF2c499aD98a8ce58e58", decimals: 6 },
    },
    explorer: "https://optimistic.etherscan.io/tx/",
  },
  polygon: {
    name: "Polygon PoS",
    chainId: 137,
    nativeSymbol: "POL",
    rpcUrl: "https://polygon-bor-rpc.publicnode.com",
    rpcUrls: ["https://polygon-bor-rpc.publicnode.com", "https://1rpc.io/matic", "https://polygon-rpc.com"],
    tokens: {
      USDC: { address: "0x3c499c542cEF5E3811e1192ce70d8cC03d5c3359", decimals: 6 },
      USDT: { address: "0xc2132D05D31c914a87C6611C10748AEb04B58e8F", decimals: 6 },
    },
    explorer: "https://polygonscan.com/tx/",
  },
  ethereum: {
    name: "Ethereum Mainnet",
    chainId: 1,
    nativeSymbol: "ETH",
    rpcUrl: "https://ethereum-rpc.publicnode.com",
    rpcUrls: ["https://ethereum-rpc.publicnode.com", "https://1rpc.io/eth", "https://cloudflare-eth.com"],
    tokens: {
      USDC: { address: "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48", decimals: 6 },
      USDT: { address: "0xdAC17F958D2ee523a2206206994597C13D831ec7", decimals: 6 },
    },
    explorer: "https://etherscan.io/tx/",
  },
};

export const SANCTIONPULSE_GUIDES = [
  {
    slug: "ofac-crypto-wallet-screening",
    title: "OFAC Crypto Wallet Screening API Without Enterprise KYC Contracts",
    description:
      "How autonomous USDC agents and DeFi protocols screen Ethereum, Base, Solana, Bitcoin, and Tron addresses against the US Treasury OFAC SDN list for $0.005/call.",
    q1: "How many crypto addresses are indexed in SanctionPulse?",
    a1: "SanctionPulse indexes all 528+ official US Treasury OFAC SDN digital currency addresses (ETH, USDC, USDT, XBT, TRX, SOL, XMR, LTC) plus 19,600+ sanctioned entities and aliases.",
    q2: "How much cheaper is SanctionPulse than legacy OFAC x402 endpoints?",
    a2: "Legacy x402 OFAC endpoints charge $0.20 per call. SanctionPulse charges $0.005 per address/entity check—40x cheaper—with $0.008 for 25-target batches.",
  },
  {
    slug: "usdc-payment-sanctions-compliance",
    title: "Pre-Transfer USDC Sanctions Gate for AI Agents & Crypto Checkouts",
    description:
      "Run deterministic sender + recipient + counterparty entity OFAC clearance before signing Base, Arbitrum, or Ethereum USDC transfers.",
    q1: "What does /api/sanctions/attest return?",
    a1: "It returns ALLOW, HOLD, or BLOCK, matched SDN program codes, risk scores for sender/recipient/entity, and a SHA-256 attestationHash audit receipt.",
    q2: "Does SanctionPulse store private keys or PII?",
    a2: "No. Screening runs statelessly in-memory and logs nothing on third-party compliance SaaS servers.",
  },
  {
    slug: "ofac-sdn-digital-currency-list",
    title: "How US Treasury OFAC SDN Digital Currency Addresses Are Parsed & Matched",
    description:
      "Technical breakdown of SDN.CSV remark extraction for ETH, XBT, TRX, SOL, and USDT addresses with O(1) hash lookup and live Treasury refresh.",
    q1: "Are EVM addresses matched case-insensitively?",
    a1: "Yes. 0x EVM addresses are normalized to lowercase to prevent EIP-55 mixed-case checksum bypasses, while Base58 BTC/SOL/TRX addresses preserve exact casing.",
    q2: "What happens if treasury.gov CDN times out?",
    a2: "SanctionPulse falls back cleanly to its bundled snapshot of all 528 official SDN digital currency addresses and priority cyber/DPRK/Iran entities in under 2ms.",
  },
  {
    slug: "fuzzy-entity-sanctions-matching-api",
    title: "Fuzzy Entity & Alias Sanctions Matching (a.k.a. Screening) via x402",
    description:
      "Catch sanctioned counterparties, vessels, and individuals even when punctuation, legal suffixes (Ltd, Co, LLC), or word order change.",
    q1: "How does fuzzy entity scoring work?",
    a1: "SanctionPulse combines normalized token Jaccard overlap, bigram Dice similarity, and alias (a.k.a.) exact matching to classify ALLOW (<0.72), HOLD (0.72-0.84), or BLOCK (>=0.85).",
    q2: "Can I also flag comprehensively embargoed jurisdictions?",
    a2: "Yes. Passing a 2-letter ISO country code (CU, IR, KP, SY, RU, BY, VE) surfaces regime-level embargo risk alongside entity matching.",
  },
  {
    slug: "x402-agent-pretransfer-aml-gate",
    title: "Self-Host an OFAC Compliance Gate in Node.js or Cloudflare Workers ($19 Kit)",
    description:
      "Deploy zero-dependency OFAC SDN CSV ingestion, EVM/Solana wallet screening, and x402 pre-transfer middleware inside your own stack.",
    q1: "What is included in the $19 SanctionPulse Compliance Gate Kit?",
    a1: "Seven production ESM files: live OFAC SDN CSV parser, O(1) address screener, fuzzy alias matcher, pre-transfer Express/Vercel gate, audit receipt signer, and x402 middleware.",
    q2: "How can I test SanctionPulse locally in my terminal?",
    a2: "Run npx -y github:gewenbo01-debug/sanctionpulse-x402 --sample or --address 0x252a8bd2319d8a555b872990601221b3a2053bce in Node 20+.",
  },
];
