const hre = require("hardhat");
const { ethers } = require("hardhat");

async function main() {
  console.log("\n=== Wiring MintBurnOFTAdapter Peers ===\n");

  // Adapter addresses (v2 - fixed storage issue)
  const SEPOLIA_ADAPTER = "0xA89BeF83EeE661077ce54E4a860dF946577B7098";
  const BASE_SEPOLIA_ADAPTER = "0x38fc6F86b66713D068069D21932c2CC4644D8cdb";

  // LayerZero Endpoint IDs
  const SEPOLIA_EID = 40161;
  const BASE_SEPOLIA_EID = 40245;

  const [deployer] = await ethers.getSigners();
  console.log("Deployer:", deployer.address);
  console.log("Network:", hre.network.name);

  // Convert addresses to bytes32 format for LayerZero
  const sepoliaPeer = ethers.zeroPadValue(SEPOLIA_ADAPTER, 32);
  const baseSepoliaPeer = ethers.zeroPadValue(BASE_SEPOLIA_ADAPTER, 32);

  if (hre.network.name === "sepolia") {
    console.log("\n--- Setting peer on Sepolia adapter ---");
    console.log("Adapter:", SEPOLIA_ADAPTER);
    console.log("Peer EID:", BASE_SEPOLIA_EID);
    console.log("Peer Address:", BASE_SEPOLIA_ADAPTER);
    console.log("Peer (bytes32):", baseSepoliaPeer);

    const adapter = await ethers.getContractAt("ProtoCoinEEMintBurnAdapter", SEPOLIA_ADAPTER);

    // Set peer
    const tx1 = await adapter.setPeer(BASE_SEPOLIA_EID, baseSepoliaPeer);
    await tx1.wait();
    console.log("✅ Peer set on Sepolia adapter");

    // Verify
    const isPeer = await adapter.isPeer(BASE_SEPOLIA_EID, baseSepoliaPeer);
    console.log("Peer verified:", isPeer);

  } else if (hre.network.name === "base_sepolia") {
    console.log("\n--- Setting peer on Base Sepolia adapter ---");
    console.log("Adapter:", BASE_SEPOLIA_ADAPTER);
    console.log("Peer EID:", SEPOLIA_EID);
    console.log("Peer Address:", SEPOLIA_ADAPTER);
    console.log("Peer (bytes32):", sepoliaPeer);

    const adapter = await ethers.getContractAt("ProtoCoinEEMintBurnAdapter", BASE_SEPOLIA_ADAPTER);

    // Set peer
    const tx1 = await adapter.setPeer(SEPOLIA_EID, sepoliaPeer);
    await tx1.wait();
    console.log("✅ Peer set on Base Sepolia adapter");

    // Verify
    const isPeer = await adapter.isPeer(SEPOLIA_EID, sepoliaPeer);
    console.log("Peer verified:", isPeer);

  } else {
    console.error("Unknown network:", hre.network.name);
    process.exit(1);
  }

  console.log("\n=== Wiring Complete ===");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
