const { ethers } = require("hardhat");

async function main() {
  console.log("Simple cross-chain send test\n");
  
  const [deployer] = await ethers.getSigners();
  const sepoliaProxy = process.env.SEPOLIA_PROTOCOINEE_PROXY;
  const ProtoCoinEEOFT = await ethers.getContractFactory("ProtoCoinEEOFT");
  const contract = ProtoCoinEEOFT.attach(sepoliaProxy);
  
  // First, let's check if we can call send directly without quote
  console.log("Checking contract state:");
  const endpoint = await contract.lzEndpoint();
  const peer = await contract.peers(40245);
  console.log("Endpoint:", endpoint);
  console.log("Peer for Base (40245):", peer);
  
  // Check balance
  const balance = await contract.balanceOf(deployer.address);
  console.log("Balance:", ethers.formatEther(balance), "PCEE");
  
  // Create minimal send params
  const sendParam = {
    dstEid: 40245,
    to: ethers.zeroPadValue(deployer.address, 32),
    amountLD: ethers.parseEther("1"), // Just 1 token
    minAmountLD: ethers.parseEther("1"),
    extraOptions: ethers.concat([
      ethers.toBeHex(3, 2),
      ethers.toBeHex(200000, 16),
      ethers.toBeHex(0, 16),
    ]),
    composeMsg: "0x",
    oftCmd: "0x"
  };
  
  // Try sending with a manual fee estimate
  console.log("\nTrying send with manual fee...");
  const manualFee = {
    nativeFee: ethers.parseEther("0.01"), // 0.01 ETH should be plenty for testnet
    lzTokenFee: 0
  };
  
  try {
    const tx = await contract.send(
      sendParam,
      manualFee,
      deployer.address,
      { value: manualFee.nativeFee }
    );
    
    console.log("✅ Send transaction submitted!");
    console.log("Tx hash:", tx.hash);
    
    const receipt = await tx.wait();
    console.log("✅ Transaction confirmed!");
    console.log("Gas used:", receipt.gasUsed.toString());
    
    // Check events
    const events = receipt.logs.map(log => {
      try {
        return contract.interface.parseLog(log);
      } catch {
        return null;
      }
    }).filter(e => e !== null);
    
    console.log("\nEvents emitted:");
    events.forEach(event => {
      console.log("-", event.name);
    });
    
  } catch (e) {
    console.log("❌ Send failed:", e.message);
    if (e.data) {
      console.log("Error data:", e.data);
    }
    
    // If this fails, the issue might be deeper
    console.log("\n🤔 Possible issues:");
    console.log("1. LayerZero endpoint may not have a configured path");
    console.log("2. DVN configuration may be needed");
    console.log("3. The endpoint might require initialization");
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });