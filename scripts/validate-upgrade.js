const { ethers, upgrades } = require("hardhat");

async function main() {
  console.log("Validating storage layout compatibility for ProtoCoinEEOFT upgrade...\n");

  // Get contract factories
  const USDSM = await ethers.getContractFactory("USDSM");
  const ProtoCoinEEOFT = await ethers.getContractFactory("ProtoCoinEEOFT");

  try {
    // Validate upgrade compatibility
    await upgrades.validateUpgrade(USDSM, ProtoCoinEEOFT);
    console.log("✅ Storage layout compatible - safe to upgrade!\n");

    // Print storage layout info
    console.log("Storage layout validation passed. Key points:");
    console.log("  - USDSM base storage is preserved");
    console.log("  - New OFT storage (lzEndpoint, peers, etc.) added at end");
    console.log("  - 45-slot gap reserved for future OFT upgrades");
    console.log("\nYou can proceed with the upgrade.");
  } catch (error) {
    console.error("❌ Storage layout INCOMPATIBLE!\n");
    console.error("Error:", error.message);
    console.error("\nDO NOT proceed with upgrade until this is resolved.");
    process.exit(1);
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
