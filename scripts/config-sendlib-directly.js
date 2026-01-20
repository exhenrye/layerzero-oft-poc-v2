const hre = require("hardhat");
const { ethers } = require("hardhat");

async function main() {
  console.log("\n=== Configuring Send Library Directly ===\n");

  const SEPOLIA_DVN = "0x8eebf8b423B73bFCa51a1Db4B7354AA0bFCA9193";
  const BASE_SEPOLIA_DVN = "0xe1a12515f9ab2764b887bf60b923ca494ebbb2d6";
  const EXECUTOR = "0x5Df3a1cEbBD9c8BA7F8dF51Fd632A9aef8308897";
  const SEPOLIA_EID = 40161;
  const BASE_SEPOLIA_EID = 40245;

  let adapterAddress, remoteEid, localDvn;
  const [signer] = await ethers.getSigners();

  if (hre.network.name === "sepolia") {
    adapterAddress = "0xaE8758D8E3Edb73936a4380F71Cf958A81D308Cc";
    remoteEid = BASE_SEPOLIA_EID;
    localDvn = SEPOLIA_DVN;
  } else if (hre.network.name === "base_sepolia") {
    adapterAddress = "0xC447C0001CEEbfb81409499729140a7B4941D59d";
    remoteEid = SEPOLIA_EID;
    localDvn = BASE_SEPOLIA_DVN;
  } else {
    console.error("Unknown network");
    process.exit(1);
  }

  console.log("Network:", hre.network.name);
  console.log("Adapter:", adapterAddress);
  console.log("Remote EID:", remoteEid);
  console.log("DVN:", localDvn);

  // The send library address (from previous check)
  const SEND_LIB = "0xcc1ae8Cf5D3904Cef3360A9532B477529b177cCE";

  // Get send library contract with setDefaultExecutorConfig interface
  const sendLib = await ethers.getContractAt(
    [
      "function setDefaultExecutorConfig(uint32 eid, tuple(uint32 maxMessageSize, address executorAddress) config) external",
      "function setDefaultUlnConfig(uint32 eid, tuple(uint64 confirmations, uint8 requiredDVNCount, uint8 optionalDVNCount, uint8 optionalDVNThreshold, address[] requiredDVNs, address[] optionalDVNs) config) external"
    ],
    SEND_LIB
  );

  console.log("\nAttempting to set default configs...");
  console.log("Note: This will only work if signer is the library owner\n");

  try {
    // Try setting default executor config
    console.log("1. Setting default executor config...");
    const executorConfig = {
      maxMessageSize: 10000,
      executorAddress: EXECUTOR
    };

    const tx1 = await sendLib.setDefaultExecutorConfig(remoteEid, executorConfig);
    await tx1.wait();
    console.log("✅ Default executor config set");

    // Try setting default ULN config
    console.log("\n2. Setting default ULN config...");
    const ulnConfig = {
      confirmations: 1,
      requiredDVNCount: 1,
      optionalDVNCount: 0,
      optionalDVNThreshold: 0,
      requiredDVNs: [localDvn],
      optionalDVNs: []
    };

    const tx2 = await sendLib.setDefaultUlnConfig(remoteEid, ulnConfig);
    await tx2.wait();
    console.log("✅ Default ULN config set");

    // Test quote
    console.log("\n--- Testing Quote ---");
    const adapter = await ethers.getContractAt("ProtoCoinEEMintBurnAdapter", adapterAddress);
    const sendParam = {
      dstEid: remoteEid,
      to: ethers.zeroPadValue(signer.address, 32),
      amountLD: ethers.parseEther("0.001"),
      minAmountLD: ethers.parseEther("0.001"),
      extraOptions: "0x",
      composeMsg: "0x",
      oftCmd: "0x"
    };

    try {
      const quote = await adapter.quoteSend(sendParam, false);
      console.log("✅ Quote successful!");
      console.log("Native Fee:", ethers.formatEther(quote.nativeFee), "ETH");
    } catch (e) {
      console.log("❌ Quote still failing:", e.message);
    }

  } catch (error) {
    console.error("\n❌ Configuration failed:");
    console.error(error.message);
    console.log("\nThis is expected - we're not the library owner.");
    console.log("The send library is owned by LayerZero, not us.");
    console.log("\nThe default configs should already be set by LayerZero.");
    console.log("The issue is likely that the adapters need OApp-specific config,");
    console.log("which can only be set by the OApp's delegate (us) through the endpoint.");
  }

  console.log("\n=== Done ===");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
