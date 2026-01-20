const { ethers } = require("hardhat");

/**
 * Wire peers between MintBurnAdapters on Sepolia and Base Sepolia
 *
 * This connects the two adapters so they can send/receive messages via LayerZero
 */
async function main() {
  console.log("Wiring MintBurnAdapter Peers\n");
  console.log("=".repeat(60));

  const [deployer] = await ethers.getSigners();
  console.log("Deployer:", deployer.address);

  const isOnSepolia = hre.network.name === "sepolia";
  const networkName = isOnSepolia ? "Sepolia" : "Base Sepolia";
  console.log("Network:", networkName);
  console.log("=".repeat(60), "\n");

  // Addresses from .env
  const SEPOLIA_ADAPTER = process.env.SEPOLIA_MINTBURN_ADAPTER;
  const BASE_SEPOLIA_ADAPTER = process.env.BASE_SEPOLIA_MINTBURN_ADAPTER;

  // LayerZero Endpoint IDs (EIDs)
  const SEPOLIA_EID = 40161;
  const BASE_SEPOLIA_EID = 40245;

  console.log("Contract Addresses:");
  console.log("  Sepolia Adapter:", SEPOLIA_ADAPTER);
  console.log("  Base Sepolia Adapter:", BASE_SEPOLIA_ADAPTER);
  console.log();

  console.log("Endpoint IDs:");
  console.log("  Sepolia EID:", SEPOLIA_EID);
  console.log("  Base Sepolia EID:", BASE_SEPOLIA_EID);
  console.log();

  // Get the adapter contract on current network
  const currentAdapter = isOnSepolia ? SEPOLIA_ADAPTER : BASE_SEPOLIA_ADAPTER;
  const peerAdapter = isOnSepolia ? BASE_SEPOLIA_ADAPTER : SEPOLIA_ADAPTER;
  const peerEid = isOnSepolia ? BASE_SEPOLIA_EID : SEPOLIA_EID;

  const adapter = await ethers.getContractAt("ProtoCoinEEMintBurnAdapter", currentAdapter);

  // Convert peer address to bytes32 (remove 0x, pad to 64 chars, add 0x back)
  const peerAddressBytes32 = ethers.zeroPadValue(peerAdapter, 32);

  console.log(`Setting peer on ${networkName}...`);
  console.log("  Current adapter:", currentAdapter);
  console.log("  Peer EID:", peerEid);
  console.log("  Peer adapter:", peerAdapter);
  console.log("  Peer bytes32:", peerAddressBytes32);
  console.log();

  // Check if peer is already set
  try {
    const existingPeer = await adapter.peers(peerEid);
    if (existingPeer !== ethers.ZeroHash) {
      console.log("⚠️  Peer already set:", existingPeer);
      console.log("   Checking if it matches our target...");

      if (existingPeer.toLowerCase() === peerAddressBytes32.toLowerCase()) {
        console.log("✅ Peer already correctly configured!");
        return;
      } else {
        console.log("❌ Peer is set to a different address. Will update...");
      }
    }
  } catch (e) {
    console.log("Could not check existing peer (this is OK for first-time setup)");
  }

  // Set the peer
  console.log("Setting peer...");
  const setPeerTx = await adapter.setPeer(peerEid, peerAddressBytes32);
  console.log("Transaction hash:", setPeerTx.hash);

  await setPeerTx.wait();
  console.log("✅ Peer set successfully!");
  console.log();

  // Verify
  console.log("Verifying peer configuration...");
  const verifiedPeer = await adapter.peers(peerEid);
  console.log("  Stored peer:", verifiedPeer);
  console.log("  Expected peer:", peerAddressBytes32);
  console.log("  Match:", verifiedPeer.toLowerCase() === peerAddressBytes32.toLowerCase() ? "✅" : "❌");
  console.log();

  console.log("=".repeat(60));
  console.log("🎉 Peer Wiring Complete!");
  console.log("=".repeat(60));
  console.log();
  console.log("Next Steps:");
  console.log(`1. Run this script on the other network (${isOnSepolia ? "Base Sepolia" : "Sepolia"})`);
  console.log("2. Update layerzero.config.ts with MintBurn adapter addresses");
  console.log("3. Configure DVN and Executor (npx hardhat lz:oapp:config:set)");
  console.log("4. Test cross-chain mint/burn");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
