const { ethers } = require("hardhat");

async function main() {
  console.log("Finding mint transaction by GUID on Base Sepolia\n");

  const GUID = "0xb530592d1169f9dfcbd777a545eaa7761911540c448793f0a963ed7ee7133832";
  const LZ_ENDPOINT = "0x6EDCE65403992e310A62460808c4b910D972f10f";

  console.log("GUID from Sepolia burn:", GUID);
  console.log("LayerZero Endpoint:", LZ_ENDPOINT);
  console.log();

  // Get the endpoint contract
  const endpoint = await ethers.getContractAt(
    [
      "event PacketDelivered(bytes32 guid, uint32 srcEid)",
      "event PacketReceived(bytes32 guid, uint32 srcEid, address receiver, bytes32 payloadHash)"
    ],
    LZ_ENDPOINT
  );

  const currentBlock = await ethers.provider.getBlockNumber();
  console.log("Current block:", currentBlock);
  console.log();

  // Search in chunks of 10 blocks (free tier limit)
  console.log("Searching for PacketDelivered event (in 10-block chunks)...");

  for (let i = 0; i < 100; i++) {
    const toBlock = currentBlock - (i * 10);
    const fromBlock = toBlock - 10;

    try {
      const filter = endpoint.filters.PacketDelivered(GUID);
      const events = await endpoint.queryFilter(filter, fromBlock, toBlock);

      if (events.length > 0) {
        console.log("\n✅ Found PacketDelivered event!");
        for (const event of events) {
          console.log("═".repeat(60));
          console.log("Transaction Hash:", event.transactionHash);
          console.log("Block:", event.blockNumber);
          console.log("GUID:", event.args.guid);
          console.log("Source EID:", event.args.srcEid);
          console.log("\nBaseScan:", `https://sepolia.basescan.org/tx/${event.transactionHash}`);
          console.log("═".repeat(60));

          // Get the full transaction to see what happened
          const receipt = await event.getTransactionReceipt();
          console.log("\nTransaction Details:");
          console.log("  From:", receipt.from);
          console.log("  To:", receipt.to);
          console.log("  Status:", receipt.status === 1 ? "✅ Success" : "❌ Failed");
          console.log("  Gas Used:", receipt.gasUsed.toString());
          console.log("  Logs:", receipt.logs.length, "events emitted");
        }
        return;
      }

      // Show progress every 50 blocks
      if (i % 5 === 0) {
        console.log(`  Checked blocks ${fromBlock} to ${toBlock}...`);
      }
    } catch (e) {
      console.log("Error querying blocks", fromBlock, "to", toBlock, ":", e.message);
      break;
    }
  }

  console.log("\n⚠️  PacketDelivered event not found in recent blocks");
  console.log("   Message may still be in transit");
  console.log("   Check LayerZero Scan: https://testnet.layerzeroscan.com/tx/0x68a05ddd86408886a9640a5963a3fa3cfb0a97a78826adb9f51cbce62577e9ac");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
