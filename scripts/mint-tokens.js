const { ethers } = require("hardhat");

async function main() {
  const [deployer] = await ethers.getSigners();

  console.log("\n" + "=".repeat(60));
  console.log("Mint Tokens Script");
  console.log("=".repeat(60));

  const isOnSepolia = hre.network.name === "sepolia";
  const networkName = isOnSepolia ? "Sepolia" : "Base Sepolia";

  const contractAddress = isOnSepolia
    ? process.env.SEPOLIA_PROTOCOINEE_PROXY
    : process.env.BASE_SEPOLIA_PROTOCOINEE_PROXY;

  console.log("Network:", networkName);
  console.log("Contract:", contractAddress);
  console.log("Deployer:", deployer.address);
  console.log();

  const contract = await ethers.getContractAt("ProtoCoinEEOFT", contractAddress);

  // Check current balance
  const currentBalance = await contract.balanceOf(deployer.address);
  console.log("Current balance:", ethers.formatEther(currentBalance), "tokens");

  // Amount to mint
  const mintAmount = ethers.parseEther("1000");
  console.log("Amount to mint:", ethers.formatEther(mintAmount), "tokens");
  console.log();

  // Check if deployer has minter role
  console.log("Checking minter role...");
  try {
    const MINTER_ROLE = await contract.MINTER_ROLE();
    const hasMinterRole = await contract.hasRole(MINTER_ROLE, deployer.address);

    if (!hasMinterRole) {
      console.log("❌ Deployer does not have MINTER_ROLE");
      console.log();
      console.log("To grant minter role, run:");
      console.log(`  await contract.grantRole(MINTER_ROLE, "${deployer.address}")`);
      console.log();
      return;
    }

    console.log("✅ Deployer has MINTER_ROLE");
    console.log();
  } catch (e) {
    console.log("⚠️  Could not check role:", e.message);
    console.log("Attempting to mint anyway...");
    console.log();
  }

  // Mint tokens
  console.log("Minting tokens...");
  try {
    const requestId = "mint-" + Date.now();
    const tx = await contract.mint(deployer.address, mintAmount, requestId);

    console.log("Transaction hash:", tx.hash);
    console.log("Waiting for confirmation...");

    const receipt = await tx.wait();
    console.log("✅ Transaction confirmed!");
    console.log("Gas used:", receipt.gasUsed.toString());
    console.log();

    // Check new balance
    const newBalance = await contract.balanceOf(deployer.address);
    console.log("New balance:", ethers.formatEther(newBalance), "tokens");
    console.log("Minted:", ethers.formatEther(newBalance - currentBalance), "tokens");
  } catch (e) {
    console.log("❌ Mint failed:", e.message);
    if (e.data) {
      console.log("Error data:", e.data);
    }
  }

  console.log();
  console.log("=".repeat(60));
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
