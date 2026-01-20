const { ethers } = require("hardhat");

async function main() {
  console.log("Debugging quote issue...\n");
  
  const BASE_SEPOLIA_EID = 40245;
  
  const sepoliaProxy = process.env.SEPOLIA_PROTOCOINEE_PROXY;
  const baseSepoliaProxy = process.env.BASE_SEPOLIA_PROTOCOINEE_PROXY;
  
  const ProtoCoinEEOFT = await ethers.getContractFactory("ProtoCoinEEOFT");
  const contract = ProtoCoinEEOFT.attach(sepoliaProxy);
  
  // Check peer
  console.log("1. Checking peer configuration:");
  const peer = await contract.peers(BASE_SEPOLIA_EID);
  console.log("   Peer for EID", BASE_SEPOLIA_EID + ":", peer);
  console.log("   Is zero?", peer === "0x0000000000000000000000000000000000000000000000000000000000000000");
  
  // Check endpoint
  console.log("\n2. Checking endpoint:");
  const endpoint = await contract.lzEndpoint();
  console.log("   Endpoint:", endpoint);
  
  // Try a minimal send param
  console.log("\n3. Testing quoteSend with minimal params:");
  const sendParam = {
    dstEid: BASE_SEPOLIA_EID,
    to: ethers.zeroPadValue("0x2B6D3bdFFFf573956c611a1Fc98c80548EE10f20", 32),
    amountLD: ethers.parseEther("100"),
    minAmountLD: ethers.parseEther("100"),
    extraOptions: "0x",
    composeMsg: "0x",
    oftCmd: "0x"
  };
  
  console.log("   SendParam:", sendParam);
  
  try {
    const fee = await contract.quoteSend(sendParam, false);
    console.log("   ✅ Quote successful!");
    console.log("   Native fee:", ethers.formatEther(fee.nativeFee), "ETH");
    console.log("   LZ token fee:", fee.lzTokenFee.toString());
  } catch (e) {
    console.log("   ❌ Quote failed:", e.message);
    if (e.data) {
      console.log("   Error data:", e.data);
      
      // Decode the error
      try {
        const errorInterface = new ethers.Interface([
          "error NoPeer()",
          "error OnlyEndpoint()",
          "error InvalidEndpointCall()",
          "error SlippageExceeded(uint256,uint256)"
        ]);
        
        const decoded = errorInterface.parseError(e.data);
        console.log("   Decoded error:", decoded);
      } catch {
        console.log("   Could not decode error");
      }
    }
  }
  
  // Check if we're looking at the right EID
  console.log("\n4. Double-checking EID values:");
  console.log("   BASE_SEPOLIA_EID in script:", BASE_SEPOLIA_EID);
  console.log("   Expected Base Sepolia EID: 40245");
  
  // Try reading peers for different EIDs to debug
  console.log("\n5. Checking peers for various EIDs:");
  const eidsToCheck = [40161, 40245, 40231, 40232];
  for (const eid of eidsToCheck) {
    try {
      const peerForEid = await contract.peers(eid);
      if (peerForEid !== "0x0000000000000000000000000000000000000000000000000000000000000000") {
        console.log(`   EID ${eid}: ${peerForEid}`);
      }
    } catch {
      // Skip
    }
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });