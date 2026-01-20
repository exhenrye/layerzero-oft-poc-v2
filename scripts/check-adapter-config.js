const hre = require("hardhat");
const { ethers } = require("hardhat");

async function main() {
  console.log("\n=== Checking Adapter Configuration ===\n");

  const SEPOLIA_ADAPTER = "0xaE8758D8E3Edb73936a4380F71Cf958A81D308Cc";
  const BASE_SEPOLIA_ADAPTER = "0xC447C0001CEEbfb81409499729140a7B4941D59d";
  const BASE_SEPOLIA_EID = 40245;
  const SEPOLIA_EID = 40161;

  const [signer] = await ethers.getSigners();
  console.log("Checking from:", hre.network.name);
  console.log("Signer:", signer.address);

  let adapter, destEid, destAdapter;

  if (hre.network.name === "sepolia") {
    adapter = await ethers.getContractAt("ProtoCoinEEMintBurnAdapter", SEPOLIA_ADAPTER);
    destEid = BASE_SEPOLIA_EID;
    destAdapter = BASE_SEPOLIA_ADAPTER;
  } else if (hre.network.name === "base_sepolia") {
    adapter = await ethers.getContractAt("ProtoCoinEEMintBurnAdapter", BASE_SEPOLIA_ADAPTER);
    destEid = SEPOLIA_EID;
    destAdapter = SEPOLIA_ADAPTER;
  } else {
    console.error("Unknown network");
    process.exit(1);
  }

  console.log("\n--- Basic Info ---");
  const owner = await adapter.owner();
  const endpoint = await adapter.endpoint();
  const token = await adapter.token();

  console.log("Owner:", owner);
  console.log("Endpoint:", endpoint);
  console.log("Token:", token);

  console.log("\n--- Peer Configuration ---");
  const destAddrBytes32 = ethers.zeroPadValue(destAdapter, 32);
  const isPeer = await adapter.isPeer(destEid, destAddrBytes32);
  console.log("Dest EID:", destEid);
  console.log("Dest Adapter:", destAdapter);
  console.log("Is Peer:", isPeer);

  console.log("\n--- Checking delegate ---");
  try {
    const delegate = await adapter.delegate();
    console.log("Delegate:", delegate);
  } catch (e) {
    console.log("No delegate getter (might be internal)");
  }

  console.log("\n=== Configuration Check Complete ===");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
