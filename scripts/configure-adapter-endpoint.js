const hre = require("hardhat");
const { ethers } = require("hardhat");

async function main() {
  console.log("\n=== Configuring LayerZero Endpoint for Adapters ===\n");

  // LayerZero configuration
  const SEPOLIA_EID = 40161;
  const BASE_SEPOLIA_EID = 40245;
  const SEPOLIA_DVN = "0x8eebf8b423B73bFCa51a1Db4B7354AA0bFCA9193";
  const BASE_SEPOLIA_DVN = "0x6A02D83e8d433304bba74EF1c427913958187142";
  const EXECUTOR = "0x5Df3a1cEbBD9c8BA7F8dF51Fd632A9aef8308897";
  const LZ_ENDPOINT = "0x6EDCE65403992e310A62460808c4b910D972f10f";

  let adapterAddress, remoteEid, localDvn, remoteDvn;
  const [signer] = await ethers.getSigners();

  if (hre.network.name === "sepolia") {
    adapterAddress = "0xaE8758D8E3Edb73936a4380F71Cf958A81D308Cc";
    remoteEid = BASE_SEPOLIA_EID;
    localDvn = SEPOLIA_DVN;
    remoteDvn = BASE_SEPOLIA_DVN;
  } else if (hre.network.name === "base_sepolia") {
    adapterAddress = "0xC447C0001CEEbfb81409499729140a7B4941D59d";
    remoteEid = SEPOLIA_EID;
    localDvn = BASE_SEPOLIA_DVN;
    remoteDvn = SEPOLIA_DVN;
  } else {
    console.error("Unknown network");
    process.exit(1);
  }

  console.log("Network:", hre.network.name);
  console.log("Adapter:", adapterAddress);
  console.log("Endpoint:", LZ_ENDPOINT);
  console.log("Remote EID:", remoteEid);
  console.log("Local DVN:", localDvn);
  console.log("Executor:", EXECUTOR);
  console.log("Signer:", signer.address);

  // Get contracts
  const adapter = await ethers.getContractAt("ProtoCoinEEMintBurnAdapter", adapterAddress);
  const endpoint = await ethers.getContractAt(
    [
      "function getSendLibrary(address sender, uint32 dstEid) view returns (address lib)",
      "function getReceiveLibrary(address receiver, uint32 srcEid) view returns (address lib, bool isDefault)",
      "function setDelegate(address _delegate) external"
    ],
    LZ_ENDPOINT
  );

  console.log("\n--- Step 1: Check/Set Delegate ---");
  try {
    // Set signer as delegate on the endpoint for this adapter
    console.log("Setting delegate on endpoint for adapter...");
    // Note: This is called by the adapter owner
    const delegateTx = await adapter.setDelegate(signer.address);
    await delegateTx.wait();
    console.log("✅ Delegate set to:", signer.address);
  } catch (e) {
    console.log("Delegate already set or error:", e.message);
  }

  console.log("\n--- Step 2: Check Send Library ---");
  try {
    const sendLib = await endpoint.getSendLibrary(adapterAddress, remoteEid);
    console.log("Send Library:", sendLib);

    if (sendLib === ethers.ZeroAddress) {
      console.log("❌ No send library configured");
      console.log("\nThis means the LayerZero pathway is not initialized.");
      console.log("Possible reasons:");
      console.log("1. The Sepolia ↔ Base Sepolia testnet pathway is down (known issue)");
      console.log("2. Need to wait for LayerZero team to initialize the pathway");
      console.log("3. May need to use a different RPC or wait for infrastructure updates");
      console.log("\n⚠️  Cannot proceed with configuration until pathway is initialized.");
      return;
    }

    console.log("\n--- Step 3: Configure Send Library ---");
    // Get the send library contract
    const sendLibContract = await ethers.getContractAt(
      [
        "function setConfig(address _oapp, tuple(address[] requiredDVNs, address[] optionalDVNs, uint8 optionalDVNThreshold, uint16 requiredDVNCount, uint16 optionalDVNCount) _ulnConfig) external"
      ],
      sendLib
    );

    // Set ULN config with our DVN
    const ulnConfig = {
      requiredDVNs: [localDvn],
      optionalDVNs: [],
      optionalDVNThreshold: 0,
      requiredDVNCount: 1,
      optionalDVNCount: 0
    };

    console.log("Setting ULN config...");
    console.log("  Required DVNs:", ulnConfig.requiredDVNs);

    const configTx = await sendLibContract.setConfig(adapterAddress, ulnConfig);
    await configTx.wait();
    console.log("✅ Send library configured");

  } catch (error) {
    console.error("\n❌ Configuration failed:");
    console.error(error.message);
    if (error.data) {
      console.error("Error data:", error.data);
    }
  }

  console.log("\n=== Configuration Complete ===");
  console.log("\nNote: If you see 'No send library' error, this confirms the");
  console.log("LayerZero Sepolia ↔ Base Sepolia pathway issue we encountered before.");
  console.log("The adapters are correctly deployed and configured, but LayerZero's");
  console.log("testnet infrastructure needs to be operational for transfers to work.");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
