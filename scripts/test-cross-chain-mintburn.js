const { ethers } = require("hardhat");
const { Options } = require("@layerzerolabs/lz-v2-utilities");

/**
 * Test cross-chain mint/burn by sending tokens via MintBurnAdapter
 *
 * This will:
 * 1. Burn tokens on source chain
 * 2. Send LayerZero message
 * 3. Mint tokens on destination chain
 */
async function main() {
  console.log("Testing Cross-Chain Mint/Burn via MintBurnAdapter\n");
  console.log("=".repeat(60));

  const [sender] = await ethers.getSigners();
  console.log("Sender:", sender.address);

  const isOnSepolia = hre.network.name === "sepolia";
  const networkName = isOnSepolia ? "Sepolia" : "Base Sepolia";
  console.log("Source Network:", networkName);
  console.log("=".repeat(60), "\n");

  // Configuration
  const SEPOLIA_EID = 40161;
  const BASE_SEPOLIA_EID = 40245;

  const SEPOLIA_TOKEN = process.env.SEPOLIA_PROTOCOINEE_PROXY;
  const BASE_SEPOLIA_TOKEN = process.env.BASE_SEPOLIA_PROTOCOINEE_PROXY;

  const SEPOLIA_ADAPTER = process.env.SEPOLIA_MINTBURN_ADAPTER;
  const BASE_SEPOLIA_ADAPTER = process.env.BASE_SEPOLIA_MINTBURN_ADAPTER;

  const sourceToken = isOnSepolia ? SEPOLIA_TOKEN : BASE_SEPOLIA_TOKEN;
  const sourceAdapter = isOnSepolia ? SEPOLIA_ADAPTER : BASE_SEPOLIA_ADAPTER;
  const destEid = isOnSepolia ? BASE_SEPOLIA_EID : SEPOLIA_EID;
  const destNetwork = isOnSepolia ? "Base Sepolia" : "Sepolia";

  console.log("Configuration:");
  console.log("  Source Token:", sourceToken);
  console.log("  Source Adapter:", sourceAdapter);
  console.log("  Destination EID:", destEid);
  console.log("  Destination Network:", destNetwork);
  console.log();

  // Amount to send
  const amountToSend = ethers.parseEther("10"); // 10 PCEE
  const recipient = sender.address; // Send to ourselves on the other chain

  console.log("Transfer Details:");
  console.log("  Amount:", ethers.formatEther(amountToSend), "PCEE");
  console.log("  Recipient:", recipient);
  console.log();

  // Get contracts
  const token = await ethers.getContractAt("ProtoCoinEEOFT", sourceToken);
  const adapter = await ethers.getContractAt("ProtoCoinEEMintBurnAdapter", sourceAdapter);

  // Check balances before
  console.log("📊 Balances Before:");
  const balanceBefore = await token.balanceOf(sender.address);
  console.log(`  ${networkName}:`, ethers.formatEther(balanceBefore), "PCEE");
  console.log();

  // IMPORTANT: The ElevatedMinterBurner needs approval, not the adapter
  // This is because ElevatedMinterBurner does token.transferFrom(user, this, amount)
  const sourceMinterBurner = isOnSepolia
    ? process.env.SEPOLIA_MINTERBURNER
    : process.env.BASE_SEPOLIA_MINTERBURNER;

  // Check allowance for MinterBurner
  console.log("🔍 Checking token allowance for MinterBurner...");
  const allowance = await token.allowance(sender.address, sourceMinterBurner);
  console.log("  Current allowance:", ethers.formatEther(allowance), "PCEE");
  console.log("  MinterBurner address:", sourceMinterBurner);

  if (allowance < amountToSend) {
    console.log("  Approving MinterBurner to spend tokens...");
    const approveTx = await token.approve(sourceMinterBurner, amountToSend);
    await approveTx.wait();
    console.log("  ✅ Approval successful");
  } else {
    console.log("  ✅ Sufficient allowance");
  }
  console.log();

  // Build LayerZero message options
  // This includes gas for the destination chain execution
  const options = Options.newOptions()
    .addExecutorLzReceiveOption(200000, 0) // 200k gas for lzReceive
    .toHex();

  // Create send parameters
  const sendParam = {
    dstEid: destEid,
    to: ethers.zeroPadValue(recipient, 32), // Convert address to bytes32
    amountLD: amountToSend,
    minAmountLD: amountToSend, // No slippage for testnet
    extraOptions: options,
    composeMsg: "0x", // No composed message
    oftCmd: "0x" // No OFT command
  };

  // Quote the fee
  console.log("💰 Quoting LayerZero fee...");
  const feeQuote = await adapter.quoteSend(sendParam, false);
  const nativeFee = feeQuote.nativeFee;

  console.log("  Native fee:", ethers.formatEther(nativeFee), "ETH");
  console.log();

  // Send the cross-chain message
  console.log("=".repeat(60));
  console.log("🚀 Sending cross-chain transfer...");
  console.log("=".repeat(60));
  console.log();

  console.log("This will:");
  console.log(`  1. Burn ${ethers.formatEther(amountToSend)} PCEE on ${networkName}`);
  console.log("  2. Send LayerZero message");
  console.log(`  3. Mint ${ethers.formatEther(amountToSend)} PCEE on ${destNetwork}`);
  console.log();

  try {
    const sendTx = await adapter.send(
      sendParam,
      { nativeFee: nativeFee, lzTokenFee: 0 },
      sender.address, // refund address
      { value: nativeFee, gasLimit: 500000 }
    );

    console.log("⏳ Transaction sent:", sendTx.hash);
    console.log("   Waiting for confirmation...");

    const receipt = await sendTx.wait();
    console.log("✅ Transaction confirmed!");
    console.log("   Block:", receipt.blockNumber);
    console.log("   Gas used:", receipt.gasUsed.toString());
    console.log();

    // Check balance after
    const balanceAfter = await token.balanceOf(sender.address);
    const burned = balanceBefore - balanceAfter;

    console.log("📊 Balances After:");
    console.log(`  ${networkName}:`, ethers.formatEther(balanceAfter), "PCEE");
    console.log(`  Burned: ${ethers.formatEther(burned)} PCEE 🔥`);
    console.log();

    // Parse events
    console.log("📢 Events:");
    for (const log of receipt.logs) {
      try {
        // Try to parse with adapter interface
        const parsed = adapter.interface.parseLog(log);
        if (parsed) {
          console.log(`   ${parsed.name}`);
          if (parsed.name === "OFTSent") {
            const guid = parsed.args.guid;
            console.log(`     GUID: ${guid}`);
          }
        }
      } catch (e) {
        // Skip unparseable events
      }
    }
    console.log();

    console.log("=".repeat(60));
    console.log("🎉 Cross-Chain Transfer Initiated!");
    console.log("=".repeat(60));
    console.log();
    console.log("⏱️  Waiting for LayerZero message delivery...");
    console.log("   This typically takes 5-10 minutes on testnet");
    console.log();
    console.log("🔍 Track your message:");
    console.log(`   LayerZero Scan: https://testnet.layerzeroscan.com/tx/${sendTx.hash}`);
    console.log();
    console.log("📝 Next Steps:");
    console.log(`   1. Wait 5-10 minutes for message delivery`);
    console.log(`   2. Check balance on ${destNetwork}:`);
    console.log(`      npx hardhat run scripts/check-balance.js --network ${isOnSepolia ? "base_sepolia" : "sepolia"}`);
    console.log(`   3. Verify tokens were minted on ${destNetwork}`);

  } catch (error) {
    console.error("\n❌ Error sending cross-chain message:");
    console.error(error.message);

    if (error.message.includes("ERC20InsufficientAllowance")) {
      console.log("\n💡 Try approving the adapter first:");
      console.log(`   token.approve("${sourceAdapter}", amount)`);
    } else if (error.message.includes("ERC20InsufficientBalance")) {
      console.log("\n💡 Insufficient balance. Check your token balance.");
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
