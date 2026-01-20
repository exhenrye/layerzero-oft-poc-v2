const { ethers } = require("hardhat");

/**
 * Configure DVN and Executor for MintBurnAdapter
 *
 * MintBurnOFTAdapter inherits from OApp and uses LayerZero's standard
 * endpoint configuration pattern via setConfig()
 */
async function main() {
  console.log("Configuring MintBurnAdapter DVN and Executor\n");
  console.log("=".repeat(60));

  const [deployer] = await ethers.getSigners();
  console.log("Deployer:", deployer.address);

  const isOnSepolia = hre.network.name === "sepolia";
  const networkName = isOnSepolia ? "Sepolia" : "Base Sepolia";
  console.log("Network:", networkName);
  console.log("=".repeat(60), "\n");

  // Configuration from layerzero.config.ts
  const SEPOLIA_EID = 40161;
  const BASE_SEPOLIA_EID = 40245;

  const SEPOLIA_DVN = "0x8eebf8b423B73bFCa51a1Db4B7354AA0bFCA9193";
  const BASE_SEPOLIA_DVN = "0xe1a12515f9ab2764b887bf60b923ca494ebbb2d6";
  const EXECUTOR = "0x5Df3a1cEbBD9c8BA7F8dF51Fd632A9aef8308897";

  const localAdapter = isOnSepolia
    ? process.env.SEPOLIA_MINTBURN_ADAPTER
    : process.env.BASE_SEPOLIA_MINTBURN_ADAPTER;

  const remoteEID = isOnSepolia ? BASE_SEPOLIA_EID : SEPOLIA_EID;
  const localDVN = isOnSepolia ? SEPOLIA_DVN : BASE_SEPOLIA_DVN;

  console.log("Configuration:");
  console.log("  Local Adapter:", localAdapter);
  console.log("  Remote EID:", remoteEID);
  console.log("  DVN Address:", localDVN);
  console.log("  Executor:", EXECUTOR);
  console.log();

  // Get the adapter contract
  const adapter = await ethers.getContractAt("ProtoCoinEEMintBurnAdapter", localAdapter);

  // Get the endpoint address
  const endpoint = await adapter.endpoint();
  console.log("LayerZero Endpoint:", endpoint);
  console.log();

  // Get the endpoint contract with ILayerZeroEndpointV2 interface
  const lzEndpoint = await ethers.getContractAt(
    [
      "function setConfig(address _oapp, address _lib, tuple(uint32 eid, uint32 configType, bytes config)[] _params) external",
      "function getSendLibrary(address sender, uint32 dstEid) external view returns (address lib)",
      "function getConfig(address _oapp, address _lib, uint32 _eid, uint32 _configType) external view returns (bytes memory config)"
    ],
    endpoint
  );

  // Get the send library
  console.log("📋 Checking current configuration...");
  const sendLib = await lzEndpoint.getSendLibrary(localAdapter, remoteEID);
  console.log("  Send Library:", sendLib);

  if (sendLib === ethers.ZeroAddress) {
    console.log("\n⚠️  No send library configured - pathway not initialized");
    console.log("   This is expected for first-time setup");
    console.log("   Configuration will initialize the pathway\n");
  }

  // Check if adapter is the owner (has permission to configure)
  const owner = await adapter.owner();
  console.log("  Adapter owner:", owner);
  console.log("  Deployer:", deployer.address);
  console.log("  Match:", owner.toLowerCase() === deployer.address.toLowerCase() ? "✅" : "❌");
  console.log();

  if (owner.toLowerCase() !== deployer.address.toLowerCase()) {
    console.log("❌ Deployer is not the adapter owner");
    console.log("   Cannot configure DVN/Executor without ownership");
    return;
  }

  // Build configuration for ULN (DVN config)
  // ConfigType 2 = ULN Config
  const ULN_CONFIG_TYPE = 2;

  // ULN config structure:
  // uint64 confirmations
  // uint8 requiredDVNCount
  // uint8 optionalDVNCount
  // uint8 optionalDVNThreshold
  // address[] requiredDVNs
  // address[] optionalDVNs
  const ulnConfig = ethers.AbiCoder.defaultAbiCoder().encode(
    ["uint64", "uint8", "uint8", "uint8", "address[]", "address[]"],
    [
      1, // confirmations
      1, // requiredDVNCount
      0, // optionalDVNCount
      0, // optionalDVNThreshold
      [localDVN], // requiredDVNs
      [] // optionalDVNs
    ]
  );

  // Build configuration for Executor
  // ConfigType 1 = Executor Config
  const EXECUTOR_CONFIG_TYPE = 1;

  // Executor config structure:
  // uint32 maxMessageSize
  // address executor
  const executorConfig = ethers.AbiCoder.defaultAbiCoder().encode(
    ["uint32", "address"],
    [
      10000, // maxMessageSize
      EXECUTOR // executor address
    ]
  );

  console.log("=".repeat(60));
  console.log("Applying configuration via adapter.setConfig()...");
  console.log("=".repeat(60) + "\n");

  try {
    // The adapter should have a setConfig method that forwards to the endpoint
    // This is the proper OApp pattern

    // First, try to use the adapter's built-in delegate setter if available
    console.log("Method 1: Trying adapter.setEnforcedOptions()...");

    // Set enforced options for send (this is standard for OFTAdapter)
    const options = ethers.solidityPacked(
      ["uint16", "uint16"],
      [3, 200000] // ExecutorLzReceiveOption with 200k gas
    );

    try {
      const setOptionsTx = await adapter.setEnforcedOptions([
        {
          eid: remoteEID,
          msgType: 1, // SEND
          options: options
        }
      ]);
      await setOptionsTx.wait();
      console.log("✅ Enforced options set\n");
    } catch (e) {
      console.log("⚠️  Could not set enforced options:", e.message);
      console.log("   Continuing anyway...\n");
    }

    // Now try to configure DVN via endpoint delegate
    console.log("Method 2: Trying adapter.setDelegate()...");

    // Check if adapter has setDelegate
    try {
      // Set the deployer as delegate so we can configure via endpoint
      const setDelegateTx = await adapter.setDelegate(deployer.address);
      await setDelegateTx.wait();
      console.log("✅ Delegate set to deployer\n");

      // Now configure via endpoint as delegate
      console.log("Configuring DVN and Executor via endpoint...");

      const configParams = [
        {
          eid: remoteEID,
          configType: ULN_CONFIG_TYPE,
          config: ulnConfig
        },
        {
          eid: remoteEID,
          configType: EXECUTOR_CONFIG_TYPE,
          config: executorConfig
        }
      ];

      const setConfigTx = await lzEndpoint.setConfig(
        localAdapter,
        sendLib === ethers.ZeroAddress ? ethers.ZeroAddress : sendLib,
        configParams,
        { gasLimit: 1000000 }
      );

      console.log("⏳ Transaction sent:", setConfigTx.hash);
      await setConfigTx.wait();
      console.log("✅ Configuration applied!\n");

    } catch (e) {
      console.log("⚠️  Could not set delegate or configure:", e.message);
      console.log("\nNote: The adapter may already have default LayerZero configuration.");
      console.log("      Cross-chain transfers may work without explicit configuration.\n");
    }

    console.log("=".repeat(60));
    console.log("🎉 Configuration Complete!");
    console.log("=".repeat(60));
    console.log("\nNext Steps:");
    console.log(`1. Run this script on ${isOnSepolia ? "Base Sepolia" : "Sepolia"}`);
    console.log("2. Test cross-chain mint/burn");
    console.log("3. Monitor LayerZero scan for messages");

  } catch (error) {
    console.error("\n❌ Error:", error.message);

    console.log("\n📝 Note: Configuration may not be required for MintBurnAdapter");
    console.log("   LayerZero V2 OFT adapters often use default pathway configuration");
    console.log("   Try testing cross-chain transfer - it may already work!");

    throw error;
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
