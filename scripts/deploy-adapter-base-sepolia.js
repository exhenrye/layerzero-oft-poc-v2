const hre = require("hardhat");
const { ethers } = require("hardhat");

async function main() {
  console.log("\n=== Deploying MintBurnOFTAdapter on Base Sepolia ===\n");

  // Configuration
  const BASE_SEPOLIA_TOKEN = process.env.BASE_SEPOLIA_PROTOCOINEE_PROXY;
  const BASE_SEPOLIA_ENDPOINT = "0x6EDCE65403992e310A62460808c4b910D972f10f"; // LayerZero V2 endpoint
  const [deployer] = await ethers.getSigners();

  console.log("Deployer:", deployer.address);
  console.log("Token:", BASE_SEPOLIA_TOKEN);
  console.log("Endpoint:", BASE_SEPOLIA_ENDPOINT);

  // Step 1: Deploy ElevatedMinterBurner
  console.log("\n1. Deploying ElevatedMinterBurner...");
  const ElevatedMinterBurner = await ethers.getContractFactory("ElevatedMinterBurner");
  const minterBurner = await ElevatedMinterBurner.deploy(BASE_SEPOLIA_TOKEN);
  await minterBurner.waitForDeployment();
  const minterBurnerAddress = await minterBurner.getAddress();
  console.log("✅ ElevatedMinterBurner deployed:", minterBurnerAddress);

  // Step 2: Deploy ProtoCoinEEMintBurnAdapter
  console.log("\n2. Deploying ProtoCoinEEMintBurnAdapter...");
  const MintBurnAdapter = await ethers.getContractFactory("ProtoCoinEEMintBurnAdapter");
  const adapter = await MintBurnAdapter.deploy(
    BASE_SEPOLIA_TOKEN,      // token address
    minterBurnerAddress,     // minter burner address
    BASE_SEPOLIA_ENDPOINT,   // LayerZero endpoint
    deployer.address         // owner
  );
  await adapter.waitForDeployment();
  const adapterAddress = await adapter.getAddress();
  console.log("✅ ProtoCoinEEMintBurnAdapter deployed:", adapterAddress);

  // Step 3: Set adapter in ElevatedMinterBurner
  console.log("\n3. Setting adapter in ElevatedMinterBurner...");
  const tx1 = await minterBurner.setAdapter(adapterAddress);
  await tx1.wait();
  console.log("✅ Adapter set in ElevatedMinterBurner");

  // Step 4: Grant roles to ElevatedMinterBurner
  console.log("\n4. Granting MINTER_ROLE and BURNER_ROLE to ElevatedMinterBurner...");
  const token = await ethers.getContractAt("USDSM", BASE_SEPOLIA_TOKEN);

  const MINTER_ROLE = ethers.keccak256(ethers.toUtf8Bytes("MINTER_ROLE"));
  const BURNER_ROLE = ethers.keccak256(ethers.toUtf8Bytes("BURNER_ROLE"));

  const tx2 = await token.grantRole(MINTER_ROLE, minterBurnerAddress);
  await tx2.wait();
  console.log("✅ MINTER_ROLE granted");

  const tx3 = await token.grantRole(BURNER_ROLE, minterBurnerAddress);
  await tx3.wait();
  console.log("✅ BURNER_ROLE granted");

  // Step 5: Verify configuration
  console.log("\n5. Verifying configuration...");
  const hasMinterRole = await token.hasRole(MINTER_ROLE, minterBurnerAddress);
  const hasBurnerRole = await token.hasRole(BURNER_ROLE, minterBurnerAddress);
  const adapterInMB = await minterBurner.adapter();
  const tokenInAdapter = await adapter.token();
  const endpointInAdapter = await adapter.endpoint();

  console.log("ElevatedMinterBurner has MINTER_ROLE:", hasMinterRole);
  console.log("ElevatedMinterBurner has BURNER_ROLE:", hasBurnerRole);
  console.log("Adapter set in ElevatedMinterBurner:", adapterInMB === adapterAddress);
  console.log("Token in adapter:", tokenInAdapter === BASE_SEPOLIA_TOKEN);
  console.log("Endpoint in adapter:", endpointInAdapter === BASE_SEPOLIA_ENDPOINT);

  // Summary
  console.log("\n=== Deployment Summary ===");
  console.log("Network: Base Sepolia (Chain ID 84532)");
  console.log("Token:", BASE_SEPOLIA_TOKEN);
  console.log("ElevatedMinterBurner:", minterBurnerAddress);
  console.log("MintBurnOFTAdapter:", adapterAddress);
  console.log("\nNext steps:");
  console.log("1. Update layerzero.config.ts with adapter addresses");
  console.log("2. Set peers on both adapters");
  console.log("3. Test cross-chain transfer");
  console.log("\nSave these addresses:");
  console.log(`BASE_SEPOLIA_MINTER_BURNER=${minterBurnerAddress}`);
  console.log(`BASE_SEPOLIA_ADAPTER=${adapterAddress}`);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
