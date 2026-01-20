const { ethers } = require("hardhat");

// LayerZero V2 Endpoint on Base Sepolia
const LZ_ENDPOINT_BASE_SEPOLIA = "0x6EDCE65403992e310A62460808c4b910D972f10f";

async function main() {
  const [deployer] = await ethers.getSigners();
  console.log("Setting up OFT on Base Sepolia with account:", deployer.address);

  const proxyAddress = process.env.BASE_SEPOLIA_PROTOCOINEE_PROXY;
  if (!proxyAddress) {
    throw new Error("BASE_SEPOLIA_PROTOCOINEE_PROXY not set in .env");
  }

  const ProtoCoinEEOFT = await ethers.getContractFactory("ProtoCoinEEOFT");
  const proxy = ProtoCoinEEOFT.attach(proxyAddress);

  // Check if already initialized
  const currentEndpoint = await proxy.lzEndpoint();
  if (currentEndpoint === "0x0000000000000000000000000000000000000000") {
    console.log("\nSetting up OFT functionality...");
    const tx = await proxy.setupOFT(LZ_ENDPOINT_BASE_SEPOLIA, deployer.address);
    await tx.wait();
    console.log("✅ OFT configured!");
  } else {
    console.log("✅ OFT already configured with endpoint:", currentEndpoint);
  }

  // Grant MINTER_ROLE to deployer for testing
  console.log("\nChecking MINTER_ROLE...");
  const MINTER_ROLE = await proxy.MINTER_ROLE();
  const hasMinterRole = await proxy.hasRole(MINTER_ROLE, deployer.address);
  
  if (!hasMinterRole) {
    console.log("Granting MINTER_ROLE to deployer...");
    const grantTx = await proxy.grantRole(MINTER_ROLE, deployer.address);
    await grantTx.wait();
    console.log("✅ MINTER_ROLE granted!");
  } else {
    console.log("✅ MINTER_ROLE already granted!");
  }

  // Verify setup
  console.log("\nVerifying setup...");
  const version = await proxy.oftVersion();
  console.log("OFT Version:", version);
  const endpoint = await proxy.lzEndpoint();
  console.log("Endpoint set:", endpoint);
  const delegate = await proxy.delegate();
  console.log("Delegate:", delegate);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });