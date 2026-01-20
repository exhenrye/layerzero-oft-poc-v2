const { ethers } = require("hardhat");

async function main() {
  const [deployer] = await ethers.getSigners();

  console.log("\n" + "=".repeat(70));
  console.log("LayerZero OFT Diagnostic - Simple Test");
  console.log("=".repeat(70));
  console.log("Deployer:", deployer.address);
  console.log();

  // Sepolia contract
  const sepoliaProxy = process.env.SEPOLIA_PROTOCOINEE_PROXY;
  const baseProxy = process.env.BASE_SEPOLIA_PROTOCOINEE_PROXY;

  console.log("📍 Contract Addresses:");
  console.log("  Sepolia:", sepoliaProxy);
  console.log("  Base Sepolia:", baseProxy);
  console.log();

  // Check if we're on Sepolia
  if (hre.network.name !== "sepolia") {
    console.log("❌ This script must be run on Sepolia network");
    console.log("Run: npx hardhat run scripts/simple-diagnostic.js --network sepolia");
    return;
  }

  const ProtoCoinEEOFT = await ethers.getContractFactory("ProtoCoinEEOFT");
  const contract = ProtoCoinEEOFT.attach(sepoliaProxy);

  // 1. Check basic contract info
  console.log("1️⃣ Basic Contract Info:");
  try {
    const name = await contract.name();
    const symbol = await contract.symbol();
    const decimals = await contract.decimals();
    console.log(`  Name: ${name}`);
    console.log(`  Symbol: ${symbol}`);
    console.log(`  Decimals: ${decimals}`);
  } catch (e) {
    console.log("  ❌ Error reading basic info:", e.message);
  }
  console.log();

  // 2. Check LayerZero configuration
  console.log("2️⃣ LayerZero Configuration:");
  try {
    const endpoint = await contract.lzEndpoint();
    const delegate = await contract.delegate();
    const peer = await contract.peers(40245); // Base Sepolia EID

    console.log(`  Endpoint: ${endpoint}`);
    console.log(`  Delegate: ${delegate}`);
    console.log(`  Peer (Base): ${peer}`);
    console.log(`  Peer configured: ${peer !== ethers.ZeroHash ? "✅ Yes" : "❌ No"}`);
  } catch (e) {
    console.log("  ❌ Error reading LZ config:", e.message);
  }
  console.log();

  // 3. Check token balance
  console.log("3️⃣ Token Balance:");
  try {
    const balance = await contract.balanceOf(deployer.address);
    console.log(`  Your balance: ${ethers.formatEther(balance)} tokens`);

    if (balance === 0n) {
      console.log("  ⚠️  You have 0 tokens. Attempting to mint 1000...");
      try {
        const mintTx = await contract.mint(
          deployer.address,
          ethers.parseEther("1000"),
          "test-" + Date.now()
        );
        await mintTx.wait();
        console.log("  ✅ Minted 1000 tokens!");
        const newBalance = await contract.balanceOf(deployer.address);
        console.log(`  New balance: ${ethers.formatEther(newBalance)} tokens`);
      } catch (mintError) {
        console.log("  ❌ Mint failed:", mintError.message);
        console.log("  Check if deployer has MINTER_ROLE");
      }
    }
  } catch (e) {
    console.log("  ❌ Error checking balance:", e.message);
  }
  console.log();

  // 4. Check ETH balance for fees
  console.log("4️⃣ ETH Balance for Fees:");
  try {
    const ethBalance = await ethers.provider.getBalance(deployer.address);
    console.log(`  ETH balance: ${ethers.formatEther(ethBalance)} ETH`);
    console.log(`  Sufficient for fees: ${ethBalance > ethers.parseEther("0.01") ? "✅ Yes" : "⚠️  Low"}`);
  } catch (e) {
    console.log("  ❌ Error checking ETH:", e.message);
  }
  console.log();

  // 5. Try to quote a send
  console.log("5️⃣ Testing LayerZero Send Quote:");
  try {
    const sendParam = {
      dstEid: 40245, // Base Sepolia
      to: ethers.zeroPadValue(deployer.address, 32),
      amountLD: ethers.parseEther("100"),
      minAmountLD: ethers.parseEther("100"),
      extraOptions: "0x",
      composeMsg: "0x",
      oftCmd: "0x"
    };

    console.log("  Attempting quoteSend()...");
    const quote = await contract.quoteSend(sendParam, false);
    console.log(`  ✅ Quote successful!`);
    console.log(`  Native fee: ${ethers.formatEther(quote.nativeFee)} ETH`);
    console.log(`  LZ token fee: ${quote.lzTokenFee}`);
  } catch (e) {
    console.log(`  ❌ Quote failed: ${e.message}`);

    // Try to get more error details
    if (e.data) {
      console.log(`  Error data: ${e.data}`);
    }

    console.log();
    console.log("  🔍 Diagnostic:");
    console.log("  This error suggests one of:");
    console.log("  - LayerZero testnet pathway issue (infrastructure)");
    console.log("  - DVN/Executor configuration problem");
    console.log("  - Peer not properly configured");
  }
  console.log();

  console.log("=".repeat(70));
  console.log("Diagnostic Complete");
  console.log("=".repeat(70));
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
