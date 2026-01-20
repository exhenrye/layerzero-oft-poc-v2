const { ethers } = require("hardhat");

async function main() {
  console.log("Configuring DVN and Executor for LayerZero pathway...\n");
  
  const [deployer] = await ethers.getSigners();
  
  // Known testnet addresses from LayerZero docs
  const SEPOLIA_EID = 40161;
  const BASE_SEPOLIA_EID = 40245;
  
  // Common testnet DVN and Executor addresses
  const LZ_LABS_DVN_SEPOLIA = "0x8eebf8b423B73bFCa51a1Db4B7354AA0bFCA9193";
  const LZ_LABS_DVN_BASE = "0x9e059a54699a285714207b43B055483E78FAac25";
  
  // Get our contracts
  const isOnSepolia = hre.network.name === "sepolia";
  const localOFT = isOnSepolia 
    ? process.env.SEPOLIA_PROTOCOINEE_PROXY 
    : process.env.BASE_SEPOLIA_PROTOCOINEE_PROXY;
  const remoteEID = isOnSepolia ? BASE_SEPOLIA_EID : SEPOLIA_EID;
  
  console.log("Network:", hre.network.name);
  console.log("Local OFT:", localOFT);
  console.log("Remote EID:", remoteEID);
  
  // Get the send/receive library addresses
  const endpoint = await ethers.getContractAt(
    [
      "function getSendLibrary(address oapp, uint32 dstEid) view returns (address)",
      "function getReceiveLibrary(address oapp, uint32 srcEid) view returns (address)"
    ],
    "0x6EDCE65403992e310A62460808c4b910D972f10f"
  );
  
  const sendLib = await endpoint.getSendLibrary(localOFT, remoteEID);
  const receiveLib = await endpoint.getReceiveLibrary(localOFT, remoteEID);
  
  console.log("\nCurrent libraries:");
  console.log("Send Library:", sendLib);
  console.log("Receive Library:", receiveLib);
  
  // Now we need to configure the send library (UltraLightNode)
  const sendLibrary = await ethers.getContractAt(
    [
      "function setConfig(address oapp, tuple(uint32 dstEid, uint32 configType, bytes config)[] params) external",
      "function getConfig(address oapp, uint32 dstEid, uint32 configType) view returns (bytes)",
      "function getUlnConfig(address oapp, uint32 dstEid) view returns (tuple(uint64 confirmations, uint8 requiredDVNCount, uint8 optionalDVNCount, uint8 optionalDVNThreshold, address[] requiredDVNs, address[] optionalDVNs))"
    ],
    sendLib
  );
  
  // Config types
  const CONFIG_TYPE_EXECUTOR = 1;
  const CONFIG_TYPE_ULN = 2;
  
  try {
    // Try to get current ULN config
    console.log("\nChecking current ULN config...");
    try {
      const ulnConfig = await sendLibrary.getUlnConfig(localOFT, remoteEID);
      console.log("Current ULN config:", ulnConfig);
      
      if (ulnConfig.requiredDVNs.length === 0) {
        console.log("⚠️  No DVNs configured!");
      }
    } catch (e) {
      console.log("Could not read ULN config:", e.message);
    }
    
    // Encode DVN config
    // Structure: confirmations (uint64), requiredDVNCount (uint8), optionalDVNCount (uint8), 
    //           optionalDVNThreshold (uint8), requiredDVNs (address[]), optionalDVNs (address[])
    const dvnConfig = ethers.AbiCoder.defaultAbiCoder().encode(
      ["uint64", "uint8", "uint8", "uint8", "address[]", "address[]"],
      [
        1,  // confirmations
        1,  // requiredDVNCount
        0,  // optionalDVNCount
        0,  // optionalDVNThreshold
        [isOnSepolia ? LZ_LABS_DVN_SEPOLIA : LZ_LABS_DVN_BASE],  // requiredDVNs
        []  // optionalDVNs
      ]
    );
    
    // Encode Executor config
    // Structure: maxMessageSize (uint32), executor (address)
    const executorConfig = ethers.AbiCoder.defaultAbiCoder().encode(
      ["uint32", "address"],
      [
        10000,  // maxMessageSize
        "0x5Df3a1cEbBD9c8BA7F8dF51Fd632A9aef8308897"  // Common testnet executor
      ]
    );
    
    console.log("\nTrying to set DVN and Executor config...");
    console.log("This will likely fail because only the OApp owner can set config");
    console.log("Our OFT contract would need to call this, not us directly");
    
    try {
      const tx = await sendLibrary.setConfig(
        localOFT,
        [
          {
            dstEid: remoteEID,
            configType: CONFIG_TYPE_ULN,
            config: dvnConfig
          },
          {
            dstEid: remoteEID,
            configType: CONFIG_TYPE_EXECUTOR,
            config: executorConfig
          }
        ]
      );
      console.log("Config tx:", tx.hash);
      await tx.wait();
      console.log("✅ Config set!");
    } catch (e) {
      console.log("❌ Expected error:", e.message);
      console.log("\nThe OApp (our OFT) needs to be the one setting this config");
    }
    
    // What we would need in our OFT contract
    console.log("\n📝 What's needed in the OFT contract:");
    console.log("1. A function to call sendLibrary.setConfig()");
    console.log("2. Or inherit from OApp which handles this automatically");
    console.log("3. Or use LayerZero's deployment scripts");
    
    console.log("\n💡 Alternative: Manual DVN Configuration");
    console.log("If this is a testnet-only issue, sometimes waiting helps");
    console.log("LayerZero testnets can have temporary configuration issues");
    
  } catch (error) {
    console.error("Error:", error.message);
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });