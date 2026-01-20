const { ethers } = require("hardhat");

async function main() {
  console.log("Finding mint transaction on Base Sepolia\n");

  const TOKEN = process.env.BASE_SEPOLIA_PROTOCOINEE_PROXY;
  const ADAPTER = process.env.BASE_SEPOLIA_MINTBURN_ADAPTER;
  const MINTERBURNER = process.env.BASE_SEPOLIA_MINTERBURNER;
  const USER = "0x2B6D3bdFFFf573956c611a1Fc98c80548EE10f20";

  console.log("Searching for Transfer events...");
  console.log("Token:", TOKEN);
  console.log("User:", USER);
  console.log();

  const token = await ethers.getContractAt("ProtoCoinEEOFT", TOKEN);

  // Get recent Transfer events to the user
  const currentBlock = await ethers.provider.getBlockNumber();
  const fromBlock = currentBlock - 10; // Last 10 blocks (free tier limit)

  console.log(`Searching blocks ${fromBlock} to ${currentBlock}...`);
  console.log();

  const filter = token.filters.Transfer(null, USER);
  const events = await token.queryFilter(filter, fromBlock, currentBlock);

  if (events.length === 0) {
    console.log("No Transfer events found to user in recent blocks");
    console.log("Message may still be in transit");
    return;
  }

  console.log(`Found ${events.length} Transfer event(s):\n`);

  for (const event of events) {
    const tx = await event.getTransaction();
    const receipt = await event.getTransactionReceipt();

    console.log("═".repeat(60));
    console.log("Transaction Hash:", event.transactionHash);
    console.log("Block:", event.blockNumber);
    console.log("From:", event.args[0]);
    console.log("To:", event.args[1]);
    console.log("Amount:", ethers.formatEther(event.args[2]), "PCEE");
    console.log("Transaction From:", tx.from);
    console.log("Status:", receipt.status === 1 ? "✅ Success" : "❌ Failed");
    console.log("\nExplorer:", `https://sepolia.basescan.org/tx/${event.transactionHash}`);
    console.log("═".repeat(60));
    console.log();
  }

  // Also check for OFTReceived events on the adapter
  console.log("Checking for OFTReceived events on adapter...");
  const adapter = await ethers.getContractAt("ProtoCoinEEMintBurnAdapter", ADAPTER);

  try {
    const receiveFilter = adapter.filters.OFTReceived();
    const receiveEvents = await adapter.queryFilter(receiveFilter, fromBlock, currentBlock);

    if (receiveEvents.length > 0) {
      console.log(`Found ${receiveEvents.length} OFTReceived event(s):\n`);
      for (const event of receiveEvents) {
        console.log("Transaction:", event.transactionHash);
        console.log("Block:", event.blockNumber);
        console.log("GUID:", event.args.guid);
      }
    }
  } catch (e) {
    console.log("Could not query OFTReceived events");
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
