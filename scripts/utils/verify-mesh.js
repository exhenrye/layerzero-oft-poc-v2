const { ethers } = require("hardhat");

// LayerZero Endpoint IDs
const CHAINS = [
  {
    name: "Sepolia",
    eid: 40161,
    chainId: 11155111,
    oftAddress: process.env.SEPOLIA_PROTOCOINEE_PROXY,
    mintburnAddress: process.env.SEPOLIA_MINTBURN_ADAPTER,
    rpcUrl: process.env.SEPOLIA_RPC_URL
  },
  {
    name: "Base Sepolia",
    eid: 40245,
    chainId: 84532,
    oftAddress: process.env.BASE_SEPOLIA_PROTOCOINEE_PROXY,
    mintburnAddress: process.env.BASE_SEPOLIA_MINTBURN_ADAPTER,
    rpcUrl: process.env.BASE_SEPOLIA_RPC_URL
  },
  {
    name: "Arbitrum Sepolia",
    eid: 40231,
    chainId: 421614,
    oftAddress: process.env.ARBITRUM_SEPOLIA_PROTOCOINEE_PROXY,
    mintburnAddress: process.env.ARBITRUM_SEPOLIA_MINTBURN_ADAPTER,
    rpcUrl: process.env.ARBITRUM_SEPOLIA_RPC_URL
  },
  {
    name: "Polygon Amoy",
    eid: 40267,
    chainId: 80002,
    oftAddress: process.env.POLYGON_AMOY_PROTOCOINEE_PROXY,
    mintburnAddress: process.env.POLYGON_AMOY_MINTBURN_ADAPTER,
    rpcUrl: process.env.POLYGON_AMOY_RPC_URL
  }
];

function addressToBytes32(address) {
  return ethers.zeroPadValue(address, 32);
}

async function verifyPeersForContract(provider, contractAddress, contractType, fromChain, chains) {
  const contract = new ethers.Contract(
    contractAddress,
    [
      "function peers(uint32) view returns (bytes32)"
    ],
    provider
  );

  const results = [];

  for (const toChain of chains) {
    if (toChain.eid === fromChain.eid) continue;

    try {
      const peerAddress = contractType === "OFT" ? toChain.oftAddress : toChain.mintburnAddress;
      const expectedPeer = addressToBytes32(peerAddress).toLowerCase();
      const actualPeer = (await contract.peers(toChain.eid)).toLowerCase();

      const isCorrect = actualPeer === expectedPeer;

      results.push({
        to: toChain.name,
        expected: expectedPeer,
        actual: actualPeer,
        isCorrect
      });
    } catch (error) {
      results.push({
        to: toChain.name,
        error: error.message
      });
    }
  }

  return results;
}

async function main() {
  console.log("🔍 Verifying LayerZero Full Mesh Configuration\n");
  console.log("=".repeat(70));

  // Check for missing addresses
  const missingOFT = CHAINS.filter(c => !c.oftAddress).map(c => c.name);
  const missingMintBurn = CHAINS.filter(c => !c.mintburnAddress).map(c => c.name);

  if (missingOFT.length > 0) {
    console.log("\n⚠️  Missing OFT addresses:");
    missingOFT.forEach(name => console.log(`   - ${name}`));
  }

  if (missingMintBurn.length > 0) {
    console.log("\n⚠️  Missing MintBurn adapter addresses:");
    missingMintBurn.forEach(name => console.log(`   - ${name}`));
  }

  // Verify OFT Peers
  console.log("\n\n📊 OFT Peer Configuration");
  console.log("=".repeat(70));

  let oftCorrect = 0;
  let oftTotal = 0;

  for (const fromChain of CHAINS) {
    if (!fromChain.oftAddress || !fromChain.rpcUrl) {
      console.log(`\n❌ ${fromChain.name}: Missing address or RPC URL`);
      continue;
    }

    const provider = new ethers.JsonRpcProvider(fromChain.rpcUrl);

    console.log(`\n${fromChain.name} (EID: ${fromChain.eid})`);
    console.log(`Address: ${fromChain.oftAddress}`);

    try {
      const results = await verifyPeersForContract(provider, fromChain.oftAddress, "OFT", fromChain, CHAINS);

      for (const result of results) {
        oftTotal++;
        if (result.isCorrect) {
          oftCorrect++;
          console.log(`  ✅ ${fromChain.name} → ${result.to}`);
        } else if (result.error) {
          console.log(`  ❌ ${fromChain.name} → ${result.to}: ${result.error}`);
        } else {
          console.log(`  ❌ ${fromChain.name} → ${result.to}: Peer mismatch`);
          console.log(`     Expected: ${result.expected}`);
          console.log(`     Actual:   ${result.actual}`);
        }
      }
    } catch (error) {
      console.log(`  ❌ Error verifying ${fromChain.name}: ${error.message}`);
    }
  }

  // Verify MintBurn Adapter Peers
  console.log("\n\n📊 MintBurn Adapter Peer Configuration");
  console.log("=".repeat(70));

  let mintburnCorrect = 0;
  let mintburnTotal = 0;

  for (const fromChain of CHAINS) {
    if (!fromChain.mintburnAddress || !fromChain.rpcUrl) {
      console.log(`\n❌ ${fromChain.name}: Missing adapter address or RPC URL`);
      continue;
    }

    const provider = new ethers.JsonRpcProvider(fromChain.rpcUrl);

    console.log(`\n${fromChain.name} (EID: ${fromChain.eid})`);
    console.log(`Adapter: ${fromChain.mintburnAddress}`);

    try {
      const results = await verifyPeersForContract(provider, fromChain.mintburnAddress, "MintBurn", fromChain, CHAINS);

      for (const result of results) {
        mintburnTotal++;
        if (result.isCorrect) {
          mintburnCorrect++;
          console.log(`  ✅ ${fromChain.name} → ${result.to}`);
        } else if (result.error) {
          console.log(`  ❌ ${fromChain.name} → ${result.to}: ${result.error}`);
        } else {
          console.log(`  ❌ ${fromChain.name} → ${result.to}: Peer mismatch`);
          console.log(`     Expected: ${result.expected}`);
          console.log(`     Actual:   ${result.actual}`);
        }
      }
    } catch (error) {
      console.log(`  ❌ Error verifying ${fromChain.name}: ${error.message}`);
    }
  }

  // Summary
  console.log("\n\n📈 Summary");
  console.log("=".repeat(70));
  console.log(`OFT Peers:        ${oftCorrect}/${oftTotal} correct`);
  console.log(`MintBurn Peers:   ${mintburnCorrect}/${mintburnTotal} correct`);
  console.log(`Total:            ${oftCorrect + mintburnCorrect}/${oftTotal + mintburnTotal} correct`);

  if (oftCorrect === oftTotal && mintburnCorrect === mintburnTotal) {
    console.log("\n✅ All peer connections verified successfully!");
    console.log("🎉 Full mesh is properly configured!");
  } else {
    console.log("\n⚠️  Some peer connections need attention.");
    console.log("Review the errors above and re-run wiring scripts as needed.");
  }

  console.log("\n" + "=".repeat(70));
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
