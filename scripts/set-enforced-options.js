const hre = require("hardhat");
const { ethers } = require("hardhat");

async function main() {
  console.log("\n=== Setting Enforced Options for MintBurnOFTAdapter ===\n");

  let adapterAddress, destEid;
  const SEND_MSG_TYPE = 1;
  const [signer] = await ethers.getSigners();

  if (hre.network.name === "sepolia") {
    adapterAddress = "0xA89BeF83EeE661077ce54E4a860dF946577B7098"; // v2
    destEid = 40245; // Base Sepolia
  } else if (hre.network.name === "base_sepolia") {
    adapterAddress = "0x38fc6F86b66713D068069D21932c2CC4644D8cdb"; // v2
    destEid = 40161; // Sepolia
  } else {
    console.error("Unknown network");
    process.exit(1);
  }

  console.log("Network:", hre.network.name);
  console.log("Adapter:", adapterAddress);
  console.log("Dest EID:", destEid);
  console.log("Signer:", signer.address);

  const adapter = await ethers.getContractAt("ProtoCoinEEMintBurnAdapter", adapterAddress);

  // Create enforced options - Type 3 with lzReceive option
  // Format: type (2 bytes) + optionType (2 bytes) + gas (16 bytes) + value (16 bytes)
  const enforcedOptions = ethers.concat([
    ethers.toBeHex(3, 2),          // options type 3
    ethers.toBeHex(1, 2),          // option type 1 (lzReceive)
    ethers.toBeHex(200000, 16),    // 200k gas for lzReceive
    ethers.toBeHex(0, 16),         // 0 native token drop
  ]);

  console.log("\nEnforced Options:", enforcedOptions);
  console.log("  Type: 3 (Executor Options)");
  console.log("  Option: 1 (lzReceive)");
  console.log("  Gas: 200,000");
  console.log("  Native Drop: 0");

  try {
    // Check current enforced options
    console.log("\nChecking current enforced options...");
    try {
      const currentOptions = await adapter.enforcedOptions(destEid, SEND_MSG_TYPE);
      console.log("Current:", currentOptions);

      if (currentOptions === "0x") {
        console.log("No options set, proceeding...");
      } else {
        console.log("Options already exist, will update...");
      }
    } catch (e) {
      console.log("Cannot read current options (may not be exposed), proceeding...");
    }

    // Set enforced options array
    const enforcedOptionsArray = [{
      eid: destEid,
      msgType: SEND_MSG_TYPE,
      options: enforcedOptions
    }];

    console.log("\nSetting enforced options...");
    const tx = await adapter.setEnforcedOptions(enforcedOptionsArray);
    console.log("Transaction hash:", tx.hash);
    await tx.wait();
    console.log("✅ Enforced options set!");

    // Test quote
    console.log("\nTesting quote with enforced options...");
    const sendParam = {
      dstEid: destEid,
      to: ethers.zeroPadValue(signer.address, 32),
      amountLD: ethers.parseEther("1"),
      minAmountLD: ethers.parseEther("1"),
      extraOptions: "0x",
      composeMsg: "0x",
      oftCmd: "0x"
    };

    try {
      const fee = await adapter.quoteSend(sendParam, false);
      console.log("✅ Quote successful!");
      console.log("Native fee:", ethers.formatEther(fee.nativeFee), "ETH");
    } catch (e) {
      console.log("❌ Quote failed:", e.message);
      if (e.data) console.log("Error data:", e.data);
    }

  } catch (error) {
    console.error("\n❌ Failed:");
    console.error(error.message);
    if (error.data) console.error("Error data:", error.data);
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });