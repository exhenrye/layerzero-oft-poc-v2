const { ethers } = require("hardhat");

async function main() {
  console.log("Validating DVN addresses with proper checksums...\n");
  
  // Fix the checksum issue by using getAddress
  const currentDVN = "0x8eebf8b423B73bFCa51a1Db4B7354AA0bFCA9193";
  const expectedDVN = ethers.getAddress("0x4f675c48fad936cb4c3ca07d7cbf421ceeae0c75"); // Fixed checksum
  
  console.log("Current DVN:", currentDVN);
  console.log("Expected DVN:", expectedDVN);
  
  // Check if both DVNs are actual contracts
  console.log("\n🔍 Checking if DVNs are valid contracts...");
  
  try {
    const currentDVNCode = await ethers.provider.getCode(currentDVN);
    const expectedDVNCode = await ethers.provider.getCode(expectedDVN);
    
    console.log("Current DVN has code:", currentDVNCode !== "0x", `(${currentDVNCode.length} bytes)`);
    console.log("Expected DVN has code:", expectedDVNCode !== "0x", `(${expectedDVNCode.length} bytes)`);
    
    if (currentDVNCode === "0x" && expectedDVNCode === "0x") {
      console.log("\n❌ BOTH DVNs are not contracts! This suggests an issue.");
    } else if (currentDVNCode !== "0x" && expectedDVNCode === "0x") {
      console.log("\n✅ Current DVN is valid, expected DVN doesn't exist");
      console.log("   This means our current config is actually correct!");
    } else if (currentDVNCode === "0x" && expectedDVNCode !== "0x") {
      console.log("\n✅ Expected DVN is valid, current DVN doesn't exist");
      console.log("   This confirms we need to update to the expected DVN");
    } else {
      console.log("\n✅ Both DVNs exist - they might serve different purposes");
    }
    
  } catch (e) {
    console.log("Error checking DVN code:", e.message);
  }
  
  // Let's also check what LayerZero's Simple Config tool expects
  console.log("\n🛠️ According to LayerZero Simple Config docs:");
  console.log("We should be able to use the @layerzerolabs/devtools to configure");
  console.log("This would handle DVN setup automatically");
  
  console.log("\n💡 Key insight:");
  console.log("If the current DVN is a valid contract, then the 'misconfiguration'");
  console.log("might not be the real issue. The problem might be elsewhere.");
  
  // Let's check one more thing - the actual error from our quote
  console.log("\n🔍 Let's revisit our actual error:");
  console.log("We get 'InvalidEndpointCall' when trying to quote/send");
  console.log("This error code suggests the endpoint rejects our call entirely");
  console.log("This might not be a DVN issue at all!");
  
  // Maybe the issue is simpler - let's check our contract has the right interface
  const sepoliaProxy = process.env.SEPOLIA_PROTOCOINEE_PROXY;
  const ProtoCoinEEOFT = await ethers.getContractFactory("ProtoCoinEEOFT");
  const contract = ProtoCoinEEOFT.attach(sepoliaProxy);
  
  try {
    // Check if our contract properly implements the required interface
    const version = await contract.oftVersion();
    console.log("\n✅ Contract implements oftVersion:", version);
    
    const endpoint = await contract.lzEndpoint();
    console.log("✅ Contract has endpoint:", endpoint);
    
    const delegate = await contract.delegate();
    console.log("✅ Contract has delegate:", delegate);
    
    // Maybe the issue is that we need to explicitly register with the endpoint?
    console.log("\n🤔 Theory: Maybe our contract needs to 'register' with the endpoint");
    console.log("Or maybe there's a specific handshake we're missing");
    
  } catch (e) {
    console.log("Error checking contract:", e.message);
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });