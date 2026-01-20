const hre = require("hardhat");
const { ethers } = require("hardhat");

async function main() {
  console.log("\n=== Testing Cross-Chain Transfer via MintBurnOFTAdapter ===\n");

  // Configuration based on network
  let sourceAdapter, destEid, sourceToken;
  const [sender] = await ethers.getSigners();

  if (hre.network.name === "sepolia") {
    sourceAdapter = "0xA89BeF83EeE661077ce54E4a860dF946577B7098"; // v2
    sourceToken = "0x15524f879f4A2C9a49CE384F1f92838758733794";
    destEid = 40245; // Base Sepolia
    console.log("Source: Sepolia → Destination: Base Sepolia");
  } else if (hre.network.name === "base_sepolia") {
    sourceAdapter = "0x38fc6F86b66713D068069D21932c2CC4644D8cdb"; // v2
    sourceToken = "0x5b404eAeEdc91178a4BE0C464e81BA19E98e4A3B";
    destEid = 40161; // Sepolia
    console.log("Source: Base Sepolia → Destination: Sepolia");
  } else {
    console.error("Unknown network:", hre.network.name);
    process.exit(1);
  }

  console.log("Sender:", sender.address);
  console.log("Source Adapter:", sourceAdapter);
  console.log("Source Token:", sourceToken);
  console.log("Destination EID:", destEid);

  const adapter = await ethers.getContractAt("ProtoCoinEEMintBurnAdapter", sourceAdapter);
  const token = await ethers.getContractAt("USDSM", sourceToken);

  // Amount to send (1 token with 18 decimals)
  const amountToSend = ethers.parseEther("1.0");
  console.log("\nAmount to send:", ethers.formatEther(amountToSend), "tokens");

  // Check sender's balance
  const balance = await token.balanceOf(sender.address);
  console.log("Sender's balance:", ethers.formatEther(balance), "tokens");

  if (balance < amountToSend) {
    console.error("❌ Insufficient balance!");
    process.exit(1);
  }

  // Step 1: Approve adapter to spend tokens
  console.log("\n--- Step 1: Approving adapter to spend tokens ---");
  const allowance = await token.allowance(sender.address, sourceAdapter);
  console.log("Current allowance:", ethers.formatEther(allowance));

  if (allowance < amountToSend) {
    console.log("Approving adapter...");
    const approveTx = await token.approve(sourceAdapter, amountToSend);
    await approveTx.wait();
    console.log("✅ Approval granted");
  } else {
    console.log("✅ Already approved");
  }

  // Step 2: Build SendParam
  console.log("\n--- Step 2: Building SendParam ---");
  const sendParam = {
    dstEid: destEid,
    to: ethers.zeroPadValue(sender.address, 32), // recipient (same address on dest chain)
    amountLD: amountToSend,
    minAmountLD: amountToSend, // no slippage for test
    extraOptions: "0x", // default options
    composeMsg: "0x", // no compose message
    oftCmd: "0x" // no OFT command
  };

  console.log("SendParam:", {
    dstEid: sendParam.dstEid,
    to: sendParam.to,
    amount: ethers.formatEther(sendParam.amountLD)
  });

  // Step 3: Quote the transfer
  console.log("\n--- Step 3: Getting quote for transfer ---");
  try {
    const quote = await adapter.quoteSend(sendParam, false);
    const nativeFee = quote.nativeFee;
    console.log("Native fee (ETH):", ethers.formatEther(nativeFee));
    console.log("LZ token fee:", quote.lzTokenFee.toString());

    // Check sender has enough ETH
    const ethBalance = await ethers.provider.getBalance(sender.address);
    console.log("Sender's ETH balance:", ethers.formatEther(ethBalance));

    if (ethBalance < nativeFee) {
      console.error("❌ Insufficient ETH for fees!");
      process.exit(1);
    }

    // Step 4: Send the cross-chain transfer
    console.log("\n--- Step 4: Sending cross-chain transfer ---");
    console.log("Sending transaction...");

    const sendTx = await adapter.send(
      sendParam,
      { nativeFee: nativeFee, lzTokenFee: 0 },
      sender.address,
      { value: nativeFee }
    );

    console.log("Transaction hash:", sendTx.hash);
    console.log("Waiting for confirmation...");

    const receipt = await sendTx.wait();
    console.log("✅ Transaction confirmed!");
    console.log("Block number:", receipt.blockNumber);
    console.log("Gas used:", receipt.gasUsed.toString());

    // Try to find the LayerZero message event
    console.log("\n--- LayerZero Message Info ---");
    const oftSentEvent = receipt.logs.find(log => {
      try {
        const parsed = adapter.interface.parseLog(log);
        return parsed && parsed.name === "OFTSent";
      } catch (e) {
        return false;
      }
    });

    if (oftSentEvent) {
      const parsed = adapter.interface.parseLog(oftSentEvent);
      console.log("OFTSent event found:");
      console.log("  GUID:", parsed.args.guid);
      console.log("  Amount:", ethers.formatEther(parsed.args.amountSentLD));
    }

    console.log("\n=== Transfer Initiated Successfully ===");
    console.log("\nNext steps:");
    console.log("1. Wait for LayerZero DVNs to verify the message (~5-10 min)");
    console.log("2. Check destination chain for token receipt");
    console.log("3. Monitor at: https://testnet.layerzeroscan.com/tx/" + sendTx.hash);

  } catch (error) {
    console.error("\n❌ Transfer failed:");
    console.error(error.message);
    if (error.data) {
      console.error("Error data:", error.data);
    }
    process.exit(1);
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
