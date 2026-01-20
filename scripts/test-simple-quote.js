const { ethers } = require("hardhat");

async function main() {
  console.log("Testing simplest possible quote...\n");
  
  const sepoliaProxy = process.env.SEPOLIA_PROTOCOINEE_PROXY;
  const baseProxy = process.env.BASE_SEPOLIA_PROTOCOINEE_PROXY;
  
  // Get the endpoint contract with minimal ABI
  const endpoint = await ethers.getContractAt(
    [
      "function quote(tuple(uint32 dstEid, bytes32 receiver, bytes message, bytes options, bool payInLzToken) params, address sender) view returns (tuple(uint256 nativeFee, uint256 lzTokenFee) fee)",
      "function send(tuple(uint32 dstEid, bytes32 receiver, bytes message, bytes options, bool payInLzToken) params, address refundAddress) payable returns (tuple(bytes32 guid, uint256 nonce, tuple(uint256 nativeFee, uint256 lzTokenFee) fee))",
      "function setDelegate(address delegate) external"
    ],
    "0x6EDCE65403992e310A62460808c4b910D972f10f"
  );
  
  // Try the absolute minimum message
  const params = {
    dstEid: 40245,
    receiver: ethers.zeroPadValue(baseProxy, 32),
    message: "0x00", // Minimal message
    options: ethers.concat([
      "0x0003",  // Type 3
      ethers.zeroPadValue(ethers.toBeHex(200000), 16),  // Gas
      ethers.zeroPadValue(ethers.toBeHex(0), 16),  // Value
    ]),
    payInLzToken: false
  };
  
  console.log("Params:", params);
  
  try {
    console.log("\n1. Testing quote from our OFT address...");
    const quote1 = await endpoint.quote(params, sepoliaProxy);
    console.log("✅ Quote successful!");
    console.log("Fee:", ethers.formatEther(quote1.nativeFee), "ETH");
  } catch (e) {
    console.log("❌ Quote failed:", e.message);
    
    // Try from deployer address
    console.log("\n2. Testing quote from deployer address...");
    try {
      const [deployer] = await ethers.getSigners();
      const quote2 = await endpoint.quote(params, deployer.address);
      console.log("✅ Quote from deployer successful!");
      console.log("Fee:", ethers.formatEther(quote2.nativeFee), "ETH");
      console.log("\nThis suggests the endpoint doesn't recognize our OFT as valid");
    } catch (e2) {
      console.log("❌ Quote from deployer also failed:", e2.message);
      
      // Try different destination
      console.log("\n3. Testing quote to Arbitrum instead...");
      params.dstEid = 40231; // Arbitrum Sepolia
      try {
        const quote3 = await endpoint.quote(params, sepoliaProxy);
        console.log("✅ Quote to Arbitrum successful!");
        console.log("This suggests Sepolia <-> Base path might be down");
      } catch (e3) {
        console.log("❌ Quote to Arbitrum also failed");
        console.log("This suggests a broader configuration issue");
      }
    }
  }
  
  console.log("\n📊 Summary:");
  console.log("If quote works from deployer but not OFT: Registration issue");
  console.log("If quote fails from both: Path configuration issue");
  console.log("If quote works to other chains: Specific path issue");
  
  // One final check - maybe we need to call the endpoint from our contract
  console.log("\n🔧 Potential fix:");
  console.log("Our OFT contract might need to call endpoint.setDelegate(address(this))");
  console.log("This would register it as a valid OApp with the endpoint");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });