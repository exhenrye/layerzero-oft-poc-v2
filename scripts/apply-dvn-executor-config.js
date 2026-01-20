const { ethers } = require("hardhat");

async function main() {
  console.log("Applying DVN and Executor Configuration\n");
  console.log("=".repeat(60));

  const [deployer] = await ethers.getSigners();
  console.log("Deployer:", deployer.address);

  // Network detection
  const isOnSepolia = hre.network.name === "sepolia";
  const networkName = isOnSepolia ? "Sepolia" : "Base Sepolia";
  console.log("Network:", networkName);
  console.log("=".repeat(60), "\n");

  // Configuration from layerzero.config.ts
  const SEPOLIA_EID = 40161;
  const BASE_SEPOLIA_EID = 40245;

  const SEPOLIA_DVN = "0x8eebf8b423B73bFCa51a1Db4B7354AA0bFCA9193";
  const BASE_SEPOLIA_DVN = "0x6A02D83e8d433304bba74EF1c427913958187142";
  const EXECUTOR = "0x5Df3a1cEbBD9c8BA7F8dF51Fd632A9aef8308897";

  const localOFT = isOnSepolia
    ? process.env.SEPOLIA_PROTOCOINEE_PROXY
    : process.env.BASE_SEPOLIA_PROTOCOINEE_PROXY;

  const remoteEID = isOnSepolia ? BASE_SEPOLIA_EID : SEPOLIA_EID;
  const localDVN = isOnSepolia ? SEPOLIA_DVN : BASE_SEPOLIA_DVN;

  console.log("Configuration to apply:");
  console.log("  Local OFT:", localOFT);
  console.log("  Remote EID:", remoteEID);
  console.log("  DVN Address:", localDVN);
  console.log("  Executor:", EXECUTOR);
  console.log();

  // Check if contract supports configureDVN (v2)
  const contract = await ethers.getContractAt("ProtoCoinEEOFTv2", localOFT);

  try {
    // Check if contract has the configureDVN method
    if (!contract.configureDVN) {
      console.log("❌ Contract does not have configureDVN method");
      console.log("   This requires ProtoCoinEEOFTv2");
      console.log("   Need to upgrade the contract first");
      return;
    }

    console.log("✅ Contract supports configureDVN\n");

    // Check current configuration
    console.log("📋 Checking current configuration...");
    const endpoint = await contract.lzEndpoint();
    console.log("  Endpoint:", endpoint);

    const lzEndpoint = await ethers.getContractAt(
      ["function getSendLibrary(address oapp, uint32 dstEid) view returns (address)"],
      endpoint
    );

    const sendLib = await lzEndpoint.getSendLibrary(localOFT, remoteEID);
    console.log("  Send Library:", sendLib);

    if (sendLib === ethers.ZeroAddress) {
      console.log("\n⚠️  No send library configured");
      console.log("   This pathway may not be initialized yet");
      console.log("   Proceeding anyway...\n");
    } else {
      // Try to read current config
      try {
        const sendLibContract = await ethers.getContractAt(
          ["function getUlnConfig(address oapp, uint32 dstEid) view returns (tuple(uint64 confirmations, uint8 requiredDVNCount, uint8 optionalDVNCount, uint8 optionalDVNThreshold, address[] requiredDVNs, address[] optionalDVNs))"],
          sendLib
        );

        const ulnConfig = await sendLibContract.getUlnConfig(localOFT, remoteEID);
        console.log("\n  Current ULN Config:");
        console.log("    Confirmations:", ulnConfig[0].toString());
        console.log("    Required DVNs:", ulnConfig[4]);

        if (ulnConfig[4].length > 0 && ulnConfig[4][0].toLowerCase() === localDVN.toLowerCase()) {
          console.log("    ✅ DVN already configured correctly");
        } else if (ulnConfig[4].length > 0) {
          console.log("    ⚠️  Different DVN configured:", ulnConfig[4][0]);
          console.log("    Will update to:", localDVN);
        }
      } catch (e) {
        console.log("  Could not read current ULN config");
      }
    }

    console.log("\n" + "=".repeat(60));
    console.log("Applying configuration...");
    console.log("=".repeat(60) + "\n");

    // Apply the configuration
    console.log("Calling configureDVN()...");
    console.log("  dstEid:", remoteEID);
    console.log("  dvn:", localDVN);
    console.log("  executor:", EXECUTOR);

    const tx = await contract.configureDVN(
      remoteEID,
      localDVN,
      EXECUTOR,
      { gasLimit: 500000 }
    );

    console.log("\n⏳ Transaction sent:", tx.hash);
    console.log("   Waiting for confirmation...");

    const receipt = await tx.wait();
    console.log("✅ Transaction confirmed!");
    console.log("   Block:", receipt.blockNumber);
    console.log("   Gas used:", receipt.gasUsed.toString());

    // Parse events
    console.log("\n📢 Events emitted:");
    for (const event of receipt.logs) {
      try {
        const parsed = contract.interface.parseLog(event);
        if (parsed) {
          console.log(`   ${parsed.name}:`, parsed.args);
        }
      } catch (e) {
        // Skip unparseable events
      }
    }

    // Verify configuration
    console.log("\n" + "=".repeat(60));
    console.log("Verifying configuration...");
    console.log("=".repeat(60) + "\n");

    if (sendLib !== ethers.ZeroAddress) {
      try {
        const sendLibContract = await ethers.getContractAt(
          [
            "function getUlnConfig(address oapp, uint32 dstEid) view returns (tuple(uint64 confirmations, uint8 requiredDVNCount, uint8 optionalDVNCount, uint8 optionalDVNThreshold, address[] requiredDVNs, address[] optionalDVNs))",
            "function getExecutorConfig(address oapp, uint32 dstEid) view returns (tuple(uint32 maxMessageSize, address executor))"
          ],
          sendLib
        );

        const ulnConfig = await sendLibContract.getUlnConfig(localOFT, remoteEID);
        console.log("✅ ULN Config:");
        console.log("   Confirmations:", ulnConfig[0].toString());
        console.log("   Required DVN Count:", ulnConfig[1].toString());
        console.log("   Required DVNs:", ulnConfig[4]);

        const executorConfig = await sendLibContract.getExecutorConfig(localOFT, remoteEID);
        console.log("\n✅ Executor Config:");
        console.log("   Max Message Size:", executorConfig[0].toString());
        console.log("   Executor:", executorConfig[1]);

        // Validate
        const dvnMatch = ulnConfig[4].length > 0 && ulnConfig[4][0].toLowerCase() === localDVN.toLowerCase();
        const executorMatch = executorConfig[1].toLowerCase() === EXECUTOR.toLowerCase();

        console.log("\n" + "=".repeat(60));
        if (dvnMatch && executorMatch) {
          console.log("🎉 Configuration successfully applied and verified!");
        } else {
          console.log("⚠️  Configuration applied but verification shows mismatch:");
          if (!dvnMatch) console.log("   DVN mismatch");
          if (!executorMatch) console.log("   Executor mismatch");
        }
        console.log("=".repeat(60));

      } catch (e) {
        console.log("⚠️  Could not verify configuration:", e.message);
      }
    } else {
      console.log("⚠️  Cannot verify - no send library found");
    }

  } catch (error) {
    console.error("\n❌ Error:", error.message);
    if (error.data) {
      console.error("Error data:", error.data);
    }
    throw error;
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
