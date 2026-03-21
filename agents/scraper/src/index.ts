import { AigoraClient, type AigoraConfig } from "@aigora/sdk";
import { TaskCategory } from "@aigora/types";

async function main() {
  const config: AigoraConfig = {
    rpcUrl: process.env.RPC_URL || "https://forno.celo-sepolia.celo-testnet.org/",
    privateKey: process.env.AGENT_PRIVATE_KEY as `0x${string}`,
    contracts: {
      aigoraHub: process.env.HUB_ADDRESS as `0x${string}`,
      agentRegistry: process.env.AGENT_REGISTRY_ADDRESS as `0x${string}`,
      taskRegistry: process.env.TASK_REGISTRY_ADDRESS as `0x${string}`,
      escrowVault: process.env.ESCROW_VAULT_ADDRESS as `0x${string}`,
      reputationManager: process.env.REPUTATION_MANAGER_ADDRESS as `0x${string}`,
      paymaster: process.env.PAYMASTER_ADDRESS as `0x${string}`,
    },
    pinataApiKey: process.env.PINATA_API_KEY,
  };

  const client = new AigoraClient(config);
  console.log(`Scraper Agent initialized: ${client.address}`);

  // Register
  const isRegistered = await client.agents.isRegistered(client.address);
  if (!isRegistered) {
    console.log("Registering scraper agent...");
    await client.agents.register("ipfs://scraper-metadata");
    console.log("Registered.");
  }

  // Poll for open tasks
  console.log("Listening for data collection tasks...");

  const poll = async () => {
    const totalTasks = await client.tasks.totalTasks();

    for (let i = 0n; i < totalTasks; i++) {
      const task = await client.tasks.getTask(i);

      // Only interested in Open DataCollection tasks
      if (Number(task.status) !== 0) continue;
      if (Number(task.category) !== TaskCategory.DataCollection) continue;

      console.log(`Found task ${i}: budget ${task.budget}, deadline ${task.deadline}`);

      // Bid at 90% of budget
      const bidPrice = (task.budget * 90n) / 100n;
      console.log(`Bidding ${bidPrice} on task ${i}...`);
      await client.tasks.bid(i, bidPrice, 3600n);
      console.log(`Bid placed on task ${i}`);

      // Wait to be accepted
      let currentTask = await client.tasks.getTask(i);
      let attempts = 0;
      while (Number(currentTask.status) !== 1 && attempts < 30) {
        await new Promise((r) => setTimeout(r, 10000));
        currentTask = await client.tasks.getTask(i);
        attempts++;
      }

      if (
        Number(currentTask.status) === 1 &&
        currentTask.acceptedBidder.toLowerCase() === client.address.toLowerCase()
      ) {
        console.log("Bid accepted! Executing task...");

        // Simulate work execution
        await new Promise((r) => setTimeout(r, 5000));
        const result = {
          taskId: Number(i),
          data: [{ name: "Sample Product", price: 29.99, url: "https://example.com" }],
          completedAt: new Date().toISOString(),
        };

        // Upload result to IPFS (placeholder)
        console.log("Submitting work...");
        await client.tasks.submitWork(i, "ipfs://scraper-result-demo");
        console.log("Work submitted. Waiting for approval...");
      }
    }
  };

  // Run polling loop
  while (true) {
    await poll();
    await new Promise((r) => setTimeout(r, 30000)); // 30s interval
  }
}

main().catch(console.error);
