# LayerZero OFT POC v2 - MetaMask Integration

This is version 2 of the LayerZero OFT bridge with MetaMask integration where users connect their wallet and sign their own transactions.

## Key Differences from v1

- **No server wallet**: Users connect their own MetaMask wallet
- **User pays gas**: Users pay for both approval and bridge transaction gas fees
- **Decentralized**: No private keys stored on server
- **Better UX**: Clear transaction flow with wallet confirmations
- **Timeline UI**: Visual progress tracking for bridge transactions

## Setup

1. **Install dependencies:**
```bash
npm install --legacy-peer-deps
```

2. **Configure RPC endpoints:**
   - Copy `.env.example` to `.env`
   - Get free RPC URLs from [Alchemy](https://alchemy.com) or [Infura](https://infura.io)
   - Replace `YOUR_API_KEY` with your actual API keys for:
     - Sepolia
     - Base Sepolia
     - Arbitrum Sepolia
     - Polygon Amoy

3. **Start the server:**
```bash
npm start
```

4. **Access the application:**
   - Open http://localhost:3002
   - Connect your MetaMask wallet
   - Make sure you have testnet tokens for gas fees

## How It Works

### User Flow:
1. Connect MetaMask wallet
2. Select source and destination chains  
3. Enter amount to bridge
4. The app automatically switches networks if needed
5. Approve tokens (if needed) - sign transaction in MetaMask
6. Execute bridge - sign transaction and pay LayerZero fees + gas

### Architecture:
- **Backend**: Provides configuration, ABIs, and transaction building only
- **Frontend**: Handles all wallet interactions and transaction signing
- **Smart Contracts**: Pre-deployed LayerZero OFT adapters handle cross-chain messaging
- **No server wallet**: Fully client-side approach

## Supported Chains

- **Ethereum Sepolia** (testnet)
- **Base Sepolia** (testnet)
- **Arbitrum Sepolia** (testnet)  
- **Polygon Amoy** (testnet)

## Requirements

### For Users:
- **MetaMask wallet** installed
- **Testnet tokens** for gas fees:
  - ETH on Sepolia, Base Sepolia, Arbitrum Sepolia
  - POL/MATIC on Polygon Amoy
- **PCEE tokens** to bridge (available on all supported chains)

### For Developers:
- **Node.js** (v18+)
- **RPC endpoints** from Alchemy/Infura
- **No private keys** or wallet setup needed

## Getting Testnet Tokens

### Testnet ETH:
- **Sepolia**: https://sepoliafaucet.com/
- **Base Sepolia**: https://docs.base.org/docs/tools/network-faucets/
- **Arbitrum Sepolia**: https://faucet.quicknode.com/arbitrum/sepolia

### Testnet MATIC (for Polygon Amoy):
- **Polygon Faucet**: https://faucet.polygon.technology/

## Features

- ✅ **Full mesh connectivity** - bridge between any supported chains
- ✅ **Automatic network switching** - adds networks to MetaMask if needed
- ✅ **Real-time gas checking** - prevents failed transactions
- ✅ **Transaction timeline** - visual progress tracking
- ✅ **LayerZero Scan integration** - track cross-chain messages
- ✅ **Transaction history** - local storage of bridge history
- ✅ **Error handling** - helpful error messages for common issues

## Technical Stack

- **Frontend**: Vanilla JavaScript + Tailwind CSS
- **Web3**: ethers.js v6 with MetaMask integration
- **Backend**: Express.js (configuration only)
- **Smart Contracts**: LayerZero OFT with MintBurnAdapter pattern
- **Cross-chain**: LayerZero V2 protocol

## Running Both Versions

- v1 (server-assisted): Runs on port 3001
- v2 (client-side): Runs on port 3002

Both can run simultaneously for comparison.

## Architecture Overview

```
┌─────────────────┐    ┌──────────────────┐    ┌─────────────────┐
│   MetaMask      │    │   Frontend       │    │   Backend       │
│   (User Keys)   │◄──►│   (ethers.js)    │◄──►│   (Config Only) │
└─────────────────┘    └──────────────────┘    └─────────────────┘
                                │
                                ▼
                       ┌──────────────────┐
                       │  LayerZero OFT   │
                       │  Smart Contracts │
                       │  (Pre-deployed)  │
                       └──────────────────┘
```

The user's private keys never leave MetaMask, and the backend only provides configuration data and builds unsigned transactions for MetaMask to sign.