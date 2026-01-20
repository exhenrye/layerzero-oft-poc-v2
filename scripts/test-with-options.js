const { ethers } = require("hardhat");

async function main() {
  const [deployer] = await ethers.getSigners();
  console.log("Testing cross-chain transfer with proper options");
  console.log("Sender:", deployer.address);
  console.log();

  // Get Sepolia contract
  const sepoliaProxy = process.env.SEPOLIA_PROTOCOINEE_PROXY;
  const ProtoCoinEEOFT = await ethers.getContractFactory("ProtoCoinEEOFT");
  const sepoliaContract = ProtoCoinEEOFT.attach(sepoliaProxy);

  // Check balance
  const balance = await sepoliaContract.balanceOf(deployer.address);
  console.log("Current balance on Sepolia:", ethers.formatEther(balance), "PCEE");

  // Create proper options for LayerZero
  // Options type 3: execution gas + native token drop
  const options = ethers.concat([
    ethers.toBeHex(3, 2),         // options type 3
    ethers.toBeHex(200000, 16),   // 200k gas for destination execution
    ethers.toBeHex(0, 16),        // 0 native token on destination
  ]);

  // Prepare send parameters with options
  const sendParam = {
    dstEid: 40245, // Base Sepolia
    to: ethers.zeroPadValue(deployer.address, 32),
    amountLD: ethers.parseEther("100"),
    minAmountLD: ethers.parseEther("100"),
    extraOptions: options, // Use proper options
    composeMsg: "0x",
    oftCmd: "0x"
  };

  console.log("\nSend parameters with options:");
  console.log("  Options:", options);
  console.log("  Destination EID:", sendParam.dstEid);

  // Try to quote
  console.log("\nGetting fee quote...");
  try {
    const fee = await sepoliaContract.quoteSend(sendParam, false);
    console.log("✅ Quote successful!");
    console.log("LayerZero fee:", ethers.formatEther(fee.nativeFee), "ETH");
    console.log("LZ token fee:", fee.lzTokenFee.toString());

    // Check ETH balance
    const ethBalance = await ethers.provider.getBalance(deployer.address);
    console.log("\nYour ETH balance:", ethers.formatEther(ethBalance), "ETH");

    if (ethBalance < fee.nativeFee) {
      console.log("❌ Insufficient ETH for LayerZero fee!");
      return;
    }

    // Ask for confirmation
    console.log("\n📤 Ready to send 100 PCEE from Sepolia to Base Sepolia");
    console.log("   Fee:", ethers.formatEther(fee.nativeFee), "ETH");
    console.log("\nProceed with transfer? (y/n)");
    
    // For automated testing, proceed
    console.log("Auto-proceeding...");

    // Send tokens
    console.log("\nSending tokens cross-chain...");
    const sendTx = await sepoliaContract.send(
      sendParam,
      fee,
      deployer.address,
      { value: fee.nativeFee }
    );

    console.log("Transaction hash:", sendTx.hash);
    console.log("Waiting for confirmation...");
    
    const receipt = await sendTx.wait();
    console.log("✅ Transaction confirmed!");

    // Find events
    const events = receipt.logs.map(log => {
      try {
        return sepoliaContract.interface.parseLog(log);
      } catch {
        return null;
      }
    }).filter(e => e !== null);

    const oftSentEvent = events.find(e => e.name === "OFTSent");
    if (oftSentEvent) {
      console.log("\n📤 Cross-chain transfer initiated!");
      console.log("  Message GUID:", oftSentEvent.args[0]);
      console.log("  Amount:", ethers.formatEther(oftSentEvent.args[3]), "PCEE");
      console.log("\n🔍 Track at: https://testnet.layerzeroscan.com/tx/" + oftSentEvent.args[0]);
    }

  } catch (error) {
    console.error("\n❌ Error:", error.message);
    
    // Try to decode error
    if (error.data) {
      const errorInterface = new ethers.Interface([
        "error NoPeer()",
        "error InvalidOptions(bytes options)",
        "error InvalidAmount(uint256 amount)"
      ]);
      
      try {
        const decoded = errorInterface.parseError(error.data);
        console.log("Decoded error:", decoded);
      } catch {
        console.log("Raw error data:", error.data);
      }
    }
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });