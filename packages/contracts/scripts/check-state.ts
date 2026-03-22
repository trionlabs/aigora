import { ethers } from "hardhat";

async function main() {
  const [deployer] = await ethers.getSigners();
  console.log("Checking with:", deployer.address);

  // TaskRegistry
  const taskReg = await ethers.getContractAt(
    "TaskRegistry",
    "0x0C0F9Ac4C98C94157c3cE2f95eb68C31244ebB33"
  );
  const total = await taskReg.totalTasks();
  console.log("Total tasks:", total.toString());
  const has = await taskReg.hasAgentId(deployer.address);
  console.log("Deployer hasAgentId:", has);

  // ERC-8004 Identity Registry
  const identity = await ethers.getContractAt(
    "IERC8004Identity",
    "0x8004A818BFB912233c491871b3d84c89A494BD9e"
  );

  for (let i = 0; i < 5; i++) {
    try {
      const owner = await identity.ownerOf(BigInt(i));
      console.log(`Agent ${i} owner: ${owner}`);
      try {
        const uri = await identity.getAgentURI(BigInt(i));
        console.log(`Agent ${i} URI: ${uri}`);
      } catch {
        console.log(`Agent ${i} URI: (no getAgentURI)`);
      }
    } catch {
      console.log(`Agent ${i}: not found (end of registry)`);
      break;
    }
  }

  // Reputation
  const rep = await ethers.getContractAt(
    "IERC8004Reputation",
    "0x8004B663056A597Dffe9eCcC1965A193B7388713"
  );
  try {
    const clients = await rep.getClients(0);
    console.log("Agent 0 reputation clients:", clients.length);
  } catch (e: any) {
    console.log("Agent 0 rep:", e.message?.slice(0, 80));
  }
}

main().catch(console.error);
