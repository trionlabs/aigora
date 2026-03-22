import { ethers } from "hardhat";

async function main() {
  const SELF_AGENT_ID = 45;
  const GATEWAY = "0x6B9a6220672D35fE257EF8dAfDFcF32ef44eeE3A";

  const gateway = await ethers.getContractAt("KYCGateway", GATEWAY);
  const signer = (await ethers.getSigners())[0];

  console.log(`Calling linkSelfAgent(${SELF_AGENT_ID}) from ${signer.address}...`);
  const tx = await gateway.linkSelfAgent(SELF_AGENT_ID);
  console.log(`Tx: ${tx.hash}`);

  const receipt = await tx.wait();
  console.log(`Confirmed in block ${receipt!.blockNumber}`);
  console.log(`Verified: ${await gateway.isVerified(signer.address)}`);
  console.log(`Total verified: ${Number(await gateway.totalVerified())}`);
  console.log(`\nhttps://celo-sepolia.blockscout.com/tx/${tx.hash}`);
}

main().catch(console.error);
