const { ethers } = require("hardhat");

async function main() {
  console.log("Configuring DVN settings for LayerZero OApp...\n");
  
  const [deployer] = await ethers.getSigners();
  
  // Correct DVN addresses
  const SEPOLIA_DVN = "0x4f675C48FaD936cb4C3Ca07D7CBf421ceeae0c75";
  const BASE_SEPOLIA_DVN = "0xDf04ABB599C7b37DD5fFc0f8E94f6898120874eF";
  
  // Our contracts need to be the ones calling setConfig
  // Since our contracts don't have this functionality built-in,
  // we need to either:
  // 1. Upgrade the contract to add this functionality
  // 2. Use a different approach
  
  console.log("Current situation:");
  console.log("- Our OFT contracts are deployed and peers are set");
  console.log("- DVN is misconfigured (using wrong addresses)");
  console.log("- Only the OApp itself can update DVN configuration");
  console.log("- Our contract doesn't have a function to do this");
  
  console.log("\n📝 To properly configure DVN via CLI, we would need:");
  console.log("1. A contract that inherits from OApp (which handles config)");
  console.log("2. Or add a setConfig function to our contract");
  
  console.log("\n🎯 Immediate workaround options:");
  console.log("1. Deploy fresh contracts using 'npx create-lz-oapp@latest'");
  console.log("2. Contact LayerZero support about the testnet DVN mismatch");
  console.log("3. Try a different testnet pair (e.g., Sepolia <-> Arbitrum Sepolia)");
  
  // Let's check if other testnet paths work
  console.log("\n🧪 Testing other destination chains...");
  
  const sepoliaProxy = process.env.SEPOLIA_PROTOCOINEE_PROXY;
  const ProtoCoinEEOFT = await ethers.getContractFactory("ProtoCoinEEOFT");
  const contract = ProtoCoinEEOFT.attach(sepoliaProxy);
  
  const destinations = [
    { name: "Arbitrum Sepolia", eid: 40231 },
    { name: "Optimism Sepolia", eid: 40232 },
    { name: "Polygon Mumbai", eid: 40109 },
  ];
  
  for (const dest of destinations) {
    console.log(`\nTesting ${dest.name} (EID: ${dest.eid})...`);
    
    const sendParam = {
      dstEid: dest.eid,
      to: ethers.zeroPadValue(deployer.address, 32),
      amountLD: ethers.parseEther("1"),
      minAmountLD: ethers.parseEther("1"),
      extraOptions: "0x",
      composeMsg: "0x",
      oftCmd: "0x"
    };
    
    try {
      const fee = await contract.quoteSend(sendParam, false);
      console.log(`✅ Quote successful! Fee: ${ethers.formatEther(fee.nativeFee)} ETH`);
      console.log(`   Path Sepolia -> ${dest.name} appears to be working!`);
    } catch (e) {
      console.log(`❌ Quote failed for ${dest.name}`);
    }
  }
  
  console.log("\n💡 Recommendation:");
  console.log("If other paths work, the issue is specific to Sepolia <-> Base Sepolia");
  console.log("This could be a temporary testnet configuration issue");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });