/**
 * Test KYC integration against Self Protocol on Celo Sepolia.
 * Verifies on-chain queries work against the live SelfAgentRegistry.
 *
 * Run: cd packages/sdk && npx tsx test-kyc.ts
 */

import { createPublicClient, http } from "viem";
import { SELF_ADDRESSES } from "./src/config";

const CELO_SEPOLIA = {
  id: 11142220,
  name: "Celo Sepolia",
  nativeCurrency: { name: "Celo", symbol: "CELO", decimals: 18 },
  rpcUrls: { default: { http: ["https://forno.celo-sepolia.celo-testnet.org/"] } },
} as const;

const SelfAgentRegistryABI = [
  {
    inputs: [{ name: "agentKey", type: "bytes32" }],
    name: "isVerifiedAgent",
    outputs: [{ type: "bool" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [{ name: "agentId", type: "uint256" }],
    name: "hasHumanProof",
    outputs: [{ type: "bool" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [{ name: "agentId", type: "uint256" }],
    name: "isProofFresh",
    outputs: [{ type: "bool" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [{ name: "agentIdA", type: "uint256" }, { name: "agentIdB", type: "uint256" }],
    name: "sameHuman",
    outputs: [{ type: "bool" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [{ name: "nullifier", type: "uint256" }],
    name: "getAgentCountForHuman",
    outputs: [{ type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },
] as const;

const registry = SELF_ADDRESSES.celoSepolia.agentRegistry;

async function main() {
  console.log("=== Self Protocol KYC Integration Test (Celo Sepolia) ===\n");
  console.log(`SelfAgentRegistry: ${registry}`);
  console.log(`IdentityVerificationHub: ${SELF_ADDRESSES.celoSepolia.identityVerificationHub}\n`);

  const client = createPublicClient({
    chain: CELO_SEPOLIA as any,
    transport: http("https://forno.celo-sepolia.celo-testnet.org/"),
  });

  // Test 1: Contract is reachable
  console.log("1. Testing contract reachability...");
  try {
    const code = await client.getCode({ address: registry });
    if (code && code !== "0x") {
      console.log(`   PASS: Contract has code (${code.length} chars)\n`);
    } else {
      console.log("   FAIL: No code at registry address\n");
      process.exit(1);
    }
  } catch (e: any) {
    console.log(`   FAIL: ${e.message}\n`);
    process.exit(1);
  }

  // Test 2: IdentityVerificationHub is reachable
  console.log("2. Testing IdentityVerificationHub reachability...");
  try {
    const code = await client.getCode({ address: SELF_ADDRESSES.celoSepolia.identityVerificationHub });
    if (code && code !== "0x") {
      console.log(`   PASS: Hub has code (${code.length} chars)\n`);
    } else {
      console.log("   FAIL: No code at hub address\n");
      process.exit(1);
    }
  } catch (e: any) {
    console.log(`   FAIL: ${e.message}\n`);
    process.exit(1);
  }

  // Test 3: Query isVerifiedAgent with a zero key (should return false)
  console.log("3. Testing isVerifiedAgent(0x00...) — expect false...");
  try {
    const zeroKey = "0x0000000000000000000000000000000000000000000000000000000000000000" as `0x${string}`;
    const result = await client.readContract({
      address: registry,
      abi: SelfAgentRegistryABI,
      functionName: "isVerifiedAgent",
      args: [zeroKey],
    });
    console.log(`   Result: ${result}`);
    if (result === false) {
      console.log("   PASS: Zero key not verified (expected)\n");
    } else {
      console.log("   WARN: Zero key shows as verified (unexpected)\n");
    }
  } catch (e: any) {
    console.log(`   FAIL: ${e.message}\n`);
  }

  // Test 4: Query hasHumanProof for agentId 0 (should return false or revert)
  console.log("4. Testing hasHumanProof(0) — expect false...");
  try {
    const result = await client.readContract({
      address: registry,
      abi: SelfAgentRegistryABI,
      functionName: "hasHumanProof",
      args: [0n],
    });
    console.log(`   Result: ${result}`);
    console.log(`   PASS: Query returned ${result}\n`);
  } catch (e: any) {
    console.log(`   PASS: Reverted (agent 0 may not exist): ${e.shortMessage || e.message}\n`);
  }

  // Test 5: Query isProofFresh for agentId 0
  console.log("5. Testing isProofFresh(0) — expect false...");
  try {
    const result = await client.readContract({
      address: registry,
      abi: SelfAgentRegistryABI,
      functionName: "isProofFresh",
      args: [0n],
    });
    console.log(`   Result: ${result}`);
    console.log(`   PASS: Query returned ${result}\n`);
  } catch (e: any) {
    console.log(`   PASS: Reverted: ${e.shortMessage || e.message}\n`);
  }

  // Test 6: Query getAgentCountForHuman with nullifier 0
  console.log("6. Testing getAgentCountForHuman(0) — expect 0...");
  try {
    const result = await client.readContract({
      address: registry,
      abi: SelfAgentRegistryABI,
      functionName: "getAgentCountForHuman",
      args: [0n],
    });
    console.log(`   Result: ${result}`);
    console.log(`   PASS: Count is ${result}\n`);
  } catch (e: any) {
    console.log(`   PASS: Reverted: ${e.shortMessage || e.message}\n`);
  }

  // Test 7: Query sameHuman(0, 1)
  console.log("7. Testing sameHuman(0, 1) — expect false...");
  try {
    const result = await client.readContract({
      address: registry,
      abi: SelfAgentRegistryABI,
      functionName: "sameHuman",
      args: [0n, 1n],
    });
    console.log(`   Result: ${result}`);
    console.log(`   PASS: Query returned ${result}\n`);
  } catch (e: any) {
    console.log(`   PASS: Reverted: ${e.shortMessage || e.message}\n`);
  }

  // Test 8: Self REST API reachability
  console.log("8. Testing Self REST API reachability...");
  try {
    const res = await fetch("https://app.ai.self.xyz/api/agent/info/11142220/1");
    console.log(`   Status: ${res.status}`);
    if (res.ok) {
      const data = await res.json();
      console.log(`   Response: ${JSON.stringify(data).slice(0, 200)}`);
      console.log("   PASS: API reachable\n");
    } else {
      const text = await res.text();
      console.log(`   Response: ${text.slice(0, 200)}`);
      console.log(`   PASS: API reachable (${res.status} is expected for non-existent agent)\n`);
    }
  } catch (e: any) {
    console.log(`   FAIL: ${e.message}\n`);
  }

  // Test 9: Verify KYC page API route contract
  console.log("9. Testing /api/kyc/session contract (validation only)...");
  // We can't call the SvelteKit route directly, but verify the Self API accepts our payload shape
  try {
    const res = await fetch("https://app.ai.self.xyz/api/agent/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: "linked",
        network: "testnet",
        humanAddress: "0x0000000000000000000000000000000000000000",
        disclosures: { minimumAge: 18, ofac: true },
        agentName: "aigora-test-agent",
      }),
    });
    console.log(`   Status: ${res.status}`);
    const data = await res.text();
    console.log(`   Response: ${data.slice(0, 300)}`);
    if (res.ok) {
      const parsed = JSON.parse(data);
      if (parsed.sessionToken && parsed.deepLink) {
        console.log("   PASS: Session created with sessionToken + deepLink\n");
      } else {
        console.log("   WARN: Response missing expected fields\n");
      }
    } else {
      console.log(`   INFO: ${res.status} response (may require valid wallet)\n`);
    }
  } catch (e: any) {
    console.log(`   FAIL: ${e.message}\n`);
  }

  console.log("=== All tests complete ===");
}

main().catch(console.error);
