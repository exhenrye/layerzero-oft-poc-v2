const { ethers, upgrades } = require("hardhat");

/**
 * Deploy MintBurnOFTAdapter using LayerZero's official pattern
 *
 * Architecture:
 * USDSM Token -> ElevatedMinterBurner -> ProtoCoinEEMintBurnAdapter -> LayerZero
 */
async function main() {
  console.log("Deploying MintBurnOFTAdapter for Cross-Chain Mint/Burn\n");
  console.log("=".repeat(60));

  const [deployer] = await ethers.getSigners();
  console.log("Deployer:", deployer.address);

  const isOnSepolia = hre.network.name === "sepolia";
  const networkName = isOnSepolia ? "Sepolia" : "Base Sepolia";
  console.log("Network:", networkName);

  // Network-specific addresses
  const LZ_ENDPOINT = "0x6EDCE65403992e310A62460808c4b910D972f10f"; // Same on both testnets
  const USDSM_TOKEN = isOnSepolia
    ? process.env.SEPOLIA_PROTOCOINEE_PROXY
    : process.env.BASE_SEPOLIA_PROTOCOINEE_PROXY;

  console.log("=".repeat(60), "\n");

  // Verify USDSM token exists
  console.log("📋 Verifying USDSM Token...");
  console.log("Token address:", USDSM_TOKEN);

  const tokenContract = await ethers.getContractAt("ProtoCoinEEOFT", USDSM_TOKEN);
  const tokenName = await tokenContract.name();
  const tokenSymbol = await tokenContract.symbol();
  console.log(`Token: ${tokenName} (${tokenSymbol})`);
  console.log();

  // Step 1: Deploy ElevatedMinterBurner
  console.log("Step 1: Deploying ElevatedMinterBurner...");
  const ElevatedMinterBurner = await ethers.getContractFactory("ElevatedMinterBurner");
  const minterBurner = await ElevatedMinterBurner.deploy(USDSM_TOKEN);
  await minterBurner.waitForDeployment();
  const minterBurnerAddress = await minterBurner.getAddress();

  console.log("✅ ElevatedMinterBurner deployed:", minterBurnerAddress);
  console.log();

  // Step 2: Deploy MintBurnOFTAdapter (direct deployment, not upgradeable)
  console.log("Step 2: Deploying ProtoCoinEEMintBurnAdapter...");
  const MintBurnAdapter = await ethers.getContractFactory("ProtoCoinEEMintBurnAdapter");

  const adapter = await MintBurnAdapter.deploy(
    USDSM_TOKEN,           // _token
    minterBurnerAddress,   // _minterBurner
    LZ_ENDPOINT,           // _lzEndpoint
    deployer.address       // _owner
  );

  await adapter.waitForDeployment();
  const adapterAddress = await adapter.getAddress();

  console.log("✅ MintBurnAdapter deployed:", adapterAddress);
  console.log();

  // Step 3: Set adapter in ElevatedMinterBurner
  console.log("Step 3: Linking ElevatedMinterBurner to Adapter...");
  const setAdapterTx = await minterBurner.setAdapter(adapterAddress);
  await setAdapterTx.wait();
  console.log("✅ Adapter linked");
  console.log();

  // Step 4: Grant roles to ElevatedMinterBurner
  console.log("Step 4: Granting MINTER_ROLE and BURNER_ROLE...");

  const MINTER_ROLE = ethers.keccak256(ethers.toUtf8Bytes("MINTER_ROLE"));
  const BURNER_ROLE = ethers.keccak256(ethers.toUtf8Bytes("BURNER_ROLE"));

  const grantMinterTx = await tokenContract.grantRole(MINTER_ROLE, minterBurnerAddress);
  await grantMinterTx.wait();
  console.log("✅ MINTER_ROLE granted");

  const grantBurnerTx = await tokenContract.grantRole(BURNER_ROLE, minterBurnerAddress);
  await grantBurnerTx.wait();
  console.log("✅ BURNER_ROLE granted");
  console.log();

  // Verify roles
  console.log("Verifying roles...");
  const hasMinter = await tokenContract.hasRole(MINTER_ROLE, minterBurnerAddress);
  const hasBurner = await tokenContract.hasRole(BURNER_ROLE, minterBurnerAddress);
  console.log("  MINTER_ROLE:", hasMinter ? "✅" : "❌");
  console.log("  BURNER_ROLE:", hasBurner ? "✅" : "❌");
  console.log();

  // Summary
  console.log("=".repeat(60));
  console.log("🎉 Deployment Complete!");
  console.log("=".repeat(60));
  console.log(`Network: ${networkName}`);
  console.log(`USDSM Token: ${USDSM_TOKEN}`);
  console.log(`ElevatedMinterBurner: ${minterBurnerAddress}`);
  console.log(`MintBurnAdapter: ${adapterAddress}`);
  console.log(`LayerZero Endpoint: ${LZ_ENDPOINT}`);
  console.log();

  console.log("Next Steps:");
  console.log("1. Deploy on the other chain (run this script on both networks)");
  console.log("2. Configure peers: npm run wire-mintburn:sepolia");
  console.log("3. Configure DVN/Executor using layerzero.config.ts");
  console.log("4. Test cross-chain mint/burn");
  console.log();

  console.log("Save these addresses to .env:");
  if (isOnSepolia) {
    console.log(`SEPOLIA_MINTBURN_ADAPTER=${adapterAddress}`);
    console.log(`SEPOLIA_MINTERBURNER=${minterBurnerAddress}`);
  } else {
    console.log(`BASE_SEPOLIA_MINTBURN_ADAPTER=${adapterAddress}`);
    console.log(`BASE_SEPOLIA_MINTERBURNER=${minterBurnerAddress}`);
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
