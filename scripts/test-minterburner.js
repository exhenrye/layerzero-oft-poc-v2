const { ethers } = require("hardhat");

/**
 * Test ElevatedMinterBurner burn functionality directly
 */
async function main() {
  console.log("Testing ElevatedMinterBurner Burn Functionality\n");
  console.log("=".repeat(60));

  const [signer] = await ethers.getSigners();
  console.log("Signer:", signer.address);

  const isOnSepolia = hre.network.name === "sepolia";
  const networkName = isOnSepolia ? "Sepolia" : "Base Sepolia";
  console.log("Network:", networkName);
  console.log("=".repeat(60), "\n");

  const tokenAddress = isOnSepolia
    ? process.env.SEPOLIA_PROTOCOINEE_PROXY
    : process.env.BASE_SEPOLIA_PROTOCOINEE_PROXY;

  const minterBurnerAddress = isOnSepolia
    ? process.env.SEPOLIA_MINTERBURNER
    : process.env.BASE_SEPOLIA_MINTERBURNER;

  console.log("Token:", tokenAddress);
  console.log("MinterBurner:", minterBurnerAddress);
  console.log();

  // Get contracts
  const token = await ethers.getContractAt("ProtoCoinEEOFT", tokenAddress);
  const minterBurner = await ethers.getContractAt("ElevatedMinterBurner", minterBurnerAddress);

  // Check roles
  console.log("📋 Checking Roles...");
  const BURNER_ROLE = ethers.keccak256(ethers.toUtf8Bytes("BURNER_ROLE"));
  const hasBurnerRole = await token.hasRole(BURNER_ROLE, minterBurnerAddress);
  console.log("  MinterBurner has BURNER_ROLE:", hasBurnerRole ? "✅" : "❌");
  console.log();

  if (!hasBurnerRole) {
    console.log("❌ MinterBurner does not have BURNER_ROLE");
    console.log("   This is required for burning");
    return;
  }

  // Check adapter
  console.log("📋 Checking Adapter Link...");
  const adapter = await minterBurner.adapter();
  console.log("  Linked adapter:", adapter);
  console.log();

  // Test balances
  console.log("📊 Current State...");
  const balance = await token.balanceOf(signer.address);
  console.log("  Signer balance:", ethers.formatEther(balance), "PCEE");

  const totalSupply = await token.totalSupply();
  console.log("  Total supply:", ethers.formatEther(totalSupply), "PCEE");
  console.log();

  // Test burning
  const burnAmount = ethers.parseEther("1"); // 1 PCEE
  console.log("🔥 Testing Burn...");
  console.log("  Amount to burn:", ethers.formatEther(burnAmount), "PCEE");
  console.log();

  // First approve minterBurner to spend tokens
  console.log("Step 1: Approving MinterBurner...");
  const approveTx = await token.approve(minterBurnerAddress, burnAmount);
  await approveTx.wait();
  console.log("  ✅ Approved");
  console.log();

  // Try to burn via minterBurner
  console.log("Step 2: Calling minterBurner.burn()...");
  try {
    // ElevatedMinterBurner has burn(address from, uint256 amount)
    const burnTx = await minterBurner.burn(signer.address, burnAmount);
    console.log("  Transaction hash:", burnTx.hash);
    await burnTx.wait();
    console.log("  ✅ Burn successful!");
    console.log();

    // Check balances after
    const balanceAfter = await token.balanceOf(signer.address);
    const totalSupplyAfter = await token.totalSupply();

    console.log("📊 After Burn:");
    console.log("  Signer balance:", ethers.formatEther(balanceAfter), "PCEE");
    console.log("  Total supply:", ethers.formatEther(totalSupplyAfter), "PCEE");
    console.log("  Burned:", ethers.formatEther(balance - balanceAfter), "PCEE");

  } catch (error) {
    console.error("  ❌ Burn failed:", error.message);

    if (error.message.includes("OnlyAdapter")) {
      console.log("\n💡 Issue: burn() can only be called by the adapter");
      console.log("   The MintBurnAdapter should be calling this");
      console.log("   Direct burn is not allowed");
    }

    throw error;
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
