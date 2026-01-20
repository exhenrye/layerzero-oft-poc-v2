const { ethers } = require("hardhat");

async function main() {
  console.log("Completing Base Sepolia MintBurnAdapter Deployment\n");
  console.log("=".repeat(60));

  const [deployer] = await ethers.getSigners();
  console.log("Deployer:", deployer.address);
  console.log("Network: Base Sepolia");
  console.log("=".repeat(60), "\n");

  const USDSM_TOKEN = "0x5b404eAeEdc91178a4BE0C464e81BA19E98e4A3B";
  const MINTERBURNER = "0xB3CAc8A748Be9D6e8D1D722062AC07cF7E4A0FA9";
  const ADAPTER = "0xb2886243dDb0D0f3322FA1164d0cc1690C732275";

  // Step 1: Link adapter
  console.log("Step 1: Linking ElevatedMinterBurner to Adapter...");
  const minterBurner = await ethers.getContractAt("ElevatedMinterBurner", MINTERBURNER);

  try {
    const setAdapterTx = await minterBurner.setAdapter(ADAPTER);
    await setAdapterTx.wait();
    console.log("✅ Adapter linked");
  } catch (e) {
    console.log("⚠️  Error linking adapter:", e.message);
    console.log("   This might already be set");
  }
  console.log();

  // Step 2: Grant roles
  console.log("Step 2: Granting MINTER_ROLE and BURNER_ROLE...");
  const tokenContract = await ethers.getContractAt("ProtoCoinEEOFT", USDSM_TOKEN);

  const MINTER_ROLE = ethers.keccak256(ethers.toUtf8Bytes("MINTER_ROLE"));
  const BURNER_ROLE = ethers.keccak256(ethers.toUtf8Bytes("BURNER_ROLE"));

  try {
    const grantMinterTx = await tokenContract.grantRole(MINTER_ROLE, MINTERBURNER);
    await grantMinterTx.wait();
    console.log("✅ MINTER_ROLE granted");
  } catch (e) {
    console.log("⚠️  Error granting MINTER_ROLE:", e.message);
  }

  try {
    const grantBurnerTx = await tokenContract.grantRole(BURNER_ROLE, MINTERBURNER);
    await grantBurnerTx.wait();
    console.log("✅ BURNER_ROLE granted");
  } catch (e) {
    console.log("⚠️  Error granting BURNER_ROLE:", e.message);
  }
  console.log();

  // Verify
  console.log("Verifying roles...");
  const hasMinter = await tokenContract.hasRole(MINTER_ROLE, MINTERBURNER);
  const hasBurner = await tokenContract.hasRole(BURNER_ROLE, MINTERBURNER);
  console.log("  MINTER_ROLE:", hasMinter ? "✅" : "❌");
  console.log("  BURNER_ROLE:", hasBurner ? "✅" : "❌");
  console.log();

  console.log("=".repeat(60));
  console.log("🎉 Base Sepolia Deployment Complete!");
  console.log("=".repeat(60));
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
