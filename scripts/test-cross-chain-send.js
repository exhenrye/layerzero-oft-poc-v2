const { ethers } = require("hardhat");

async function main() {
  console.log("Testing Cross-Chain Send (Lock/Unlock Pattern)\n");
  console.log("=".repeat(60));

  const [sender] = await ethers.getSigners();
  console.log("Sender:", sender.address);

  const isOnSepolia = hre.network.name === "sepolia";
  const networkName = isOnSepolia ? "Sepolia" : "Base Sepolia";
  console.log("Source Network:", networkName);

  const SEPOLIA_EID = 40161;
  const BASE_SEPOLIA_EID = 40245;

  const localOFT = isOnSepolia
    ? process.env.SEPOLIA_PROTOCOINEE_PROXY
    : process.env.BASE_SEPOLIA_PROTOCOINEE_PROXY;

  const remoteEID = isOnSepolia ? BASE_SEPOLIA_EID : SEPOLIA_EID;
  const remoteNetwork = isOnSepolia ? "Base Sepolia" : "Sepolia";

  console.log("Destination Network:", remoteNetwork);
  console.log("Destination EID:", remoteEID);
  console.log("=".repeat(60), "\n");

  // Get contract
  const contract = await ethers.getContractAt("ProtoCoinEEOFT", localOFT);

  // Check balance
  console.log("📋 Pre-transfer State:");
  const balance = await contract.balanceOf(sender.address);
  console.log("Sender balance:", ethers.formatEther(balance), "tokens");

  if (balance === 0n) {
    console.log("\n⚠️  Sender has no tokens!");
    console.log("   Mint some tokens first before testing cross-chain transfer");
    return;
  }

  // Amount to send (1 token)
  const amountToSend = ethers.parseEther("1");

  if (balance < amountToSend) {
    console.log("\n⚠️  Insufficient balance for test");
    console.log(`   Need: ${ethers.formatEther(amountToSend)} tokens`);
    console.log(`   Have: ${ethers.formatEther(balance)} tokens`);
    return;
  }

  // Prepare send parameters
  const sendParam = {
    dstEid: remoteEID,
    to: ethers.zeroPadValue(sender.address, 32), // Send to same address on destination
    amountLD: amountToSend,
    minAmountLD: amountToSend,
    extraOptions: "0x", // Use default options
    composeMsg: "0x",
    oftCmd: "0x"
  };

  console.log("\n📋 Transfer Details:");
  console.log("Amount:", ethers.formatEther(amountToSend), "tokens");
  console.log("Recipient:", sender.address);

  // Quote the fee
  console.log("\n💰 Getting quote for cross-chain transfer...");
  try {
    const quote = await contract.quoteSend(sendParam, false);
    const feeInEth = ethers.formatEther(quote.nativeFee);
    console.log("Native fee:", feeInEth, "ETH");
    console.log("LZ token fee:", quote.lzTokenFee.toString());

    // Check if sender has enough ETH for fee
    const ethBalance = await ethers.provider.getBalance(sender.address);
    console.log("\nSender ETH balance:", ethers.formatEther(ethBalance), "ETH");

    if (ethBalance < quote.nativeFee) {
      console.log("\n❌ Insufficient ETH for cross-chain fee");
      console.log(`   Need: ${feeInEth} ETH`);
      console.log(`   Have: ${ethers.formatEther(ethBalance)} ETH`);
      return;
    }

    // Ask for confirmation
    console.log("\n" + "=".repeat(60));
    console.log("Ready to send cross-chain transaction");
    console.log("=".repeat(60));
    console.log(`Send ${ethers.formatEther(amountToSend)} tokens from ${networkName} to ${remoteNetwork}`);
    console.log(`Fee: ${feeInEth} ETH`);
    console.log("\nProceed with transaction? (Ctrl+C to cancel)");

    // Wait 3 seconds
    await new Promise(resolve => setTimeout(resolve, 3000));

    // Send the transaction
    console.log("\n⏳ Sending cross-chain transaction...");
    const tx = await contract.send(
      sendParam,
      { nativeFee: quote.nativeFee, lzTokenFee: 0 },
      sender.address, // Refund address
      { value: quote.nativeFee, gasLimit: 500000 }
    );

    console.log("Transaction hash:", tx.hash);
    console.log("Waiting for confirmation...");

    const receipt = await tx.wait();
    console.log("✅ Transaction confirmed!");
    console.log("Block:", receipt.blockNumber);
    console.log("Gas used:", receipt.gasUsed.toString());

    // Check new balance
    const newBalance = await contract.balanceOf(sender.address);
    console.log("\n📋 Post-transfer State:");
    console.log("Sender balance:", ethers.formatEther(newBalance), "tokens");
    console.log("Difference:", ethers.formatEther(balance - newBalance), "tokens locked");

    // Extract LayerZero message info
    console.log("\n📦 LayerZero Message:");
    for (const log of receipt.logs) {
      try {
        const parsed = contract.interface.parseLog(log);
        if (parsed && parsed.name === "OFTSent") {
          console.log("✅ OFTSent event detected");
          console.log("   guid:", parsed.args.guid);
          console.log("   dstEid:", parsed.args.dstEid.toString());
          console.log("   amountSentLD:", ethers.formatEther(parsed.args.amountSentLD));
        }
      } catch (e) {
        // Skip non-OFT events
      }
    }

    console.log("\n" + "=".repeat(60));
    console.log("🎉 Cross-chain send initiated successfully!");
    console.log("=".repeat(60));
    console.log("\nNext steps:");
    console.log("1. Wait 5-10 minutes for LayerZero to deliver the message");
    console.log("2. Check LayerZero scan: https://testnet.layerzeroscan.com");
    console.log("3. Verify tokens arrived on destination:");
    console.log(`   npx hardhat run scripts/check-balance.js --network ${remoteNetwork.toLowerCase().replace(' ', '_')}`);

  } catch (error) {
    console.error("\n❌ Error:", error.message);

    if (error.message.includes("LZ_MsgLib_TransferFailed")) {
      console.log("\n💡 This error suggests the pathway isn't properly configured");
      console.log("   Run: npm run check:dvn:sepolia");
      console.log("   Run: npm run check:dvn:base");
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
