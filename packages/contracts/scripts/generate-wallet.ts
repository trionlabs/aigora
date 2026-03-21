import { Wallet } from "ethers";
import * as fs from "fs";
import * as path from "path";

function main() {
  const wallet = Wallet.createRandom();

  console.log("=== New Deployer Wallet ===");
  console.log(`Address:     ${wallet.address}`);
  console.log(`Private Key: ${wallet.privateKey}`);
  console.log("");
  console.log("Fund this address with Celo Sepolia tokens:");
  console.log("  https://faucet.celo.org/celo-sepolia");
  console.log("");

  // Write .env file
  const envPath = path.join(__dirname, "..", ".env");
  const envContent = `DEPLOYER_PRIVATE_KEY=${wallet.privateKey}\n`;

  fs.writeFileSync(envPath, envContent);
  console.log(`.env written to ${envPath}`);
}

main();
