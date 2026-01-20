const { ethers } = require("hardhat");

async function main() {
  console.log("Checking DVN Configuration\n");
  console.log("=".repeat(60));

  const [deployer] = await ethers.getSigners();
  console.log("Deployer:", deployer.address);

  const isOnSepolia = hre.network.name === "sepolia";
  const networkName = isOnSepolia ? "Sepolia" : "Base Sepolia";
  console.log("Network:", networkName);
  console.log("=".repeat(60), "\n");

  const SEPOLIA_EID = 40161;
  const BASE_SEPOLIA_EID = 40245;

  const localOFT = isOnSepolia
    ? process.env.SEPOLIA_PROTOCOINEE_PROXY
    : process.env.BASE_SEPOLIA_PROTOCOINEE_PROXY;

  const remoteEID = isOnSepolia ? BASE_SEPOLIA_EID : SEPOLIA_EID;

  console.log("Local OFT:", localOFT);
  console.log("Remote EID:", remoteEID, "\n");

  // Get contract
  const contract = await ethers.getContractAt("ProtoCoinEEOFTv2", localOFT);

  // Check admin role
  console.log("📋 Checking Admin Role...");
  try {
    const DEFAULT_ADMIN_ROLE = ethers.ZeroHash;
    const hasAdminRole = await contract.hasRole(DEFAULT_ADMIN_ROLE, deployer.address);
    console.log("Deployer has DEFAULT_ADMIN_ROLE:", hasAdminRole);

    if (!hasAdminRole) {
      console.log("\n⚠️  Deployer does not have admin role!");
      console.log("   This is why configureDVN() is reverting");

      // Try to find who has admin role
      const adminCount = await contract.getRoleMemberCount(DEFAULT_ADMIN_ROLE);
      console.log("\n   Admins count:", adminCount.toString());
      for (let i = 0; i < adminCount; i++) {
        const admin = await contract.getRoleMember(DEFAULT_ADMIN_ROLE, i);
        console.log(`   Admin ${i}:`, admin);
      }
    }
  } catch (e) {
    console.log("Could not check admin role:", e.message);
  }

  // Check endpoint
  console.log("\n📋 Checking Endpoint Configuration...");
  const endpoint = await contract.lzEndpoint();
  console.log("Endpoint:", endpoint);

  // Get send library
  const lzEndpoint = await ethers.getContractAt(
    ["function getSendLibrary(address oapp, uint32 dstEid) view returns (address)"],
    endpoint
  );

  const sendLib = await lzEndpoint.getSendLibrary(localOFT, remoteEID);
  console.log("Send Library:", sendLib);

  if (sendLib === ethers.ZeroAddress) {
    console.log("⚠️  No send library configured for this pathway");
    return;
  }

  // Check current ULN config
  console.log("\n📋 Current ULN Configuration:");
  try {
    const sendLibContract = await ethers.getContractAt(
      [
        "function getUlnConfig(address oapp, uint32 dstEid) view returns (tuple(uint64 confirmations, uint8 requiredDVNCount, uint8 optionalDVNCount, uint8 optionalDVNThreshold, address[] requiredDVNs, address[] optionalDVNs))",
        "function getExecutorConfig(address oapp, uint32 dstEid) view returns (tuple(uint32 maxMessageSize, address executor))"
      ],
      sendLib
    );

    const ulnConfig = await sendLibContract.getUlnConfig(localOFT, remoteEID);
    console.log("  Confirmations:", ulnConfig[0].toString());
    console.log("  Required DVN Count:", ulnConfig[1].toString());
    console.log("  Required DVNs:", ulnConfig[4]);

    const executorConfig = await sendLibContract.getExecutorConfig(localOFT, remoteEID);
    console.log("\n📋 Current Executor Configuration:");
    console.log("  Max Message Size:", executorConfig[0].toString());
    console.log("  Executor:", executorConfig[1]);

    // Check if executor is set
    if (executorConfig[1] === ethers.ZeroAddress) {
      console.log("  ⚠️  No executor configured");
    } else {
      console.log("  ✅ Executor is configured");
    }
  } catch (e) {
    console.log("Error reading config:", e.message);
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
