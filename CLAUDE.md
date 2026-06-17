# LayerZero OFT POC - Claude Configuration

## Important Environment Variables

### RPC URLs (Alchemy)
Configured in `.env` (gitignored). See `.env.example` for the variable names:
- `SEPOLIA_RPC_URL`, `BASE_SEPOLIA_RPC_URL`, `ARBITRUM_SEPOLIA_RPC_URL`, `POLYGON_AMOY_RPC_URL`

### Private Key
- Deployer key lives in `.env` as `SEPOLIA_PRIVATE_KEY` (gitignored — never commit it).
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