const { ethers } = require("hardhat");

async function main() {
  console.log("Testing LayerZero endpoint quote directly...\n");
  
  const BASE_SEPOLIA_EID = 40245;
  const LZ_ENDPOINT = "0x6EDCE65403992e310A62460808c4b910D972f10f";
  
  const sepoliaProxy = process.env.SEPOLIA_PROTOCOINEE_PROXY;
  const baseSepoliaProxy = process.env.BASE_SEPOLIA_PROTOCOINEE_PROXY;
  
  // Get endpoint contract
  const endpoint = await ethers.getContractAt(
    [
      "function quote(tuple(uint32 dstEid, bytes32 receiver, bytes message, bytes options, bool payInLzToken) _params, address _sender) view returns (tuple(uint256 nativeFee, uint256 lzTokenFee))"
    ],
    LZ_ENDPOINT
  );
  
  // Prepare message (simplified)
  const to = ethers.zeroPadValue("0x2B6D3bdFFFf573956c611a1Fc98c80548EE10f20", 32);
  const amountSD = 100000000; // 100 tokens in shared decimals (6)
  const message = ethers.concat([to, ethers.toBeHex(amountSD, 8)]);
  
  // Prepare parameters
  const peer = ethers.zeroPadValue(baseSepoliaProxy.toLowerCase(), 32);
  console.log("Using peer:", peer);
  
  const params = {
    dstEid: BASE_SEPOLIA_EID,
    receiver: peer,
    message: message,
    options: "0x", // No options
    payInLzToken: false
  };
  
  console.log("Parameters:", params);
  
  try {
    const quote = await endpoint.quote(params, sepoliaProxy);
    console.log("\n✅ Quote successful!");
    console.log("Native fee:", ethers.formatEther(quote.nativeFee), "ETH");
    console.log("LZ token fee:", quote.lzTokenFee.toString());
  } catch (e) {
    console.log("\n❌ Quote failed:", e.message);
    console.log("This suggests the issue is at the LayerZero endpoint level");
    
    // Try with options
    console.log("\nTrying with default options...");
    const optionsType3 = ethers.concat([
      ethers.toBeHex(3, 2), // options type 3
      ethers.toBeHex(200000, 16), // gas limit for destination
      ethers.toBeHex(0, 16), // native for destination
    ]);
    
    params.options = optionsType3;
    
    try {
      const quote2 = await endpoint.quote(params, sepoliaProxy);
      console.log("\n✅ Quote with options successful!");
      console.log("Native fee:", ethers.formatEther(quote2.nativeFee), "ETH");
    } catch (e2) {
      console.log("\n❌ Quote with options also failed:", e2.message);
    }
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });