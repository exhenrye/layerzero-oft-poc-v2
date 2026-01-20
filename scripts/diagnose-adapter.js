const hre = require("hardhat");
const { ethers } = require("hardhat");

async function main() {
  console.log("\n=== Diagnosing Adapter Configuration ===\n");

  // v2 adapters (fixed storage issue)
  const SEPOLIA_ADAPTER = "0xA89BeF83EeE661077ce54E4a860dF946577B7098";
  const BASE_SEPOLIA_ADAPTER = "0x38fc6F86b66713D068069D21932c2CC4644D8cdb";
  const LZ_ENDPOINT = "0x6EDCE65403992e310A62460808c4b910D972f10f";

  const [signer] = await ethers.getSigners();
  console.log("Network:", hre.network.name);
  console.log("Signer:", signer.address, "\n");

  let adapterAddr, remoteEid, remoteAdapter;

  if (hre.network.name === "sepolia") {
    adapterAddr = SEPOLIA_ADAPTER;
    remoteEid = 40245;
    remoteAdapter = BASE_SEPOLIA_ADAPTER;
  } else if (hre.network.name === "base_sepolia") {
    adapterAddr = BASE_SEPOLIA_ADAPTER;
    remoteEid = 40161;
    remoteAdapter = SEPOLIA_ADAPTER;
  } else {
    console.error("Unknown network");
    process.exit(1);
  }

  const adapter = await ethers.getContractAt("ProtoCoinEEMintBurnAdapter", adapterAddr);

  console.log("=== ADAPTER INFO ===");
  console.log("Address:", adapterAddr);
  console.log("Owner:", await adapter.owner());
  console.log("Token:", await adapter.token());
  console.log("Endpoint:", await adapter.endpoint());

  console.log("\n=== PEER CONFIGURATION ===");
  const peerBytes32 = ethers.zeroPadValue(remoteAdapter, 32);
  const isPeer = await adapter.isPeer(remoteEid, peerBytes32);
  console.log("Remote EID:", remoteEid);
  console.log("Remote Adapter:", remoteAdapter);
  console.log("Is Peer:", isPeer);

  console.log("\n=== DELEGATE ===");
  try {
    const endpoint = await ethers.getContractAt(
      ["function delegates(address oapp) view returns (address)"],
      LZ_ENDPOINT
    );
    const delegate = await endpoint.delegates(adapterAddr);
    console.log("Delegate:", delegate);
    console.log("Is Signer delegate:", delegate.toLowerCase() === signer.address.toLowerCase());
  } catch (e) {
    console.log("Could not read delegate:", e.message);
  }

  console.log("\n=== ATTEMPTING SIMPLE QUOTE ===");
  const sendParam = {
    dstEid: remoteEid,
    to: ethers.zeroPadValue(signer.address, 32),
    amountLD: ethers.parseEther("0.001"), // Very small amount
    minAmountLD: ethers.parseEther("0.001"),
    extraOptions: "0x",
    composeMsg: "0x",
    oftCmd: "0x"
  };

  try {
    const quote = await adapter.quoteSend(sendParam, false);
    console.log("✅ QUOTE SUCCESSFUL!");
    console.log("Native Fee:", ethers.formatEther(quote.nativeFee), "ETH");
    console.log("LZ Token Fee:", quote.lzTokenFee.toString());
  } catch (error) {
    console.log("❌ Quote failed");
    console.log("Error:", error.message);

    // Try to decode the error
    if (error.data) {
      console.log("\nError Data:", error.data);

      // Common LayerZero error selectors
      const errors = {
        "0x6592671c": "InvalidDelegate()",
        "0x6780cfaf": "NoPeer(uint32 eid)",
        "0x0df64c2a": "InvalidOptions(bytes options)",
        "0x4c084f93": "InvalidReceiveLibrary()",
        "0x7c162c3c": "OnlyDelegate()"
      };

      const selector = error.data.slice(0, 10);
      if (errors[selector]) {
        console.log("Decoded Error:", errors[selector]);
      }
    }

    // Try with different options
    console.log("\n=== TRYING WITH EXPLICIT OPTIONS ===");
    const optionsWithGas = ethers.concat([
      ethers.toBeHex(3, 2),
      ethers.toBeHex(1, 2),
      ethers.toBeHex(200000, 16),
      ethers.toBeHex(0, 16)
    ]);

    const sendParam2 = {
      ...sendParam,
      extraOptions: optionsWithGas
    };

    try {
      const quote2 = await adapter.quoteSend(sendParam2, false);
      console.log("✅ QUOTE WITH OPTIONS SUCCESSFUL!");
      console.log("Native Fee:", ethers.formatEther(quote2.nativeFee), "ETH");
    } catch (e2) {
      console.log("❌ Still failed with explicit options");
      console.log("Error:", e2.message);
    }
  }

  console.log("\n=== Diagnosis Complete ===");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
