const { ethers } = require("hardhat");

async function main() {
  console.log("Verifying LayerZero peer configuration...\n");
  
  const SEPOLIA_EID = 40161;
  const BASE_SEPOLIA_EID = 40245;
  
  // Get contract addresses
  const sepoliaProxy = process.env.SEPOLIA_PROTOCOINEE_PROXY;
  const baseSepoliaProxy = process.env.BASE_SEPOLIA_PROTOCOINEE_PROXY;
  
  console.log("Contract Addresses:");
  console.log("  Sepolia:", sepoliaProxy);
  console.log("  Base Sepolia:", baseSepoliaProxy);
  console.log();
  
  // Get contracts
  const ProtoCoinEEOFT = await ethers.getContractFactory("ProtoCoinEEOFT");
  
  // Check Sepolia peers
  console.log("=== SEPOLIA CONFIGURATION ===");
  const sepoliaContract = ProtoCoinEEOFT.attach(sepoliaProxy);
  const sepoliaPeerForBase = await sepoliaContract.peers(BASE_SEPOLIA_EID);
  console.log(`Peer for Base Sepolia (EID ${BASE_SEPOLIA_EID}):`, sepoliaPeerForBase);
  
  const expectedBasePeer = ethers.zeroPadValue(baseSepoliaProxy.toLowerCase(), 32);
  console.log("Expected:", expectedBasePeer);
  console.log("Match:", sepoliaPeerForBase === expectedBasePeer ? "✅" : "❌");
  
  // Check Base Sepolia peers (if on base network)
  if (hre.network.name === "base_sepolia") {
    console.log("\n=== BASE SEPOLIA CONFIGURATION ===");
    const baseContract = ProtoCoinEEOFT.attach(baseSepoliaProxy);
    const basePeerForSepolia = await baseContract.peers(SEPOLIA_EID);
    console.log(`Peer for Sepolia (EID ${SEPOLIA_EID}):`, basePeerForSepolia);
    
    const expectedSepoliaPeer = ethers.zeroPadValue(sepoliaProxy.toLowerCase(), 32);
    console.log("Expected:", expectedSepoliaPeer);
    console.log("Match:", basePeerForSepolia === expectedSepoliaPeer ? "✅" : "❌");
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });