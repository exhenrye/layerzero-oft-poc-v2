const { ethers, upgrades } = require("hardhat");

// LayerZero V2 Endpoint on Sepolia
const LZ_ENDPOINT_SEPOLIA = "0x6EDCE65403992e310A62460808c4b910D972f10f";

async function main() {
  const [deployer] = await ethers.getSigners();
  console.log("Upgrading ProtoCoinEE on Sepolia with account:", deployer.address);

  // Existing proxy address from .env
  const proxyAddress = process.env.SEPOLIA_PROTOCOINEE_PROXY;
  if (!proxyAddress) {
    throw new Error("SEPOLIA_PROTOCOINEE_PROXY not set in .env");
  }
  console.log("Existing proxy address:", proxyAddress);

  // Get contract factories
  const USDSM = await ethers.getContractFactory("USDSM");
  const ProtoCoinEEOFT = await ethers.getContractFactory("ProtoCoinEEOFT");

  // Force import the existing proxy (required if not already tracked by OZ plugin)
  console.log("\nImporting existing proxy into upgrades plugin...");
  try {
    await upgrades.forceImport(proxyAddress, USDSM);
    console.log("✅ Proxy imported successfully!");
  } catch (e) {
    // Already imported, continue
    console.log("Proxy already registered, continuing...");
  }

  // Upgrade the proxy to new implementation
  console.log("\nUpgrading proxy to ProtoCoinEEOFT implementation...");
  const upgraded = await upgrades.upgradeProxy(proxyAddress, ProtoCoinEEOFT);
  await upgraded.waitForDeployment();
  console.log("✅ Proxy upgraded successfully!");

  // Check if already initialized
  const currentEndpoint = await upgraded.lzEndpoint();
  if (currentEndpoint === "0x0000000000000000000000000000000000000000") {
    // Try initializeOFT first, fallback to setupOFT
    console.log("\nSetting up OFT functionality...");
    try {
      const tx = await upgraded.initializeOFT(LZ_ENDPOINT_SEPOLIA, deployer.address);
      await tx.wait();
      console.log("✅ OFT initialized via initializeOFT!");
    } catch (e) {
      console.log("initializeOFT failed (reinitializer consumed), trying setupOFT...");
      const tx = await upgraded.setupOFT(LZ_ENDPOINT_SEPOLIA, deployer.address);
      await tx.wait();
      console.log("✅ OFT configured via setupOFT!");
    }
  } else {
    console.log("\nOFT already initialized, skipping...");
  }

  // Get implementation address
  const implAddress = await upgrades.erc1967.getImplementationAddress(proxyAddress);
  console.log("\n=== Upgrade Complete ===");
  console.log("Proxy address:", proxyAddress);
  console.log("New implementation:", implAddress);
  console.log("LZ Endpoint:", LZ_ENDPOINT_SEPOLIA);
  console.log("Delegate:", deployer.address);

  // Verify the upgrade
  console.log("\nVerifying upgrade...");
  const version = await upgraded.oftVersion();
  console.log("OFT Version:", version);
  const endpoint = await upgraded.lzEndpoint();
  console.log("Endpoint set:", endpoint);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
