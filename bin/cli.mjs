#!/usr/bin/env node
import readline from "node:readline";
import { PAY_TO_ADDRESS } from "../src/config.js";
import { handleMcpRequest } from "../src/mcp.js";
import {
  attestTransfer,
  getSampleAddressScreen,
  getSampleAttestScreen,
  getSampleEntityScreen,
  screenAddress,
  screenEntity,
} from "../src/sanctionEngine.js";

const args = process.argv.slice(2);

if (args.includes("--stdio")) {
  const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
  rl.on("line", async (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    try {
      const rpc = JSON.parse(trimmed);
      const out = await handleMcpRequest(rpc);
      if (out !== null) process.stdout.write(JSON.stringify(out) + "\n");
    } catch (err) {
      process.stdout.write(
        JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32700, message: err.message } }) + "\n"
      );
    }
  });
} else if (args.includes("--sample")) {
  console.log(
    JSON.stringify(
      {
        address: getSampleAddressScreen(),
        entity: getSampleEntityScreen(),
        attest: getSampleAttestScreen(),
      },
      null,
      2
    )
  );
} else if (args.includes("--address")) {
  const idx = args.indexOf("--address");
  const address = args[idx + 1] && !args[idx + 1].startsWith("--") ? args[idx + 1] : "0x252a8bd2319d8a555b872990601221b3a2053bce";
  console.log(JSON.stringify(await screenAddress({ address }), null, 2));
} else if (args.includes("--entity")) {
  const idx = args.indexOf("--entity");
  const name = args[idx + 1] && !args[idx + 1].startsWith("--") ? args[idx + 1] : "GARANTEX EUROPE OU";
  console.log(JSON.stringify(await screenEntity({ name }), null, 2));
} else if (args.includes("--attest")) {
  const idx = args.indexOf("--attest");
  const sender = args[idx + 1] && !args[idx + 1].startsWith("--") ? args[idx + 1] : PAY_TO_ADDRESS;
  const recipient = args[idx + 2] && !args[idx + 2].startsWith("--") ? args[idx + 2] : "0x252a8bd2319d8a555b872990601221b3a2053bce";
  console.log(JSON.stringify(await attestTransfer({ sender, recipient, amountUsd: "500", chain: "base" }), null, 2));
} else {
  console.log(`SanctionPulse x402 CLI
Usage:
  sanctionpulse-x402 --sample
  sanctionpulse-x402 --address 0x252a8bd2319d8a555b872990601221b3a2053bce
  sanctionpulse-x402 --entity "GARANTEX EUROPE OU"
  sanctionpulse-x402 --attest <sender> <recipient>
  sanctionpulse-x402 --stdio`);
}
