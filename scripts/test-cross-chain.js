const { ethers } = require("hardhat");

async function main() {
  const [deployer] = await ethers.getSigners();
  console.log("Testing cross-chain transfer from Sepolia to Base Sepolia");
  console.log("Sender:", deployer.address);
  console.log();

  // Get Sepolia contract
  const sepoliaProxy = process.env.SEPOLIA_PROTOCOINEE_PROXY;
  const ProtoCoinEEOFT = await ethers.getContractFactory("ProtoCoinEEOFT");
  const sepoliaContract = ProtoCoinEEOFT.attach(sepoliaProxy);

  // Check sender balance
  const balance = await sepoliaContract.balanceOf(deployer.address);
  console.log("Current balance on Sepolia:", ethers.formatEther(balance), "PCEE");

  if (balance === 0n) {
    console.log("\n⚠️  You need PCEE tokens on Sepolia to test cross-chain transfer!");
    console.log("Minting 1000 PCEE for testing...");
    
    try {
      const mintTx = await sepoliaContract.mint(
        deployer.address, 
        ethers.parseEther("1000"),
        "test-mint-" + Date.now()
      );
      await mintTx.wait();
      console.log("✅ Minted 1000 PCEE!");
    } catch (e) {
      console.log("❌ Could not mint tokens. Make sure deployer has MINTER_ROLE");
      return;
    }
  }

  // Prepare send parameters
  const sendParam = {
    dstEid: 40245, // Base Sepolia
    to: ethers.zeroPadValue(deployer.address, 32), // Same address on destination
    amountLD: ethers.parseEther("100"), // Send 100 tokens
    minAmountLD: ethers.parseEther("100"), // Minimum to receive
    extraOptions: "0x", // No extra options
    composeMsg: "0x", // No compose message
    oftCmd: "0x" // No OFT command
  };

  console.log("\nPreparing cross-chain transfer:");
  console.log("  Amount: 100 PCEE");
  console.log("  From: Sepolia");
  console.log("  To: Base Sepolia");
  console.log("  Recipient:", deployer.address);

  // Quote the fee
  console.log("\nGetting fee quote...");
  try {
    const fee = await sepoliaContract.quoteSend(sendParam, false);
    console.log("LayerZero fee:", ethers.formatEther(fee.nativeFee), "ETH");

    // Check ETH balance
    const ethBalance = await ethers.provider.getBalance(deployer.address);
    console.log("Your ETH balance:", ethers.formatEther(ethBalance), "ETH");

    if (ethBalance < fee.nativeFee) {
      console.log("❌ Insufficient ETH for LayerZero fee!");
      return;
    }

    // Send tokens
    console.log("\nSending tokens cross-chain...");
    const sendTx = await sepoliaContract.send(
      sendParam,
      fee,
      deployer.address, // Refund address
      { value: fee.nativeFee }
    );

    console.log("Transaction hash:", sendTx.hash);
    console.log("Waiting for confirmation...");
    
    const receipt = await sendTx.wait();
    console.log("✅ Transaction confirmed!");
    console.log("Gas used:", receipt.gasUsed.toString());

    // Find the OFTSent event
    const oftSentEvent = receipt.logs.find(log => {
      try {
        const decoded = sepoliaContract.interface.parseLog(log);
        return decoded && decoded.name === "OFTSent";
      } catch {
        return false;
      }
    });

    if (oftSentEvent) {
      const decoded = sepoliaContract.interface.parseLog(oftSentEvent);
      console.log("\n📤 OFTSent Event:");
      console.log("  Message GUID:", decoded.args[0]);
      console.log("  Destination EID:", decoded.args[1].toString());
      console.log("  Amount sent:", ethers.formatEther(decoded.args[3]), "PCEE");
      
      console.log("\n🔍 Track your cross-chain message at:");
      console.log(`https://testnet.layerzeroscan.com/tx/${decoded.args[0]}`);
    }

    // Check new balance
    const newBalance = await sepoliaContract.balanceOf(deployer.address);
    console.log("\nNew balance on Sepolia:", ethers.formatEther(newBalance), "PCEE");
    console.log("Tokens burned:", ethers.formatEther(balance - newBalance), "PCEE");

    console.log("\n⏳ Tokens will arrive on Base Sepolia in ~30 seconds");
    console.log("Check balance on Base Sepolia after a moment.");

  } catch (error) {
    console.error("\n❌ Error:", error.message);
    if (error.data) {
      console.error("Error data:", error.data);
    }
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });