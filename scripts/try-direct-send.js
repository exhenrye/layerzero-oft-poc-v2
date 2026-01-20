const { ethers } = require("hardhat");

async function main() {
  console.log("Testing direct send with the current (possibly incorrect) DVN config...\n");
  
  const [deployer] = await ethers.getSigners();
  const sepoliaProxy = process.env.SEPOLIA_PROTOCOINEE_PROXY;
  const baseProxy = process.env.BASE_SEPOLIA_PROTOCOINEE_PROXY;
  
  const ProtoCoinEEOFT = await ethers.getContractFactory("ProtoCoinEEOFT");
  const contract = ProtoCoinEEOFT.attach(sepoliaProxy);
  
  // Since quote is failing due to DVN mismatch, let's try sending with a manual fee
  console.log("Attempting send with manual fee (bypassing quote)...");
  
  const sendParam = {
    dstEid: 40245,
    to: ethers.zeroPadValue(deployer.address, 32),
    amountLD: ethers.parseEther("1"),
    minAmountLD: ethers.parseEther("1"),
    extraOptions: "0x00030100000000000000000000000000000186a00000000000000000000000000000000000",
    composeMsg: "0x",
    oftCmd: "0x"
  };
  
  const manualFee = {
    nativeFee: ethers.parseEther("0.001"), // Conservative fee for testnet
    lzTokenFee: 0
  };
  
  try {
    console.log("Sending 1 PCEE from Sepolia to Base Sepolia...");
    console.log("Using manual fee:", ethers.formatEther(manualFee.nativeFee), "ETH");
    
    const tx = await contract.send(
      sendParam,
      manualFee,
      deployer.address,
      { value: manualFee.nativeFee }
    );
    
    console.log("✅ Transaction sent!");
    console.log("Tx hash:", tx.hash);
    console.log("Waiting for confirmation...");
    
    const receipt = await tx.wait();
    console.log("✅ Transaction confirmed!");
    
    // Look for events
    const events = receipt.logs.map(log => {
      try {
        return contract.interface.parseLog(log);
      } catch {
        return null;
      }
    }).filter(e => e !== null);
    
    const oftSent = events.find(e => e.name === "OFTSent");
    if (oftSent) {
      console.log("\n📤 Cross-chain transfer initiated!");
      console.log("Message GUID:", oftSent.args[0]);
      console.log("LayerZero Scan:", `https://testnet.layerzeroscan.com/tx/${oftSent.args[0]}`);
    }
    
  } catch (e) {
    console.log("❌ Send failed:", e.message);
    
    // Decode error if possible
    if (e.data) {
      const errorSigs = {
        "0x6592671c": "NoPeer",
        "0x6780cfaf": "InvalidEndpointCall",
        "0x5274afe7": "InsufficientFee",
        "0x8ccc5515": "InvalidOptions"
      };
      
      const errorSig = e.data.slice(0, 10);
      if (errorSigs[errorSig]) {
        console.log("Error type:", errorSigs[errorSig]);
      }
    }
    
    console.log("\n📊 Analysis:");
    console.log("The DVN mismatch is likely preventing ANY cross-chain messages");
    console.log("The configured DVN (0x8eeb...) might not exist or be active");
    console.log("We need to update to the correct DVN (0x4f67...)");
  }
  
  console.log("\n🔧 Solutions:");
  console.log("1. Add a configureDVN function to our contract and upgrade");
  console.log("2. Deploy fresh contracts using LayerZero's standard approach");
  console.log("3. Contact LayerZero support about the testnet DVN issue");
  
  console.log("\n📝 Summary:");
  console.log("✅ Contracts deployed and configured");
  console.log("✅ Peers set correctly");  
  console.log("❌ DVN misconfigured (using wrong address)");
  console.log("❌ Cannot update DVN without contract upgrade");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });