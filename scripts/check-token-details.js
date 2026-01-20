const { ethers } = require("hardhat");

async function main() {
  const [user] = await ethers.getSigners();

  const isOnSepolia = hre.network.name === "sepolia";
  const networkName = isOnSepolia ? "Sepolia" : "Base Sepolia";

  const contractAddress = isOnSepolia
    ? process.env.SEPOLIA_PROTOCOINEE_PROXY
    : process.env.BASE_SEPOLIA_PROTOCOINEE_PROXY;

  console.log(`\n${networkName} Token Details`);
  console.log("=".repeat(60));
  console.log("Contract:", contractAddress);
  console.log("User:", user.address);
  console.log();

  const contract = await ethers.getContractAt("ProtoCoinEEOFT", contractAddress);

  // Basic token info
  const name = await contract.name();
  const symbol = await contract.symbol();
  const decimals = await contract.decimals();
  const totalSupply = await contract.totalSupply();

  console.log("Token Info:");
  console.log(`  Name: ${name}`);
  console.log(`  Symbol: ${symbol}`);
  console.log(`  Decimals: ${decimals}`);
  console.log(`  Total Supply: ${ethers.formatUnits(totalSupply, decimals)} ${symbol}`);
  console.log();

  // User balance
  const balance = await contract.balanceOf(user.address);
  console.log("User Balance:");
  console.log(`  ${ethers.formatUnits(balance, decimals)} ${symbol}`);
  console.log();

  // Check if user has burn capability
  try {
    const BURNER_ROLE = ethers.keccak256(ethers.toUtf8Bytes("BURNER_ROLE"));
    const hasBurnerRole = await contract.hasRole(BURNER_ROLE, user.address);
    console.log("Burn Capability:");
    console.log(`  User has BURNER_ROLE: ${hasBurnerRole}`);

    if (hasBurnerRole && balance > 0n) {
      console.log(`  ✅ Can burn tokens (has ${ethers.formatUnits(balance, decimals)} ${symbol})`);
    } else if (balance === 0n) {
      console.log(`  ❌ No tokens to burn`);
    } else {
      console.log(`  ⚠️  Has tokens but no BURNER_ROLE`);
    }
  } catch (e) {
    console.log("Burn Capability: Could not check (method may not exist)");
  }
  console.log();

  // Check OFT type
  try {
    const oftVersion = await contract.oftVersion();
    console.log("OFT Info:");
    console.log(`  OFT Version: ${oftVersion}`);
  } catch (e) {
    console.log("OFT Info: Not available");
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
