const { ethers } = require("hardhat");

async function main() {
  console.log("Validating current DVN configuration...\n");
  
  // Let's check if the "incorrect" DVN is actually working
  const currentDVN = "0x8eebf8b423B73bFCa51a1Db4B7354AA0bFCA9193";
  const expectedDVN = "0x4f675C48FaD936cb4C3Ca07D7CBf421ceeae0c75";
  
  console.log("Current DVN:", currentDVN);
  console.log("Expected DVN:", expectedDVN);
  
  // Check if both DVNs are actual contracts
  console.log("\n🔍 Checking if DVNs are valid contracts...");
  
  try {
    const currentDVNCode = await ethers.provider.getCode(currentDVN);
    const expectedDVNCode = await ethers.provider.getCode(expectedDVN);
    
    console.log("Current DVN has code:", currentDVNCode !== "0x");
    console.log("Expected DVN has code:", expectedDVNCode !== "0x");
    
    if (currentDVNCode !== "0x") {
      console.log("✅ Current DVN is a valid contract");
    } else {
      console.log("❌ Current DVN is not a contract");
    }
    
    if (expectedDVNCode !== "0x") {
      console.log("✅ Expected DVN is a valid contract");
    } else {
      console.log("❌ Expected DVN is not a contract");
    }
    
  } catch (e) {
    console.log("Error checking DVN code:", e.message);
  }
  
  console.log("\n🤔 Questions to consider:");
  console.log("1. Maybe the current DVN is correct and the docs are outdated?");
  console.log("2. Maybe both DVNs are valid but serve different purposes?");
  console.log("3. Maybe the issue isn't the DVN at all?");
  
  console.log("\n💡 Let's check what the Simple Config tool would do...");
  console.log("According to the LayerZero docs, we should be able to use:");
  console.log("npx @layerzerolabs/devtools config <network> --config <config-file>");
  
  console.log("\n🎯 Alternative theory:");
  console.log("What if our implementation is missing something else entirely?");
  console.log("- Maybe we need to register with the endpoint differently?");
  console.log("- Maybe there's an initialization step we missed?");
  console.log("- Maybe the testnet is just temporarily down?");
  
  // Let's try a different approach - check if ANY OFT works on this pathway
  console.log("\n📊 Reality check:");
  console.log("If the DVN was truly broken, wouldn't ALL Sepolia <-> Base transfers fail?");
  console.log("Maybe the issue is specific to our implementation...");
  
  // Check the endpoint state more thoroughly
  const endpoint = await ethers.getContractAt(
    [
      "function nativeToken() view returns (address)",
      "function lzToken() view returns (address)"
    ],
    "0x6EDCE65403992e310A62460808c4b910D972f10f"
  );
  
  try {
    const nativeToken = await endpoint.nativeToken();
    const lzToken = await endpoint.lzToken();
    console.log("\n📡 Endpoint info:");
    console.log("Native token:", nativeToken);
    console.log("LZ token:", lzToken);
    console.log("This confirms the endpoint is responsive");
  } catch (e) {
    console.log("Could not read endpoint info:", e.message);
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });