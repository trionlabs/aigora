import { ethers } from "hardhat";

async function main() {
  // Self Protocol's SelfAgentRegistry on Celo Sepolia
  const SELF_REGISTRY = "0x043DaCac8b0771DD5b444bCC88f2f8BBDBEdd379";

  console.log("Deploying KYCGateway to Celo Sepolia...");
  console.log(`  Self Agent Registry: ${SELF_REGISTRY}`);

  const KYCGateway = await ethers.getContractFactory("KYCGateway");
  const gateway = await KYCGateway.deploy(SELF_REGISTRY);
  await gateway.waitForDeployment();

  const address = await gateway.getAddress();
  console.log(`\nKYCGateway deployed: ${address}`);
  console.log(`\nVerify: https://celo-sepolia.blockscout.com/address/${address}`);

  // Test: query isVerified for deployer (should be false)
  const deployer = (await ethers.getSigners())[0];
  const verified = await gateway.isVerified(deployer.address);
  console.log(`Deployer verified: ${verified}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
