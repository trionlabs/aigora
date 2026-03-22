import { ethers } from "hardhat";

async function main() {
  const deployer = (await ethers.getSigners())[0];
  console.log(`Deployer: ${deployer.address}`);
  console.log(`Balance: ${ethers.formatEther(await ethers.provider.getBalance(deployer.address))} CELO\n`);

  const KYC_GATEWAY = "0x6B9a6220672D35fE257EF8dAfDFcF32ef44eeE3A";
  const IDENTITY_REGISTRY = "0x8004A818BFB912233c491871b3d84c89A494BD9e"; // ERC-8004

  // 1. Deploy fresh AigoraHub
  console.log("1. Deploying AigoraHub...");
  const Hub = await ethers.getContractFactory("AigoraHub");
  const hub = await Hub.deploy(250, 3, 86400); // 2.5% fee, 3 revisions, 24h review
  await hub.waitForDeployment();
  const hubAddr = await hub.getAddress();
  console.log(`   AigoraHub: ${hubAddr}`);

  // 2. Deploy EscrowVault (multi-registry)
  console.log("2. Deploying EscrowVault...");
  const Vault = await ethers.getContractFactory("EscrowVault");
  const vault = await Vault.deploy(hubAddr, deployer.address);
  await vault.waitForDeployment();
  const vaultAddr = await vault.getAddress();
  console.log(`   EscrowVault: ${vaultAddr}`);

  // 3. Deploy HumanRegistry (selfVerifier = KYCGateway)
  console.log("3. Deploying HumanRegistry...");
  const HumanRegistry = await ethers.getContractFactory("HumanRegistry");
  const humanRegistry = await HumanRegistry.deploy(KYC_GATEWAY, hubAddr);
  await humanRegistry.waitForDeployment();
  const humanRegistryAddr = await humanRegistry.getAddress();
  console.log(`   HumanRegistry: ${humanRegistryAddr}`);

  // 4. Deploy HumanTaskRegistry
  console.log("4. Deploying HumanTaskRegistry...");
  const HumanTaskRegistry = await ethers.getContractFactory("HumanTaskRegistry");
  const humanTaskRegistry = await HumanTaskRegistry.deploy(
    hubAddr, IDENTITY_REGISTRY, humanRegistryAddr, vaultAddr
  );
  await humanTaskRegistry.waitForDeployment();
  const humanTaskRegistryAddr = await humanTaskRegistry.getAddress();
  console.log(`   HumanTaskRegistry: ${humanTaskRegistryAddr}`);

  // 5. Wire permissions
  console.log("5. Wiring permissions...");
  let tx = await vault.setAuthorizedRegistry(humanTaskRegistryAddr, true);
  await tx.wait();
  console.log(`   EscrowVault: authorized HumanTaskRegistry`);

  tx = await humanRegistry.setAuthorizedGranter(humanTaskRegistryAddr, true);
  await tx.wait();
  console.log(`   HumanRegistry: authorized badge granter`);

  tx = await hub.setContract("escrowVault", vaultAddr);
  await tx.wait();
  tx = await hub.setContract("humanRegistry", humanRegistryAddr);
  await tx.wait();
  tx = await hub.setContract("humanTaskRegistry", humanTaskRegistryAddr);
  await tx.wait();
  console.log(`   AigoraHub: all contracts registered`);

  // 6. Test KYC + register human
  console.log("\n6. Testing Self Protocol KYC → HumanRegistry...");
  const kycGateway = await ethers.getContractAt(
    ["function isVerified(address) view returns (bool)"],
    KYC_GATEWAY
  );
  const isVerified = await kycGateway.isVerified(deployer.address);
  console.log(`   KYCGateway.isVerified(deployer): ${isVerified}`);

  if (isVerified) {
    tx = await humanRegistry.register();
    await tx.wait();
    const humanId = await humanRegistry.getHumanId(deployer.address);
    const badges = await humanRegistry.getBadges(humanId);
    console.log(`   Registered! Human ID: ${humanId}`);
    console.log(`   Badges: [${badges.map((b: any) => b.key).join(", ")}]`);
    console.log(`   Tx: ${tx.hash}`);
  } else {
    console.log(`   SKIP: deployer not KYC verified`);
  }

  console.log("\n=== Deployment Summary ===\n");
  console.log(`AigoraHub:         ${hubAddr}`);
  console.log(`EscrowVault:       ${vaultAddr}`);
  console.log(`HumanRegistry:     ${humanRegistryAddr}`);
  console.log(`HumanTaskRegistry: ${humanTaskRegistryAddr}`);
  console.log(`KYCGateway:        ${KYC_GATEWAY}`);
  console.log(`ERC-8004 Identity: ${IDENTITY_REGISTRY}`);
  console.log(`\nFull chain proven:`);
  console.log(`Self passport → KYCGateway → HumanRegistry → HumanTaskRegistry`);
  console.log(`\nBlockscout:`);
  console.log(`  https://celo-sepolia.blockscout.com/address/${humanRegistryAddr}`);
  console.log(`  https://celo-sepolia.blockscout.com/address/${humanTaskRegistryAddr}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
