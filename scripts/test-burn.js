const { ethers } = require("hardhat");

async function main() {
  console.log("Testing Direct Token Burn\n");
  console.log("=".repeat(60));

  const [burner] = await ethers.getSigners();
  console.log("Burner:", burner.address);

  const isOnSepolia = hre.network.name === "sepolia";
  const networkName = isOnSepolia ? "Sepolia" : "Base Sepolia";
  console.log("Network:", networkName);

  const contractAddress = isOnSepolia
    ? process.env.SEPOLIA_PROTOCOINEE_PROXY
    : process.env.BASE_SEPOLIA_PROTOCOINEE_PROXY;

  console.log("Contract:", contractAddress);
  console.log("=".repeat(60), "\n");

  // Get contract
  const contract = await ethers.getContractAt("ProtoCoinEEOFT", contractAddress);

  // Check if user has burner role
  const BURNER_ROLE = ethers.keccak256(ethers.toUtf8Bytes("BURNER_ROLE"));
  const hasBurnerRole = await contract.hasRole(BURNER_ROLE, burner.address);

  console.log("📋 Pre-burn State:");
  const balance = await contract.balanceOf(burner.address);
  const totalSupply = await contract.totalSupply();
  const symbol = await contract.symbol();

  console.log("Burner balance:", ethers.formatEther(balance), symbol);
  console.log("Total supply:", ethers.formatEther(totalSupply), symbol);
  console.log("Has BURNER_ROLE:", hasBurnerRole);
  console.log();

  if (!hasBurnerRole) {
    console.log("❌ User does not have BURNER_ROLE");
    console.log("   Cannot burn tokens without this role");
    return;
  }

  if (balance === 0n) {
    console.log("❌ No tokens to burn");
    console.log("   User balance is zero");
    return;
  }

  // Amount to burn (10 tokens)
  const amountToBurn = ethers.parseEther("10");

  if (balance < amountToBurn) {
    console.log("⚠️  Insufficient balance for test");
    console.log(`   Need: ${ethers.formatEther(amountToBurn)} ${symbol}`);
    console.log(`   Have: ${ethers.formatEther(balance)} ${symbol}`);
    console.log("   Adjusting burn amount to available balance...");
    amountToBurn = balance;
  }

  console.log("📋 Burn Details:");
  console.log("Amount to burn:", ethers.formatEther(amountToBurn), symbol);
  console.log();

  // Generate a unique ID for the burn
  const burnId = `burn-${Date.now()}-${Math.random().toString(36).substring(7)}`;
  console.log("Burn ID:", burnId);
  console.log();

  console.log("=".repeat(60));
  console.log("Ready to burn tokens");
  console.log("=".repeat(60));
  console.log(`Burn ${ethers.formatEther(amountToBurn)} ${symbol} from ${networkName}`);
  console.log("\nProceed with burn? (Ctrl+C to cancel)");

  // Wait 3 seconds
  await new Promise(resolve => setTimeout(resolve, 3000));

  try {
    console.log("\n⏳ Burning tokens...");

    // Call burn function
    const tx = await contract.burn(amountToBurn, burnId, { gasLimit: 200000 });

    console.log("Transaction hash:", tx.hash);
    console.log("Waiting for confirmation...");

    const receipt = await tx.wait();
    console.log("✅ Burn transaction confirmed!");
    console.log("Block:", receipt.blockNumber);
    console.log("Gas used:", receipt.gasUsed.toString());

    // Check new balances
    const newBalance = await contract.balanceOf(burner.address);
    const newTotalSupply = await contract.totalSupply();

    console.log("\n📋 Post-burn State:");
    console.log("Burner balance:", ethers.formatEther(newBalance), symbol);
    console.log("Total supply:", ethers.formatEther(newTotalSupply), symbol);
    console.log();
    console.log("Difference:");
    console.log("  Burned:", ethers.formatEther(balance - newBalance), symbol);
    console.log("  Supply reduced by:", ethers.formatEther(totalSupply - newTotalSupply), symbol);

    // Parse events
    console.log("\n📦 Events:");
    for (const log of receipt.logs) {
      try {
        const parsed = contract.interface.parseLog(log);
        if (parsed) {
          console.log(`✅ ${parsed.name} event detected`);
          if (parsed.name === "TokensBurned") {
            console.log("   amount:", ethers.formatEther(parsed.args.amount));
            console.log("   burnId:", parsed.args.burnId);
          } else if (parsed.name === "Transfer") {
            if (parsed.args.to === ethers.ZeroAddress) {
              console.log("   Tokens burned (Transfer to 0x0)");
              console.log("   from:", parsed.args.from);
              console.log("   amount:", ethers.formatEther(parsed.args.value));
            }
          }
        }
      } catch (e) {
        // Skip unparseable events
      }
    }

    console.log("\n" + "=".repeat(60));
    console.log("🔥 Tokens burned successfully!");
    console.log("=".repeat(60));

  } catch (error) {
    console.error("\n❌ Error:", error.message);

    if (error.message.includes("BurnAmountExceedsBalance")) {
      console.log("\n💡 Trying to burn more than available balance");
    } else if (error.message.includes("AccessControl")) {
      console.log("\n💡 Missing BURNER_ROLE - cannot burn tokens");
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
