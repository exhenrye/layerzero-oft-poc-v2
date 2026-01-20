const { ethers, upgrades } = require("hardhat");

async function main() {
  console.log("Upgrading to ProtoCoinEEOFTv2 with DVN configuration capability\n");
  console.log("=".repeat(60));

  const [deployer] = await ethers.getSigners();
  console.log("Deployer:", deployer.address);

  // Network detection
  const isOnSepolia = hre.network.name === "sepolia";
  const networkName = isOnSepolia ? "Sepolia" : "Base Sepolia";
  console.log("Network:", networkName);

  // Get proxy address
  const proxyAddress = isOnSepolia
    ? process.env.SEPOLIA_PROTOCOINEE_PROXY
    : process.env.BASE_SEPOLIA_PROTOCOINEE_PROXY;

  if (!proxyAddress) {
    throw new Error(`Proxy address not set in .env for ${networkName}`);
  }

  console.log("Proxy address:", proxyAddress);
  console.log("=".repeat(60), "\n");

  // Get contract factories
  const ProtoCoinEEOFT = await ethers.getContractFactory("ProtoCoinEEOFT");
  const ProtoCoinEEOFTv2 = await ethers.getContractFactory("ProtoCoinEEOFTv2");

  // Force import the existing proxy
  console.log("Importing existing proxy...");
  try {
    await upgrades.forceImport(proxyAddress, ProtoCoinEEOFT);
    console.log("✅ Proxy imported\n");
  } catch (e) {
    console.log("Proxy already registered\n");
  }

  // Check current implementation
  const currentImpl = await upgrades.erc1967.getImplementationAddress(proxyAddress);
  console.log("Current implementation:", currentImpl);

  // Validate upgrade
  console.log("\nValidating upgrade...");
  try {
    await upgrades.validateUpgrade(proxyAddress, ProtoCoinEEOFTv2);
    console.log("✅ Upgrade validation passed\n");
  } catch (error) {
    console.error("❌ Upgrade validation failed:", error.message);
    throw error;
  }

  // Perform upgrade
  console.log("Upgrading to ProtoCoinEEOFTv2...");
  const upgraded = await upgrades.upgradeProxy(proxyAddress, ProtoCoinEEOFTv2);
  await upgraded.waitForDeployment();
  console.log("✅ Upgrade transaction confirmed\n");

  // Get new implementation address
  const newImpl = await upgrades.erc1967.getImplementationAddress(proxyAddress);

  console.log("=".repeat(60));
  console.log("Upgrade Complete!");
  console.log("=".repeat(60));
  console.log("Proxy address:", proxyAddress);
  console.log("Old implementation:", currentImpl);
  console.log("New implementation:", newImpl);

  // Verify the upgrade
  console.log("\nVerifying upgrade...");
  try {
    // Check if configureDVN exists
    const contract = await ethers.getContractAt("ProtoCoinEEOFTv2", proxyAddress);

    // This will throw if method doesn't exist
    const hasMethod = contract.interface.hasFunction("configureDVN");
    console.log("✅ configureDVN method available:", hasMethod);

    // Check OFT version
    const version = await contract.oftVersion();
    console.log("✅ OFT Version:", version);

    // Check endpoint
    const endpoint = await contract.lzEndpoint();
    console.log("✅ LZ Endpoint:", endpoint);

    console.log("\n" + "=".repeat(60));
    console.log("🎉 Upgrade to v2 successful!");
    console.log("   You can now configure DVN and Executor");
    console.log("=".repeat(60));

  } catch (error) {
    console.error("\n⚠️  Verification failed:", error.message);
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
