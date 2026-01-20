require("@nomicfoundation/hardhat-toolbox");
require("@openzeppelin/hardhat-upgrades");
// require("@layerzerolabs/toolbox-hardhat"); // Disabled due to zksync-web3 dependency conflict
require("dotenv").config();

/** @type import('hardhat/config').HardhatUserConfig */
module.exports = {
  solidity: {
    compilers: [
      {
        version: "0.8.20",
        settings: {
          optimizer: { enabled: true, runs: 200 },
          evmVersion: "shanghai",
        },
      },
      {
        version: "0.8.21",
        settings: {
          optimizer: { enabled: true, runs: 200 },
          evmVersion: "shanghai",
        },
      },
      {
        version: "0.8.22",
        settings: {
          optimizer: { enabled: true, runs: 200 },
          evmVersion: "shanghai",
        },
      },
    ],
  },
  networks: {
    sepolia: {
      eid: 40161, // LayerZero EndpointId for Sepolia
      url: process.env.SEPOLIA_RPC_URL || "https://sepolia.infura.io/v3/YOUR_KEY",
      accounts: process.env.SEPOLIA_PRIVATE_KEY ? [process.env.SEPOLIA_PRIVATE_KEY] : [],
      chainId: 11155111,
      timeout: 100000,
    },
    base_sepolia: {
      eid: 40245, // LayerZero EndpointId for Base Sepolia
      url: process.env.BASE_SEPOLIA_RPC_URL || "https://sepolia.base.org",
      accounts: process.env.SEPOLIA_PRIVATE_KEY ? [process.env.SEPOLIA_PRIVATE_KEY] : [],
      chainId: 84532,
      timeout: 100000,
    },
    arbitrum_sepolia: {
      eid: 40231, // LayerZero EndpointId for Arbitrum Sepolia
      url: process.env.ARBITRUM_SEPOLIA_RPC_URL || "https://arb-sepolia.g.alchemy.com/v2/XbQHw6D9rpWAAEQoJpvoF",
      accounts: process.env.SEPOLIA_PRIVATE_KEY ? [process.env.SEPOLIA_PRIVATE_KEY] : [],
      chainId: 421614,
      timeout: 100000,
    },
    polygon_amoy: {
      eid: 40267, // LayerZero EndpointId for Polygon Amoy
      url: process.env.POLYGON_AMOY_RPC_URL || "https://polygon-amoy.g.alchemy.com/v2/XbQHw6D9rpWAAEQoJpvoF",
      accounts: process.env.SEPOLIA_PRIVATE_KEY ? [process.env.SEPOLIA_PRIVATE_KEY] : [],
      chainId: 80002,
      timeout: 100000,
    },
  },
  paths: {
    sources: "./contracts",
    scripts: "./scripts",
    cache: "./cache",
    artifacts: "./artifacts",
  },
};
