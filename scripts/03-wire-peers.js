const { ethers } = require("hardhat");

// LayerZero Endpoint IDs
const SEPOLIA_EID = 40161;
const BASE_SEPOLIA_EID = 40245;

// Contract addresses (update BASE_SEPOLIA after deployment)
const SEPOLIA_PROXY = process.env.SEPOLIA_PROTOCOINEE_PROXY;
const BASE_SEPOLIA_PROXY = process.env.BASE_SEPOLIA_PROTOCOINEE_PROXY;

function addressToBytes32(address) {
  return ethers.zeroPadValue(address, 32);
}

async function main() {
  const [deployer] = await ethers.getSigners();
  const network = await ethers.provider.getNetwork();
  const chainId = Number(network.chainId);

  console.log("Wiring LayerZero peers...");
  console.log("Network:", chainId === 11155111 ? "Sepolia" : chainId === 84532 ? "Base Sepolia" : chainId);
  console.log("Account:", deployer.address);

  if (!SEPOLIA_PROXY || !BASE_SEPOLIA_PROXY) {
    console.error("\nError: Set both proxy addresses in .env:");
    console.error("  SEPOLIA_PROTOCOINEE_PROXY=0x...");
    console.error("  BASE_SEPOLIA_PROTOCOINEE_PROXY=0x...");
    process.exit(1);
  }

  const ProtoCoinEEOFT = await ethers.getContractFactory("ProtoCoinEEOFT");

  if (chainId === 11155111) {
    // On Sepolia: set Base Sepolia as peer
    console.log("\nSetting Base Sepolia as peer on Sepolia...");
    const contract = ProtoCoinEEOFT.attach(SEPOLIA_PROXY);
    const peerBytes32 = addressToBytes32(BASE_SEPOLIA_PROXY);

    const tx = await contract.setPeer(BASE_SEPOLIA_EID, peerBytes32);
    await tx.wait();
    console.log("✅ Peer set!");
    console.log("   Sepolia -> Base Sepolia (EID:", BASE_SEPOLIA_EID, ")");
    console.log("   Peer:", BASE_SEPOLIA_PROXY);

    // Verify
    const storedPeer = await contract.peers(BASE_SEPOLIA_EID);
    console.log("   Verified:", storedPeer);

  } else if (chainId === 84532) {
    // On Base Sepolia: set Sepolia as peer
    console.log("\nSetting Sepolia as peer on Base Sepolia...");
    const contract = ProtoCoinEEOFT.attach(BASE_SEPOLIA_PROXY);
    const peerBytes32 = addressToBytes32(SEPOLIA_PROXY);

    const tx = await contract.setPeer(SEPOLIA_EID, peerBytes32);
    await tx.wait();
    console.log("✅ Peer set!");
    console.log("   Base Sepolia -> Sepolia (EID:", SEPOLIA_EID, ")");
    console.log("   Peer:", SEPOLIA_PROXY);

    // Verify
    const storedPeer = await contract.peers(SEPOLIA_EID);
    console.log("   Verified:", storedPeer);

  } else {
    console.error("Unknown network. Run on sepolia or base_sepolia.");
    process.exit(1);
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
