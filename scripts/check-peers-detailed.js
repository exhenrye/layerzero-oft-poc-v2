const { ethers } = require("hardhat");

async function main() {
  console.log("Checking peer configuration in detail...\n");
  
  const SEPOLIA_EID = 40161;
  const BASE_SEPOLIA_EID = 40245;
  
  const sepoliaProxy = process.env.SEPOLIA_PROTOCOINEE_PROXY;
  const baseSepoliaProxy = process.env.BASE_SEPOLIA_PROTOCOINEE_PROXY;
  
  const ProtoCoinEEOFT = await ethers.getContractFactory("ProtoCoinEEOFT");
  
  // Determine which contract to check based on network
  const isBaseSepolia = hre.network.name === "base_sepolia";
  const contractAddress = isBaseSepolia ? baseSepoliaProxy : sepoliaProxy;
  const targetEID = isBaseSepolia ? SEPOLIA_EID : BASE_SEPOLIA_EID;
  const targetName = isBaseSepolia ? "Sepolia" : "Base Sepolia";
  const expectedAddress = isBaseSepolia ? sepoliaProxy : baseSepoliaProxy;
  
  const contract = ProtoCoinEEOFT.attach(contractAddress);
  
  console.log("Network:", hre.network.name);
  console.log("Contract:", contractAddress);
  console.log("Checking peer for", targetName, "(EID", targetEID, ")...");
  
  try {
    // Call peers directly
    const peer = await contract.peers(targetEID);
    console.log("Peer address (raw):", peer);
    
    // Expected peer
    const expectedPeer = ethers.zeroPadValue(expectedAddress.toLowerCase(), 32);
    console.log("Expected peer:", expectedPeer);
    
    // Check if they match
    console.log("Match:", peer.toLowerCase() === expectedPeer.toLowerCase() ? "✅" : "❌");
    
    // Also check if peer is zero
    if (peer === "0x0000000000000000000000000000000000000000000000000000000000000000") {
      console.log("\n⚠️  Peer is not set! Need to call setPeer.");
      
      // Try to set peer
      console.log("\nSetting peer now...");
      try {
        const tx = await contract.setPeer(targetEID, expectedPeer);
        console.log("Transaction hash:", tx.hash);
        await tx.wait();
        console.log("✅ Peer set successfully!");
        
        // Verify
        const newPeer = await contract.peers(targetEID);
        console.log("New peer value:", newPeer);
      } catch (e) {
        console.log("❌ Failed to set peer:", e.message);
      }
    }
    
  } catch (e) {
    console.log("Error reading peer:", e.message);
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });