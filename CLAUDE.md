# LayerZero OFT POC - Claude Configuration

## Important Environment Variables

### RPC URLs (Alchemy)
These are Enea's Alchemy RPC endpoints for testing:
- **Sepolia**: `https://eth-sepolia.g.alchemy.com/v2/XbQHw6D9rpWAAEQoJpvoF`
- **Base Sepolia**: `https://base-sepolia.g.alchemy.com/v2/XbQHw6D9rpWAAEQoJpvoF`
- **Arbitrum Sepolia**: `https://arb-sepolia.g.alchemy.com/v2/XbQHw6D9rpWAAEQoJpvoF`
- **Polygon Amoy**: `https://polygon-amoy.g.alchemy.com/v2/XbQHw6D9rpWAAEQoJpvoF`

### Private Key
- Deployer wallet: `0x746a52ab15c0d85c826c6e0c2a2a6e9b55821d41a4835021c365f193acccc9c3`
- Address: `0x2B6D3bdFFFf573956c611a1Fc98c80548EE10f20`

### Contract Addresses
- **Sepolia ProtoCoinEE Proxy**: `0x15524f879f4A2C9a49CE384F1f92838758733794`
- **Base Sepolia ProtoCoinEE Proxy**: `0x5b404eAeEdc91178a4BE0C464e81BA19E98e4A3B`

## Project Overview
This is the LayerZero OFT proof-of-concept that enables cross-chain token transfers between:
- Ethereum Sepolia
- Base Sepolia
- Arbitrum Sepolia
- Polygon Amoy

## Running the Project
1. Install dependencies: `npm install --legacy-peer-deps`
2. Start the UI server: `npm run ui`
3. Access at: http://localhost:3001