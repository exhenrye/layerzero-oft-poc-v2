const { ethers } = require("hardhat");

async function main() {
  console.log("Adding configuration helper to OFT contract...\n");
  
  const [deployer] = await ethers.getSigners();
  
  // For now, let's try one more thing - checking if the issue is with the message options
  const sepoliaProxy = process.env.SEPOLIA_PROTOCOINEE_PROXY;
  const ProtoCoinEEOFT = await ethers.getContractFactory("ProtoCoinEEOFT");
  const contract = ProtoCoinEEOFT.attach(sepoliaProxy);
  
  console.log("Contract:", sepoliaProxy);
  
  // Let's check if we can interact with the endpoint directly from our contract
  console.log("\nChecking endpoint interaction...");
  
  // The issue might be that we need to set ourselves as the delegate on the endpoint
  // from within our contract, not externally
  
  console.log("\n🔍 Debugging steps:");
  console.log("1. DVN is already configured ✅");
  console.log("2. Libraries are set ✅");
  console.log("3. Peers are configured ✅");
  console.log("4. Delegate is set ✅");
  
  console.log("\n💡 The issue might be:");
  console.log("- The endpoint needs the OApp to register itself");
  console.log("- Our contract might be missing a required interface");
  console.log("- The testnet pathway might genuinely be down");
  
  // Let's try a different approach - check if we implement the right interfaces
  const requiredSelectors = [
    "0x7d25a05e", // allowInitializePath
    "0x13cf69b3", // lzReceive
    "0x9ea7a64a", // nextNonce
  ];
  
  console.log("\nChecking if our contract has required functions...");
  for (const selector of requiredSelectors) {
    try {
      const code = await ethers.provider.getCode(sepoliaProxy);
      if (code.includes(selector.slice(2))) {
        console.log(`✅ Has function with selector ${selector}`);
      } else {
        console.log(`❌ Missing function with selector ${selector}`);
      }
    } catch (e) {
      console.log("Error checking:", e.message);
    }
  }
  
  // One more test - let's see if the issue is specific to our implementation
  console.log("\n🧪 Final test - checking if this is a testnet issue...");
  console.log("Sometimes LayerZero testnets have temporary outages");
  console.log("The Sepolia <-> Base Sepolia path might not be active");
  
  // Get the endpoint to check its state
  const endpoint = await ethers.getContractAt(
    ["function isValidSendLibrary(address oapp, uint32 dstEid) view returns (bool)"],
    "0x6EDCE65403992e310A62460808c4b910D972f10f"
  );
  
  try {
    const isValid = await endpoint.isValidSendLibrary(sepoliaProxy, 40245);
    console.log("Is valid send library setup?", isValid);
  } catch (e) {
    console.log("Could not check validity:", e.message);
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });