const { ethers } = require("hardhat");

async function main() {
  console.log("Configuring DVN with correct testnet addresses...\n");
  
  const [deployer] = await ethers.getSigners();
  
  // CORRECT DVN addresses from the docs
  const SEPOLIA_DVN = "0x4f675C48FaD936cb4C3Ca07D7CBf421ceeae0c75";
  const BASE_SEPOLIA_DVN = "0xDf04ABB599C7b37DD5fFc0f8E94f6898120874eF";
  
  // EIDs
  const SEPOLIA_EID = 40161;
  const BASE_SEPOLIA_EID = 40245;
  
  const isOnSepolia = hre.network.name === "sepolia";
  const localOFT = isOnSepolia 
    ? process.env.SEPOLIA_PROTOCOINEE_PROXY 
    : process.env.BASE_SEPOLIA_PROTOCOINEE_PROXY;
  const remoteEID = isOnSepolia ? BASE_SEPOLIA_EID : SEPOLIA_EID;
  const localDVN = isOnSepolia ? SEPOLIA_DVN : BASE_SEPOLIA_DVN;
  
  console.log("Network:", hre.network.name);
  console.log("Local OFT:", localOFT);
  console.log("Local DVN:", localDVN);
  console.log("Remote EID:", remoteEID);
  
  // Get the send library
  const endpoint = await ethers.getContractAt(
    ["function getSendLibrary(address oapp, uint32 dstEid) view returns (address)"],
    "0x6EDCE65403992e310A62460808c4b910D972f10f"
  );
  
  const sendLib = await endpoint.getSendLibrary(localOFT, remoteEID);
  console.log("Send Library:", sendLib);
  
  // Get the send library contract
  const sendLibrary = await ethers.getContractAt(
    [
      "function getUlnConfig(address oapp, uint32 dstEid) view returns (tuple(uint64 confirmations, uint8 requiredDVNCount, uint8 optionalDVNCount, uint8 optionalDVNThreshold, address[] requiredDVNs, address[] optionalDVNs))",
      "function getExecutorConfig(address oapp, uint32 dstEid) view returns (tuple(uint32 maxMessageSize, address executor))"
    ],
    sendLib
  );
  
  try {
    // Check current config
    console.log("\n📋 Current Configuration:");
    const ulnConfig = await sendLibrary.getUlnConfig(localOFT, remoteEID);
    console.log("ULN Config:");
    console.log("  Confirmations:", ulnConfig[0].toString());
    console.log("  Required DVNs:", ulnConfig[4]);
    
    // Check if it's using the wrong DVN
    if (ulnConfig[4].length > 0 && ulnConfig[4][0].toLowerCase() !== localDVN.toLowerCase()) {
      console.log("\n⚠️  DVN mismatch detected!");
      console.log("  Current DVN:", ulnConfig[4][0]);
      console.log("  Expected DVN:", localDVN);
      console.log("\nThis might be why quotes are failing!");
    }
    
    // Check executor config
    try {
      const executorConfig = await sendLibrary.getExecutorConfig(localOFT, remoteEID);
      console.log("\nExecutor Config:");
      console.log("  Max Message Size:", executorConfig[0].toString());
      console.log("  Executor:", executorConfig[1]);
    } catch (e) {
      console.log("\nCould not read executor config");
    }
    
  } catch (e) {
    console.log("Error reading config:", e.message);
  }
  
  console.log("\n💡 Next Steps:");
  console.log("1. The DVN addresses you provided are the correct ones for testnets");
  console.log("2. If the current config uses different DVNs, that's likely the issue");
  console.log("3. We would need to update the DVN configuration through our OFT contract");
  
  // Let's also try one more test with the endpoint
  console.log("\n🧪 Testing if the pathway is active...");
  
  const ProtoCoinEEOFT = await ethers.getContractFactory("ProtoCoinEEOFT");
  const contract = ProtoCoinEEOFT.attach(localOFT);
  
  // Try with different options
  const options = [
    "0x",  // Empty options
    "0x0003010000000000000000000000000000030d400000000000000000000000000000000000",  // Type 3 with gas
    "0x00030100000000000000000000000000000186a00000000000000000000000000000000000",  // Type 3 with less gas
  ];
  
  for (let i = 0; i < options.length; i++) {
    console.log(`\nTrying with option ${i + 1}...`);
    const sendParam = {
      dstEid: remoteEID,
      to: ethers.zeroPadValue(deployer.address, 32),
      amountLD: ethers.parseEther("1"),
      minAmountLD: ethers.parseEther("1"),
      extraOptions: options[i],
      composeMsg: "0x",
      oftCmd: "0x"
    };
    
    try {
      const fee = await contract.quoteSend(sendParam, false);
      console.log("✅ Quote successful with option", i + 1);
      console.log("Fee:", ethers.formatEther(fee.nativeFee), "ETH");
      break;
    } catch (e) {
      console.log("❌ Failed with option", i + 1);
    }
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });