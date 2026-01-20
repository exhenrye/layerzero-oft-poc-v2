const { ethers, upgrades } = require("hardhat");

// LayerZero V2 Endpoint on Arbitrum Sepolia (shared across testnets)
const LZ_ENDPOINT_ARBITRUM_SEPOLIA = "0x6EDCE65403992e310A62460808c4b910D972f10f";

async function main() {
  const [deployer] = await ethers.getSigners();
  console.log("Deploying ProtoCoinEEOFT on Arbitrum Sepolia with account:", deployer.address);

  const balance = await ethers.provider.getBalance(deployer.address);
  console.log("Account balance:", ethers.formatEther(balance), "ETH");

  // Deploy fresh proxy
  const ProtoCoinEEOFT = await ethers.getContractFactory("ProtoCoinEEOFT");

  console.log("\nDeploying ProtoCoinEEOFT proxy...");
  const proxy = await upgrades.deployProxy(
    ProtoCoinEEOFT,
    ["ProtoCoinEE", "PCEE"], // name and symbol for USDSM initialize()
    { initializer: "initialize" }
  );
  await proxy.waitForDeployment();
  const proxyAddress = await proxy.getAddress();
  console.log("✅ Proxy deployed at:", proxyAddress);

  // Initialize OFT functionality
  console.log("\nInitializing OFT functionality...");
  try {
    const tx = await proxy.initializeOFT(LZ_ENDPOINT_ARBITRUM_SEPOLIA, deployer.address);
    await tx.wait();
    console.log("✅ OFT initialized via initializeOFT!");
  } catch (e) {
    console.log("initializeOFT failed, trying setupOFT...");
    const tx2 = await proxy.setupOFT(LZ_ENDPOINT_ARBITRUM_SEPOLIA, deployer.address);
    await tx2.wait();
    console.log("✅ OFT configured via setupOFT!");
  }

  // Get implementation address
  const implAddress = await upgrades.erc1967.getImplementationAddress(proxyAddress);

  console.log("\n=== Deployment Complete ===");
  console.log("Proxy address:", proxyAddress);
  console.log("Implementation:", implAddress);
  console.log("LZ Endpoint:", LZ_ENDPOINT_ARBITRUM_SEPOLIA);
  console.log("Delegate:", deployer.address);

  // Grant MINTER_ROLE to deployer for testing
  console.log("\nGranting MINTER_ROLE to deployer for testing...");
  const MINTER_ROLE = await proxy.MINTER_ROLE();
  const grantTx = await proxy.grantRole(MINTER_ROLE, deployer.address);
  await grantTx.wait();
  console.log("✅ MINTER_ROLE granted!");

  // Verify setup
  console.log("\nVerifying setup...");
  const version = await proxy.oftVersion();
  console.log("OFT Version:", version);
  const endpoint = await proxy.lzEndpoint();
  console.log("Endpoint set:", endpoint);

  console.log("\n📝 Save this address to .env:");
  console.log(`ARBITRUM_SEPOLIA_PROTOCOINEE_PROXY=${proxyAddress}`);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
