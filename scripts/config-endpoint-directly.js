const hre = require("hardhat");
const { ethers } = require("hardhat");

async function main() {
  console.log("\n=== Configuring Endpoint Directly (As Delegate) ===\n");

  const SEPOLIA_EID = 40161;
  const BASE_SEPOLIA_EID = 40245;
  const SEPOLIA_DVN = "0x8eebf8b423B73bFCa51a1Db4B7354AA0bFCA9193"; // LayerZero Labs DVN
  const BASE_SEPOLIA_DVN = "0xe1a12515f9ab2764b887bf60b923ca494ebbb2d6"; // LayerZero Labs DVN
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
  console.log("Adapter (OApp):", adapterAddress);
  console.log("Endpoint:", LZ_ENDPOINT);
  console.log("Remote EID:", remoteEid);
  console.log("DVN:", localDvn);
  console.log("Signer:", signer.address);

  // Get endpoint contract
  const endpoint = await ethers.getContractAt(
    [
      "function getSendLibrary(address sender, uint32 dstEid) view returns (address)",
      "function delegates(address oapp) view returns (address)",
      "function setConfig(address oapp, address lib, tuple(uint32 eid, uint32 configType, bytes config)[] setConfigParams) external"
    ],
    LZ_ENDPOINT
  );

  console.log("\n--- Checking Delegate Status ---");
  const delegate = await endpoint.delegates(adapterAddress);
  console.log("Adapter's delegate:", delegate);
  console.log("Is signer the delegate:", delegate.toLowerCase() === signer.address.toLowerCase());

  if (delegate.toLowerCase() !== signer.address.toLowerCase()) {
    console.log("❌ Signer is not the delegate, cannot configure");
    return;
  }

  const sendLib = await endpoint.getSendLibrary(adapterAddress, remoteEid);
  console.log("\n--- Send Library ---");
  console.log("Library address:", sendLib);

  if (sendLib === ethers.ZeroAddress) {
    console.log("❌ No send library, pathway not initialized");
    return;
  }

  // Prepare config
  const CONFIG_TYPE_ULN = 2;
  const CONFIG_TYPE_EXECUTOR = 1;

  // ULN Config
  const ulnConfig = ethers.AbiCoder.defaultAbiCoder().encode(
    ["uint64", "uint8", "uint8", "uint8", "address[]", "address[]"],
    [1, 1, 0, 0, [localDvn], []]
  );

  // Executor Config
  const executorConfig = ethers.AbiCoder.defaultAbiCoder().encode(
    ["uint32", "address"],
    [10000, EXECUTOR]
  );

  const setConfigParams = [
    {
      eid: remoteEid,
      configType: CONFIG_TYPE_ULN,
      config: ulnConfig
    },
    {
      eid: remoteEid,
      configType: CONFIG_TYPE_EXECUTOR,
      config: executorConfig
    }
  ];

  console.log("\n--- Setting Config on Endpoint ---");
  console.log("OApp:", adapterAddress);
  console.log("Library:", sendLib);
  console.log("Config 1: ULN (DVN:", localDvn, ")");
  console.log("Config 2: Executor (", EXECUTOR, ")");

  try {
    const tx = await endpoint.setConfig(adapterAddress, sendLib, setConfigParams, {
      gasLimit: 500000
    });
    console.log("\nTransaction hash:", tx.hash);
    console.log("Waiting for confirmation...");
    await tx.wait();
    console.log("✅ Configuration set!");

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
    if (error.data) {
      console.error("Error data:", error.data);
    }
  }

  console.log("\n=== Done ===");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
