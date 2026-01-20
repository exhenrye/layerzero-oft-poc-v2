const { ethers } = require("hardhat");

async function main() {
  console.log("Debugging the InvalidEndpointCall error...\n");
  
  // Let's trace exactly what happens when we call quoteSend
  const sepoliaProxy = process.env.SEPOLIA_PROTOCOINEE_PROXY;
  const ProtoCoinEEOFT = await ethers.getContractFactory("ProtoCoinEEOFT");
  const contract = ProtoCoinEEOFT.attach(sepoliaProxy);
  
  const sendParam = {
    dstEid: 40245,
    to: ethers.zeroPadValue("0x2B6D3bdFFFf573956c611a1Fc98c80548EE10f20", 32),
    amountLD: ethers.parseEther("1"),
    minAmountLD: ethers.parseEther("1"),
    extraOptions: "0x",
    composeMsg: "0x",
    oftCmd: "0x"
  };
  
  console.log("🔍 Step by step debugging:");
  
  // Step 1: Check if _buildMsgAndOptions works
  console.log("\n1. Testing _buildMsgAndOptions logic...");
  try {
    // We can't call internal functions directly, but we can simulate the logic
    const amountSD = ethers.getBigInt(sendParam.amountLD) / ethers.getBigInt("1000000000000"); // Convert to shared decimals
    const message = ethers.concat([sendParam.to, ethers.toBeHex(amountSD, 8)]);
    console.log("✅ Message built successfully:", message);
  } catch (e) {
    console.log("❌ Message building failed:", e.message);
    return;
  }
  
  // Step 2: Check if the peer exists
  console.log("\n2. Checking peer configuration...");
  try {
    const peer = await contract.peers(sendParam.dstEid);
    console.log("✅ Peer exists:", peer);
    if (peer === "0x0000000000000000000000000000000000000000000000000000000000000000") {
      console.log("❌ ERROR: Peer is zero! This would cause NoPeer error");
      return;
    }
  } catch (e) {
    console.log("❌ Could not read peer:", e.message);
    return;
  }
  
  // Step 3: Check enforced options
  console.log("\n3. Checking enforced options...");
  try {
    const enforcedOptions = await contract.enforcedOptions(sendParam.dstEid, 1); // SEND message type
    console.log("✅ Enforced options:", enforcedOptions);
  } catch (e) {
    console.log("❌ Could not read enforced options:", e.message);
  }
  
  // Step 4: Try to call the endpoint directly with our parameters
  console.log("\n4. Testing direct endpoint call...");
  const endpoint = await ethers.getContractAt(
    [
      "function quote(tuple(uint32 dstEid, bytes32 receiver, bytes message, bytes options, bool payInLzToken) params, address sender) view returns (tuple(uint256 nativeFee, uint256 lzTokenFee) fee)"
    ],
    "0x6EDCE65403992e310A62460808c4b910D972f10f"
  );
  
  try {
    const peer = await contract.peers(sendParam.dstEid);
    const amountSD = ethers.getBigInt(sendParam.amountLD) / ethers.getBigInt("1000000000000");
    const message = ethers.concat([sendParam.to, ethers.toBeHex(amountSD, 8)]);
    
    const endpointParams = {
      dstEid: sendParam.dstEid,
      receiver: peer,
      message: message,
      options: sendParam.extraOptions || "0x",
      payInLzToken: false
    };
    
    console.log("Endpoint params:", endpointParams);
    
    // Try as our contract
    const quote = await endpoint.quote(endpointParams, sepoliaProxy);
    console.log("✅ Direct endpoint call succeeded!");
    console.log("Fee:", ethers.formatEther(quote.nativeFee), "ETH");
    
    console.log("\n🎉 BREAKTHROUGH!");
    console.log("The endpoint call works! The issue must be in our contract's quoteSend function");
    
  } catch (e) {
    console.log("❌ Direct endpoint call failed:", e.message);
    
    if (e.message.includes("execution reverted")) {
      console.log("\n🤔 The endpoint itself is rejecting the call");
      console.log("This could be due to:");
      console.log("- Invalid message format");
      console.log("- Invalid options format");
      console.log("- Pathway not configured");
      console.log("- DVN/Executor issues");
    }
  }
  
  console.log("\n💡 Next debugging steps:");
  console.log("If direct endpoint works but contract quoteSend fails:");
  console.log("- Check the _buildMsgAndOptions implementation");
  console.log("- Check if there's a modifier blocking the call");
  console.log("- Check if the contract is properly registered");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });