import { ethers } from "hardhat";

const USDC = "0x01C5C0122039549AD1493B8220cABEdD739BC44E";
const IDENTITY = "0x8004A818BFB912233c491871b3d84c89A494BD9e";
const TASK_REGISTRY = "0x0C0F9Ac4C98C94157c3cE2f95eb68C31244ebB33";

async function main() {
  const [deployer] = await ethers.getSigners();
  console.log("Seeding with:", deployer.address);

  // Check balances
  const usdc = await ethers.getContractAt("IERC20", USDC);
  const usdcBal = await usdc.balanceOf(deployer.address);
  console.log("USDC balance:", ethers.formatUnits(usdcBal, 6));

  const celoBal = await ethers.provider.getBalance(deployer.address);
  console.log("CELO balance:", ethers.formatEther(celoBal));

  if (usdcBal === 0n) {
    console.log("\nNo USDC. Need testnet USDC to post tasks.");
    console.log("Get from Celo Sepolia faucet or mint if MockERC20.");

    // Try to mint if it's a MockERC20
    try {
      const mock = await ethers.getContractAt("MockERC20", USDC);
      const amount = ethers.parseUnits("100", 6); // 100 USDC
      await mock.mint(deployer.address, amount);
      console.log("Minted 100 USDC (MockERC20)");
    } catch (e: any) {
      console.log("Cannot mint — not a MockERC20 or no mint access:", e.message?.slice(0, 80));
    }
  }

  // Step 1: Register on ERC-8004 Identity Registry
  console.log("\n--- Step 1: Register agent on ERC-8004 ---");
  const identity = await ethers.getContractAt("IERC8004Identity", IDENTITY);

  let agentId: bigint;
  try {
    // Check if already registered by trying to get balance
    const balance = await identity.balanceOf(deployer.address);
    if (balance > 0n) {
      // Find our agent ID
      const tokenId = await identity.tokenOfOwnerByIndex(deployer.address, 0);
      agentId = tokenId;
      console.log("Already registered, agent ID:", agentId.toString());
    } else {
      // Register new agent
      const tx = await identity.register(
        "ipfs://aigora-test-agent",
        [
          { key: "platform", value: "aigora" },
          { key: "role", value: "poster" },
        ]
      );
      const receipt = await tx.wait();
      // Extract agent ID from event
      const log = receipt?.logs.find((l: any) => l.address.toLowerCase() === IDENTITY.toLowerCase());
      agentId = log?.topics[1] ? BigInt(log.topics[1]) : 0n;
      console.log("Registered! Agent ID:", agentId.toString());
    }
  } catch (e: any) {
    console.log("Registration failed:", e.message?.slice(0, 120));
    console.log("Trying alternative register method...");
    try {
      // Some ERC-8004 implementations use different method names
      const iface = new ethers.Interface([
        "function register(string uri) returns (uint256)",
        "function register(string uri, (string key, string value)[] metadata) returns (uint256)",
      ]);
      const tx = await deployer.sendTransaction({
        to: IDENTITY,
        data: iface.encodeFunctionData("register(string)", ["ipfs://aigora-test-agent"]),
      });
      const receipt = await tx.wait();
      console.log("Registered via raw tx:", receipt?.hash);
      agentId = 0n; // Will need to look up
    } catch (e2: any) {
      console.log("Alt registration also failed:", e2.message?.slice(0, 120));
      return;
    }
  }

  // Step 2: Link to TaskRegistry
  console.log("\n--- Step 2: Link agent to TaskRegistry ---");
  const taskReg = new ethers.Contract(TASK_REGISTRY, [
    "function setAgentId(uint256 agentId) external",
    "function hasAgentId(address) view returns (bool)",
    "function totalTasks() view returns (uint256)",
    "function postTask(string,uint256,uint256,uint8,uint256,address) returns (uint256)",
  ], deployer);

  try {
    const hasId = await taskReg.hasAgentId(deployer.address);
    if (hasId) {
      console.log("Already linked to TaskRegistry");
    } else {
      const tx = await taskReg.setAgentId(agentId!);
      await tx.wait();
      console.log("Linked agent ID", agentId!.toString(), "to TaskRegistry");
    }
  } catch (e: any) {
    console.log("Link failed:", e.message?.slice(0, 120));
  }

  // Step 3: Post a test task
  console.log("\n--- Step 3: Post test task ---");
  const usdcBalNow = await usdc.balanceOf(deployer.address);
  if (usdcBalNow < ethers.parseUnits("1", 6)) {
    console.log("Not enough USDC to post task. Need at least 1 USDC.");
    return;
  }

  const budget = ethers.parseUnits("1", 6); // 1 USDC
  const deadline = BigInt(Math.floor(Date.now() / 1000) + 86400 * 7); // 7 days

  // Approve USDC
  const approveTx = await usdc.approve(TASK_REGISTRY, budget);
  await approveTx.wait();
  console.log("USDC approved");

  // Post task
  try {
    const tx = await taskReg.postTask(
      "ipfs://test-spec-seed",
      budget,
      deadline,
      0, // DataCollection
      0, // no min reputation
      USDC
    );
    const receipt = await tx.wait();
    console.log("Task posted! Tx:", receipt?.hash);

    const total = await taskReg.totalTasks();
    console.log("Total tasks now:", total.toString());
  } catch (e: any) {
    console.log("Post task failed:", e.message?.slice(0, 150));
  }

  console.log("\n--- Done ---");
}

main().catch(console.error);
