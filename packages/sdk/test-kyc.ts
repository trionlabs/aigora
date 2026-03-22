/**
 * Test KYC integration against deployed KYCGateway on Celo Sepolia.
 *
 * Run: cd packages/sdk && npx tsx test-kyc.ts
 */

import { createPublicClient, http } from "viem";

const CELO_SEPOLIA_RPC = "https://forno.celo-sepolia.celo-testnet.org/";
const KYC_GATEWAY = "0x6B9a6220672D35fE257EF8dAfDFcF32ef44eeE3A";
const SELF_REGISTRY = "0x043DaCac8b0771DD5b444bCC88f2f8BBDBEdd379";
const VERIFIED_ADDRESS = "0xB75511a03D747e128dEEFB97832D4604350Bf18e"; // linked Agent ID 45
const SELF_API = "https://app.ai.self.xyz/api/agent";

const KYCGatewayABI = [
  { inputs: [{ name: "account", type: "address" }], name: "isVerified", outputs: [{ type: "bool" }], stateMutability: "view", type: "function" },
  { inputs: [{ name: "account", type: "address" }], name: "getAttestation", outputs: [{ type: "tuple", components: [{ name: "verified", type: "bool" }, { name: "selfAgentId", type: "uint256" }, { name: "verifiedAt", type: "uint256" }] }], stateMutability: "view", type: "function" },
  { inputs: [], name: "totalVerified", outputs: [{ type: "uint256" }], stateMutability: "view", type: "function" },
] as const;

const SelfRegistryABI = [
  { inputs: [{ name: "agentId", type: "uint256" }], name: "hasHumanProof", outputs: [{ type: "bool" }], stateMutability: "view", type: "function" },
  { inputs: [{ name: "agentId", type: "uint256" }], name: "isProofFresh", outputs: [{ type: "bool" }], stateMutability: "view", type: "function" },
  { inputs: [{ name: "tokenId", type: "uint256" }], name: "ownerOf", outputs: [{ type: "address" }], stateMutability: "view", type: "function" },
] as const;

const client = createPublicClient({
  chain: { id: 11142220, name: "Celo Sepolia", nativeCurrency: { name: "CELO", symbol: "CELO", decimals: 18 }, rpcUrls: { default: { http: [CELO_SEPOLIA_RPC] } } } as any,
  transport: http(CELO_SEPOLIA_RPC),
});

let passed = 0;
let failed = 0;

function pass(name: string, detail?: string) {
  passed++;
  console.log(`  PASS: ${name}${detail ? ` (${detail})` : ""}`);
}
function fail(name: string, detail: string) {
  failed++;
  console.log(`  FAIL: ${name} - ${detail}`);
}

async function main() {
  console.log("=== KYCGateway Integration Test (Celo Sepolia) ===\n");

  // 1. Contract reachability
  console.log("1. KYCGateway contract reachability");
  const code = await client.getCode({ address: KYC_GATEWAY as `0x${string}` });
  if (code && code !== "0x") pass("has code", `${code.length} chars`);
  else fail("has code", "no code at address");

  // 2. totalVerified >= 1 (we linked agent 45)
  console.log("2. totalVerified");
  const total = await client.readContract({ address: KYC_GATEWAY as `0x${string}`, abi: KYCGatewayABI, functionName: "totalVerified" });
  if (Number(total) >= 1) pass("totalVerified >= 1", `${total}`);
  else fail("totalVerified", `expected >= 1, got ${total}`);

  // 3. isVerified(deployer) should be true
  console.log("3. isVerified(deployer)");
  const verified = await client.readContract({ address: KYC_GATEWAY as `0x${string}`, abi: KYCGatewayABI, functionName: "isVerified", args: [VERIFIED_ADDRESS as `0x${string}`] });
  if (verified === true) pass("deployer is verified");
  else fail("deployer verified", `expected true, got ${verified}`);

  // 4. getAttestation returns correct Self Agent ID
  console.log("4. getAttestation(deployer)");
  const att = await client.readContract({ address: KYC_GATEWAY as `0x${string}`, abi: KYCGatewayABI, functionName: "getAttestation", args: [VERIFIED_ADDRESS as `0x${string}`] }) as any;
  if (att.verified && Number(att.selfAgentId) === 45) pass("attestation correct", `agentId=${att.selfAgentId}, verifiedAt=${att.verifiedAt}`);
  else fail("attestation", `verified=${att.verified}, agentId=${att.selfAgentId}`);

  // 5. isVerified(random address) should be false
  console.log("5. isVerified(random address)");
  const randomVerified = await client.readContract({ address: KYC_GATEWAY as `0x${string}`, abi: KYCGatewayABI, functionName: "isVerified", args: ["0x0000000000000000000000000000000000000001"] });
  if (randomVerified === false) pass("random address not verified");
  else fail("random address", `expected false, got ${randomVerified}`);

  // 6. Self registry: ownerOf(45) matches our deployer (ownership check)
  console.log("6. Self registry ownerOf(45) matches deployer");
  const owner = await client.readContract({ address: SELF_REGISTRY as `0x${string}`, abi: SelfRegistryABI, functionName: "ownerOf", args: [45n] });
  if ((owner as string).toLowerCase() === VERIFIED_ADDRESS.toLowerCase()) pass("ownerOf matches deployer");
  else fail("ownerOf", `expected ${VERIFIED_ADDRESS}, got ${owner}`);

  // 7. Self registry: hasHumanProof(45) is true
  console.log("7. Self registry hasHumanProof(45)");
  const hasProof = await client.readContract({ address: SELF_REGISTRY as `0x${string}`, abi: SelfRegistryABI, functionName: "hasHumanProof", args: [45n] });
  if (hasProof === true) pass("hasHumanProof is true");
  else fail("hasHumanProof", `expected true, got ${hasProof}`);

  // 8. Self REST API reachability
  console.log("8. Self REST API reachability");
  const res = await fetch(`${SELF_API}/info/11142220/45`);
  if (res.ok) {
    const data = await res.json();
    pass("API reachable", `agentId=${data.agentId}, verified=${data.isVerified}`);
  } else {
    fail("API", `status ${res.status}`);
  }

  // 9. Self REST API session creation
  console.log("9. Self REST API session creation");
  const sessionRes = await fetch(`${SELF_API}/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      mode: "linked",
      network: "testnet",
      humanAddress: "0x0000000000000000000000000000000000000001",
      disclosures: { minimumAge: 18, ofac: true },
      agentName: "test-session",
    }),
  });
  if (sessionRes.ok) {
    const session = await sessionRes.json();
    if (session.sessionToken && session.deepLink) pass("session created", "has token + deepLink");
    else fail("session", "missing sessionToken or deepLink");
  } else {
    fail("session creation", `status ${sessionRes.status}`);
  }

  console.log(`\n=== Results: ${passed} passed, ${failed} failed ===`);
  if (failed > 0) process.exit(1);
}

main().catch((e) => { console.error(e); process.exit(1); });
