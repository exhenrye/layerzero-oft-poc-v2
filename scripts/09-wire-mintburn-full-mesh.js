const { ethers } = require("hardhat");

// LayerZero Endpoint IDs
const SEPOLIA_EID = 40161;
const BASE_SEPOLIA_EID = 40245;
const ARBITRUM_SEPOLIA_EID = 40231;
const POLYGON_AMOY_EID = 40267;

// MintBurn Adapter addresses from .env
const CONTRACTS = {
  sepolia: {
    name: "Sepolia",
    chainId: 11155111,
    eid: SEPOLIA_EID,
    address: process.env.SEPOLIA_MINTBURN_ADAPTER
  },
  baseSepolia: {
    name: "Base Sepolia",
    chainId: 84532,
    eid: BASE_SEPOLIA_EID,
    address: process.env.BASE_SEPOLIA_MINTBURN_ADAPTER
  },
  arbitrumSepolia: {
    name: "Arbitrum Sepolia",
    chainId: 421614,
    eid: ARBITRUM_SEPOLIA_EID,
    address: process.env.ARBITRUM_SEPOLIA_MINTBURN_ADAPTER
  },
  polygonAmoy: {
    name: "Polygon Amoy",
    chainId: 80002,
    eid: POLYGON_AMOY_EID,
    address: process.env.POLYGON_AMOY_MINTBURN_ADAPTER
  }
};

function addressToBytes32(address) {
  return ethers.zeroPadValue(address, 32);
}

async function main() {
  const [deployer] = await ethers.getSigners();
  const network = await ethers.provider.getNetwork();
  const chainId = Number(network.chainId);

  console.log("Wiring LayerZero MintBurn Adapter Peers (Full Mesh)...");
  console.log("Account:", deployer.address);
  console.log();

  // Determine current network
  let currentNetwork = null;
  let currentContract = null;

  for (const [key, config] of Object.entries(CONTRACTS)) {
    if (config.chainId === chainId) {
      currentNetwork = key;
      currentContract = config;
      break;
    }
  }

  if (!currentNetwork) {
    console.error(`\n❌ Unknown network with chainId ${chainId}`);
    console.error("Supported networks: Sepolia, Base Sepolia, Arbitrum Sepolia, Polygon Amoy");
    process.exit(1);
  }

  console.log(`Network: ${currentContract.name} (Chain ID: ${chainId})`);
  console.log(`Current Adapter: ${currentContract.address}`);
  console.log();

  // Verify all addresses are set
  const missingAddresses = [];
  for (const [key, config] of Object.entries(CONTRACTS)) {
    if (!config.address) {
      missingAddresses.push(config.name);
    }
  }

  if (missingAddresses.length > 0) {
    console.error("❌ Missing MintBurn adapter addresses in .env:");
    missingAddresses.forEach(name => console.error(`   - ${name}`));
    console.error("\nDeploy all MintBurn adapters first before wiring peers.");
    process.exit(1);
  }

  // Get adapter contract instance
  const MintBurnAdapter = await ethers.getContractFactory("ProtoCoinEEMintBurnAdapter");
  const adapter = MintBurnAdapter.attach(currentContract.address);

  // Wire peers to all other networks
  console.log(`Setting peers for ${currentContract.name} MintBurn Adapter...`);
  console.log("=".repeat(60));

  for (const [key, peerConfig] of Object.entries(CONTRACTS)) {
    // Skip current network
    if (key === currentNetwork) {
      continue;
    }

    const peerBytes32 = addressToBytes32(peerConfig.address);

    console.log(`\n→ Setting peer: ${currentContract.name} → ${peerConfig.name}`);
    console.log(`  EID: ${peerConfig.eid}`);
    console.log(`  Address: ${peerConfig.address}`);

    try {
      const tx = await adapter.setPeer(peerConfig.eid, peerBytes32);
      await tx.wait();
      console.log(`  ✅ Peer set successfully!`);

      // Verify
      const storedPeer = await adapter.peers(peerConfig.eid);
      const expectedPeer = peerBytes32.toLowerCase();
      const actualPeer = storedPeer.toLowerCase();

      if (actualPeer === expectedPeer) {
        console.log(`  ✅ Verification passed`);
      } else {
        console.log(`  ⚠️  Verification mismatch:`);
        console.log(`     Expected: ${expectedPeer}`);
        console.log(`     Actual:   ${actualPeer}`);
      }
    } catch (error) {
      console.error(`  ❌ Failed to set peer: ${error.message}`);
    }
  }

  console.log("\n" + "=".repeat(60));
  console.log(`✅ MintBurn peer wiring complete for ${currentContract.name}!`);
  console.log();
  console.log("📝 Next steps:");
  console.log(`  1. Run this script on the other 3 networks to complete the mesh`);
  console.log(`  2. Verify all peer connections are set correctly`);
  console.log(`  3. Update layerzero.config.ts with DVN/Executor configuration`);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
