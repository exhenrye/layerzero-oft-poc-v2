# LayerZero OFT POC v2 - WalletConnect Integration

This is version 2 of the LayerZero OFT bridge with full WalletConnect/MetaMask integration where users sign and pay for their own transactions.

## Key Differences from v1

- **No server wallet**: Users connect their own wallet (MetaMask, WalletConnect, etc.)
- **User pays gas**: Users pay for both approval and bridge transaction gas fees
- **Decentralized**: No private keys stored on server
- **Better UX**: Clear transaction flow with wallet confirmations

## Setup

1. Install dependencies:
```bash
npm install --legacy-peer-deps
```

2. Get a WalletConnect Project ID:
   - Go to https://cloud.walletconnect.com
   - Create a new project
   - Copy your Project ID

3. Update the Project ID in `frontend/index.html`:
   - Find line: `const projectId = 'YOUR_WALLETCONNECT_PROJECT_ID';`
   - Replace with your actual Project ID

4. Start the server:
```bash
npm start
```

5. Access the UI at http://localhost:3002

## How It Works

### User Flow:
1. Connect wallet via WalletConnect or MetaMask
2. Select source and destination chains
3. Enter amount to bridge
4. Approve tokens (if needed) - user signs and pays gas
5. Execute bridge - user signs and pays LayerZero fees + gas

### Architecture:
- **Backend**: Provides configuration, ABIs, and fee quotes only
- **Frontend**: Handles all wallet interactions and transaction signing
- **No server wallet**: Fully decentralized approach

## Supported Chains

- Ethereum Sepolia
- Base Sepolia  
- Arbitrum Sepolia
- Polygon Amoy

## Requirements

Users need:
- Tokens on the source chain
- ETH for gas on the source chain
- A Web3 wallet (MetaMask, WalletConnect compatible wallet, etc.)

## Running Both Versions

- v1 (server-assisted): Runs on port 3001
- v2 (fully decentralized): Runs on port 3002

Both can run simultaneously for comparison.