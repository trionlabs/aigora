import { ethers } from "hardhat";

async function main() {
  const [deployer] = await ethers.getSigners();
  const usdc = await ethers.getContractAt("MockERC20", "0x01C5C0122039549AD1493B8220cABEdD739BC44E");
  
  const bal = await usdc.balanceOf(deployer.address);
  console.log("Deployer:", deployer.address);
  console.log("USDC balance:", ethers.formatUnits(bal, 6), "USDC");
  
  const celoBalance = await ethers.provider.getBalance(deployer.address);
  console.log("CELO balance:", ethers.formatEther(celoBalance), "CELO");
}

main().catch(console.error);
