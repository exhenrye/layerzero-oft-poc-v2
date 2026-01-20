const { ethers } = require("hardhat");

async function main() {
  const [user] = await ethers.getSigners();

  const isOnSepolia = hre.network.name === "sepolia";
  const networkName = isOnSepolia ? "Sepolia" : "Base Sepolia";

  const contractAddress = isOnSepolia
    ? process.env.SEPOLIA_PROTOCOINEE_PROXY
    : process.env.BASE_SEPOLIA_PROTOCOINEE_PROXY;

  console.log(`\n${networkName} Balance Check`);
  console.log("=".repeat(60));
  console.log("Contract:", contractAddress);
  console.log("User:", user.address);
  console.log();

  const contract = await ethers.getContractAt("ProtoCoinEEOFT", contractAddress);

  const balance = await contract.balanceOf(user.address);
  const symbol = await contract.symbol();
  const decimals = await contract.decimals();

  console.log(`Balance: ${ethers.formatUnits(balance, decimals)} ${symbol}`);

  const ethBalance = await ethers.provider.getBalance(user.address);
  console.log(`ETH Balance: ${ethers.formatEther(ethBalance)} ETH`);
  console.log();
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
