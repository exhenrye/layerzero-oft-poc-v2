const hre = require("hardhat");
const { ethers } = require("hardhat");

async function main() {
  console.log("\n=== Setting Up DVN Configuration for Adapter ===\n");

  // Configuration
  const SEPOLIA_EID = 40161;
  const BASE_SEPOLIA_EID = 40245;
  const SEPOLIA_DVN = "0x8eebf8b423B73bFCa51a1Db4B7354AA0bFCA9193";
  const BASE_SEPOLIA_DVN = "0x6A02D83e8d433304bba74EF1c427913958187142";
  const EXECUTOR = "0x5Df3a1cEbBD9c8BA7F8dF51Fd632A9aef8308897";
  const LZ_ENDPOINT = "0x6EDCE65403992e310A62460808c4b910D972f10f";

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
  console.log("Local DVN:", localDvn);
  console.log("Executor:", EXECUTOR);
  console.log("Signer:", signer.address);

  const adapter = await ethers.getContractAt("ProtoCoinEEMintBurnAdapter", adapterAddress);

  // Get endpoint
  const endpoint = await ethers.getContractAt(
    [
      "function getSendLibrary(address sender, uint32 dstEid) view returns (address)",
      "function defaultSendLibrary(uint32 eid) view returns (address)"
    ],
    LZ_ENDPOINT
  );

  console.log("\n--- Checking Send Library ---");
  let sendLib = await endpoint.getSendLibrary(adapterAddress, remoteEid);
  console.log("Adapter's Send Library:", sendLib);

  if (sendLib === ethers.ZeroAddress) {
    console.log("No custom send library, checking default...");
    sendLib = await endpoint.defaultSendLibrary(remoteEid);
    console.log("Default Send Library:", sendLib);
  }

  if (sendLib === ethers.ZeroAddress) {
    console.log("\n❌ No send library available for this pathway");
    console.log("This confirms the Sepolia ↔ Base Sepolia testnet pathway is not initialized");
    return;
  }

  // Configure through the adapter's setConfig method
  console.log("\n--- Configuring via Adapter ---");

  // SetConfigParam struct for ULN config
  // Config type 2 = ULN Config
  const CONFIG_TYPE_ULN = 2;

  // Encode ULN config: confirmations, requiredDVNCount, optionalDVNCount, optionalDVNThreshold, requiredDVNs[], optionalDVNs[]
  const ulnConfig = ethers.AbiCoder.defaultAbiCoder().encode(
    ["uint64", "uint8", "uint8", "uint8", "address[]", "address[]"],
    [
      1, // confirmations
      1, // requiredDVNCount
      0, // optionalDVNCount
      0, // optionalDVNThreshold
      [localDvn], // requiredDVNs
      [] // optionalDVNs
    ]
  );

  const setConfigParam = {
    eid: remoteEid,
    configType: CONFIG_TYPE_ULN,
    config: ulnConfig
  };

  console.log("Setting ULN config...");
  console.log("  EID:", remoteEid);
  console.log("  DVN:", localDvn);
  console.log("  Confirmations: 1");

  try {
    const tx = await adapter.setConfig(sendLib, [setConfigParam]);
    console.log("Transaction hash:", tx.hash);
    await tx.wait();
    console.log("✅ ULN Config set!");
  } catch (error) {
    console.log("❌ Failed to set ULN config:", error.message);

    // Try alternative: Set executor config
    console.log("\n--- Trying Executor Config ---");
    const CONFIG_TYPE_EXECUTOR = 1;

    const executorConfig = ethers.AbiCoder.defaultAbiCoder().encode(
      ["uint32", "address"],
      [10000, EXECUTOR] // maxMessageSize, executor
    );

    const executorConfigParam = {
      eid: remoteEid,
      configType: CONFIG_TYPE_EXECUTOR,
      config: executorConfig
    };

    try {
      const tx2 = await adapter.setConfig(sendLib, [executorConfigParam]);
      console.log("Transaction hash:", tx2.hash);
      await tx2.wait();
      console.log("✅ Executor Config set!");
    } catch (e2) {
      console.log("❌ Failed to set executor config:", e2.message);
    }
  }

  // Test quote after configuration
  console.log("\n--- Testing Quote ---");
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
    if (e.data) {
      console.log("Error data:", e.data);
    }
  }

  console.log("\n=== Setup Complete ===");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
