const { ethers } = require("hardhat");

async function main() {
  const [deployer] = await ethers.getSigners();
  console.log("Checking Base Sepolia ProtoCoinEEOFT state...\n");

  const proxyAddress = process.env.BASE_SEPOLIA_PROTOCOINEE_PROXY;
  const ProtoCoinEEOFT = await ethers.getContractFactory("ProtoCoinEEOFT");
  const contract = ProtoCoinEEOFT.attach(proxyAddress);

  console.log("Proxy address:", proxyAddress);

  try {
    const endpoint = await contract.lzEndpoint();
    console.log("LZ Endpoint:", endpoint);
    console.log("OFT already initialized:", endpoint !== "0x0000000000000000000000000000000000000000");
  } catch (e) {
    console.log("Could not read endpoint:", e.message);
  }

  try {
    const delegate = await contract.delegate();
    console.log("Delegate:", delegate);
  } catch (e) {
    console.log("Could not read delegate:", e.message);
  }

  try {
    const version = await contract.oftVersion();
    console.log("OFT Version:", version);
  } catch (e) {
    console.log("Could not read OFT version:", e.message);
  }

  // Check basic ERC20 functions
  try {
    const name = await contract.name();
    const symbol = await contract.symbol();
    const totalSupply = await contract.totalSupply();
    console.log("\nERC20 Info:");
    console.log("  Name:", name);
    console.log("  Symbol:", symbol);
    console.log("  Total Supply:", ethers.formatUnits(totalSupply, 18));
  } catch (e) {
    console.log("Could not read ERC20 info:", e.message);
  }

  // Check if setupOFT can be called
  console.log("\nChecking if setupOFT can be called...");
  try {
    const currentEndpoint = await contract.lzEndpoint();
    if (currentEndpoint === "0x0000000000000000000000000000000000000000") {
      console.log("✓ setupOFT can be called (endpoint not set)");
    } else {
      console.log("✗ setupOFT cannot be called (endpoint already set to", currentEndpoint + ")");
    }
  } catch (e) {
    console.log("Error checking endpoint:", e.message);
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });