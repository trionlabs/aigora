import { ethers } from "hardhat";

async function main() {
  const HUB_V2 = "0x16ECBA51e18a4a7e61fdC417f0d47AFEeDfbed74"; // Celo Sepolia
  const SCOPE_SEED = "aigora-kyc-v1";

  // Verification config: 18+, no forbidden countries, OFAC enabled
  const config = {
    olderThan: 18,
    forbiddenCountries: [],
    ofacEnabled: true,
  };

  console.log("Deploying KYCGateway to Celo Sepolia...");
  console.log(`  Hub V2: ${HUB_V2}`);
  console.log(`  Scope seed: ${SCOPE_SEED}`);
  console.log(`  Config: age >= ${config.olderThan}, OFAC: ${config.ofacEnabled}`);

  const KYCGateway = await ethers.getContractFactory("KYCGateway");
  const gateway = await KYCGateway.deploy(HUB_V2, SCOPE_SEED, config);
  await gateway.waitForDeployment();

  const address = await gateway.getAddress();
  console.log(`\nKYCGateway deployed: ${address}`);
  console.log(`  Scope: ${await gateway.getScope()}`);
  console.log(`  Config ID: ${await gateway.verificationConfigId()}`);
  console.log(`\nVerify: https://celo-sepolia.blockscout.com/address/${address}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
