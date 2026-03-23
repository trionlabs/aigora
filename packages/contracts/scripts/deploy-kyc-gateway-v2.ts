import { ethers } from "hardhat";

async function main() {
  const IS_MAINNET = process.env.CELO_MAINNET === "true";

  // Self Protocol IdentityVerificationHub V2
  const HUB_V2 = IS_MAINNET
    ? "0xe57F4773bd9c9d8b6Cd70431117d353298B9f5BF"  // Celo Mainnet
    : "0x16ECBA51e18a4a7e61fdC417f0d47AFEeDfbed74"; // Celo Sepolia

  const SCOPE_SEED = "aigora-kyc";

  // Testnet: OFAC disabled (mock passports can't do OFAC)
  // Mainnet: OFAC enabled
  const cfg = {
    olderThan: 18,
    forbiddenCountries: [] as string[],
    ofacEnabled: IS_MAINNET,
  };

  const network = IS_MAINNET ? "Celo Mainnet" : "Celo Sepolia";
  console.log(`Deploying KYCGatewayV2 to ${network}...`);
  console.log(`  Hub V2: ${HUB_V2}`);
  console.log(`  Scope seed: "${SCOPE_SEED}"`);
  console.log(`  olderThan: ${cfg.olderThan}`);
  console.log(`  ofacEnabled: ${cfg.ofacEnabled}`);

  const KYCGatewayV2 = await ethers.getContractFactory("KYCGatewayV2");
  const gateway = await KYCGatewayV2.deploy(HUB_V2, SCOPE_SEED, cfg);
  await gateway.waitForDeployment();

  const address = await gateway.getAddress();
  const scopeValue = await gateway.scope();
  const configId = await gateway.verificationConfigId();

  console.log(`\nKYCGatewayV2 deployed: ${address}`);
  console.log(`  scope: ${scopeValue}`);
  console.log(`  configId: ${configId}`);

  const explorer = IS_MAINNET
    ? "https://celoscan.io"
    : "https://celo-sepolia.blockscout.com";
  console.log(`\nVerify: ${explorer}/address/${address}`);

  // Sanity check
  const deployer = (await ethers.getSigners())[0];
  const verified = await gateway.isVerified(deployer.address);
  console.log(`Deployer verified: ${verified} (expected: false)`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
