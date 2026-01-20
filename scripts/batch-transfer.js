const { ethers } = require("hardhat");
const { Options } = require("@layerzerolabs/lz-v2-utilities");

async function main() {
  const [sender] = await ethers.getSigners();

  console.log("🚀 Batch Cross-Chain Transfers (MintBurn Pattern)");
  console.log("=".repeat(70));
  console.log("Sender:", sender.address);
  console.log();

  // Use MintBurn adapters which should have proper DVN/Executor config
  const sepoliaAdapter = process.env.SEPOLIA_MINTBURN_ADAPTER;
  const sepoliaToken = process.env.SEPOLIA_PROTOCOINEE_PROXY;
  const sepoliaMinterBurner = process.env.SEPOLIA_MINTERBURNER;

  const transfers = [
    {
      name: "Sepolia → Polygon Amoy",
      destEid: 40267,
      amount: "435"
    },
    {
      name: "Sepolia → Arbitrum Sepolia",
      destEid: 40231,
      amount: "367"
    },
    {
      name: "Sepolia → Base Sepolia",
      destEid: 40245,
      amount: "225"
    }
  ];

  const token = await ethers.getContractAt("ProtoCoinEEOFT", sepoliaToken);
  const adapter = await ethers.getContractAt("ProtoCoinEEMintBurnAdapter", sepoliaAdapter);

  // Check balance
  const balance = await token.balanceOf(sender.address);
  console.log(`Current Balance: ${ethers.formatUnits(balance, 18)} PCEE\n`);

  // Build LayerZero options for gas on destination
  const options = Options.newOptions()
    .addExecutorLzReceiveOption(200000, 0)
    .toHex();

  for (const transfer of transfers) {
    console.log(`\n📤 ${transfer.name}`);
    console.log("-".repeat(70));

    const amountLD = ethers.parseUnits(transfer.amount, 18);

    // Check/approve allowance for MinterBurner
    console.log("Checking allowance for MinterBurner...");
    const allowance = await token.allowance(sender.address, sepoliaMinterBurner);
    if (allowance < amountLD) {
      console.log("  Approving MinterBurner...");
      const approveTx = await token.approve(sepoliaMinterBurner, amountLD);
      await approveTx.wait();
      console.log("  ✅ Approved");
    } else {
      console.log("  ✅ Sufficient allowance");
    }

    // Prepare send parameters
    const sendParam = {
      dstEid: transfer.destEid,
      to: ethers.zeroPadValue(sender.address, 32),
      amountLD: amountLD,
      minAmountLD: amountLD,
      extraOptions: options,
      composeMsg: "0x",
      oftCmd: "0x"
    };

    // Quote the fee
    console.log(`Quoting fee for ${transfer.amount} PCEE...`);
    const [nativeFee] = await adapter.quoteSend(sendParam, false);
    console.log(`Native fee: ${ethers.formatEther(nativeFee)} ETH`);

    // Execute send
    console.log(`Sending ${transfer.amount} PCEE...`);
    const tx = await adapter.send(
      sendParam,
      { nativeFee, lzTokenFee: 0 },
      sender.address,
      { value: nativeFee }
    );

    console.log(`Transaction hash: ${tx.hash}`);
    console.log("Waiting for confirmation...");

    const receipt = await tx.wait();
    console.log(`✅ Confirmed in block ${receipt.blockNumber}`);
    console.log(`LayerZero Scan: https://testnet.layerzeroscan.com/tx/${tx.hash}`);
  }

  console.log("\n" + "=".repeat(70));
  console.log("🎉 All transfers initiated successfully!");
  console.log("\n📝 Next steps:");
  console.log("  1. Monitor transactions on LayerZero Scan");
  console.log("  2. Wait for cross-chain message delivery (~5-10 minutes)");
  console.log("  3. Check balances on destination chains");
  console.log();
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
