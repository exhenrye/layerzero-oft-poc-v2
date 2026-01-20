const { ethers } = require("hardhat");

async function main() {
  console.log("Configuring LayerZero pathway for OFT...\n");
  
  const [deployer] = await ethers.getSigners();
  
  // Endpoint addresses
  const LZ_ENDPOINT_SEPOLIA = "0x6EDCE65403992e310A62460808c4b910D972f10f";
  const LZ_ENDPOINT_BASE = "0x6EDCE65403992e310A62460808c4b910D972f10f";
  
  // Our contract addresses
  const sepoliaOFT = process.env.SEPOLIA_PROTOCOINEE_PROXY;
  const baseOFT = process.env.BASE_SEPOLIA_PROTOCOINEE_PROXY;
  
  // EIDs
  const SEPOLIA_EID = 40161;
  const BASE_SEPOLIA_EID = 40245;
  
  // Default testnet configurations (from LayerZero docs)
  // These are typical testnet DVN addresses
  const TESTNET_DVN = "0x8eebf8b423B73bFCa51a1Db4B7354AA0bFCA9193"; // Common testnet DVN
  const TESTNET_EXECUTOR = "0x5Df3a1cEbBD9c8BA7F8dF51Fd632A9aef8308897"; // Common testnet executor
  
  console.log("Network:", hre.network.name);
  console.log("Configuring for:", hre.network.name === "sepolia" ? "Sepolia" : "Base Sepolia");
  
  // Get endpoint contract
  const endpoint = await ethers.getContractAt(
    [
      "function setSendLibrary(address oapp, uint32 dstEid, address sendLib) external",
      "function setReceiveLibrary(address oapp, uint32 srcEid, address receiveLib) external",
      "function setDelegate(address delegate) external",
      "function defaultSendLibrary(uint32) view returns (address)",
      "function defaultReceiveLibrary(uint32) view returns (address)",
      "function getSendLibrary(address, uint32) view returns (address)",
      "function getReceiveLibrary(address, uint32) view returns (address)"
    ],
    hre.network.name === "sepolia" ? LZ_ENDPOINT_SEPOLIA : LZ_ENDPOINT_BASE
  );
  
  const isOnSepolia = hre.network.name === "sepolia";
  const localOFT = isOnSepolia ? sepoliaOFT : baseOFT;
  const remoteEID = isOnSepolia ? BASE_SEPOLIA_EID : SEPOLIA_EID;
  
  console.log("\nLocal OFT:", localOFT);
  console.log("Remote EID:", remoteEID);
  
  try {
    // Check default libraries
    console.log("\nChecking default libraries...");
    const defaultSendLib = await endpoint.defaultSendLibrary(remoteEID);
    const defaultReceiveLib = await endpoint.defaultReceiveLibrary(remoteEID);
    console.log("Default send library:", defaultSendLib);
    console.log("Default receive library:", defaultReceiveLib);
    
    // Check if our OApp has specific libraries set
    const currentSendLib = await endpoint.getSendLibrary(localOFT, remoteEID);
    const currentReceiveLib = await endpoint.getReceiveLibrary(localOFT, remoteEID);
    console.log("\nCurrent send library for our OFT:", currentSendLib);
    console.log("Current receive library for our OFT:", currentReceiveLib);
    
    // If libraries are not set (0x0), we might need to set them
    if (currentSendLib === "0x0000000000000000000000000000000000000000" && 
        defaultSendLib !== "0x0000000000000000000000000000000000000000") {
      console.log("\n⚠️  No send library set for our OFT. Using defaults should work.");
    }
    
    // The real issue might be that we need to call setDelegate on the endpoint
    console.log("\nSetting delegate on endpoint...");
    try {
      // Our contract should set itself as delegate
      const ProtoCoinEEOFT = await ethers.getContractFactory("ProtoCoinEEOFT");
      const oftContract = ProtoCoinEEOFT.attach(localOFT);
      
      // Check current delegate
      const currentDelegate = await oftContract.delegate();
      console.log("Current delegate in OFT:", currentDelegate);
      
      // Try to set delegate on endpoint
      const tx = await endpoint.setDelegate(currentDelegate);
      console.log("Set delegate tx:", tx.hash);
      await tx.wait();
      console.log("✅ Delegate set on endpoint!");
      
    } catch (e) {
      console.log("Note: setDelegate might need to be called from the OFT contract itself");
      console.log("Error:", e.message);
    }
    
    // The issue might be simpler - we might just need to wait for the testnet to be ready
    console.log("\n💡 Important notes:");
    console.log("1. LayerZero testnets sometimes have delays or temporary issues");
    console.log("2. The pathway might not be fully configured by LayerZero team");
    console.log("3. Try again in a few minutes if the error persists");
    
    // Let's also check if we can get a simple quote from the endpoint
    console.log("\nTrying a direct endpoint quote...");
    const endpointWithQuote = await ethers.getContractAt(
      [
        "function quote(tuple(uint32 dstEid, bytes32 receiver, bytes message, bytes options, bool payInLzToken) params, address sender) view returns (tuple(uint256 nativeFee, uint256 lzTokenFee) fee)"
      ],
      hre.network.name === "sepolia" ? LZ_ENDPOINT_SEPOLIA : LZ_ENDPOINT_BASE
    );
    
    const testParams = {
      dstEid: remoteEID,
      receiver: ethers.zeroPadValue(isOnSepolia ? baseOFT : sepoliaOFT, 32),
      message: "0x0000000000000000000000000000000000000000000000000000000000000001", // minimal message
      options: ethers.concat([
        ethers.toBeHex(3, 2),
        ethers.toBeHex(200000, 16),
        ethers.toBeHex(0, 16),
      ]),
      payInLzToken: false
    };
    
    try {
      const quote = await endpointWithQuote.quote(testParams, localOFT);
      console.log("✅ Direct endpoint quote successful!");
      console.log("Fee:", ethers.formatEther(quote.nativeFee), "ETH");
    } catch (e) {
      console.log("❌ Direct endpoint quote failed:", e.message);
      console.log("\nThis suggests the pathway might not be configured on testnet");
    }
    
  } catch (error) {
    console.error("Configuration error:", error.message);
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });