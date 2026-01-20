const express = require('express');
const { ethers } = require('ethers');
const { Options } = require('@layerzerolabs/lz-v2-utilities');
const path = require('path');
require('dotenv').config();

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, '../frontend')));

// CORS headers for development
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.sendStatus(200);
  next();
});

const CHAINS = {
  sepolia: {
    id: 11155111,
    name: 'Sepolia',
    rpcUrl: process.env.SEPOLIA_RPC_URL,
    eid: 40161,
    adapter: '0x6d7D99a7e719aB11f8AF2b69cc8DE68C1b31439F',
    minterBurner: '0x4d4C9b15A0d2840D40B77081628a7471f4f46224',
    token: '0x15524f879f4A2C9a49CE384F1f92838758733794',
    configured: true,
    connectedTo: ['baseSepolia', 'arbitrumSepolia', 'polygonAmoy'],
  },
  baseSepolia: {
    id: 84532,
    name: 'Base Sepolia',
    rpcUrl: process.env.BASE_SEPOLIA_RPC_URL,
    eid: 40245,
    adapter: '0xb2886243dDb0D0f3322FA1164d0cc1690C732275',
    minterBurner: '0xB3CAc8A748Be9D6e8D1D722062AC07cF7E4A0FA9',
    token: '0x5b404eAeEdc91178a4BE0C464e81BA19E98e4A3B',
    configured: true,
    connectedTo: ['sepolia', 'arbitrumSepolia', 'polygonAmoy'],
  },
  arbitrumSepolia: {
    id: 421614,
    name: 'Arbitrum Sepolia',
    rpcUrl: process.env.ARBITRUM_SEPOLIA_RPC_URL,
    eid: 40231,
    adapter: '0x46d82E977CAB15e142FaAC9377D5098D63a4987e',
    minterBurner: '0x2C74bD3469559C7AF718962192707828741D839f',
    token: '0x5b404eAeEdc91178a4BE0C464e81BA19E98e4A3B',
    configured: !!process.env.ARBITRUM_SEPOLIA_RPC_URL,
    connectedTo: ['sepolia', 'baseSepolia', 'polygonAmoy'],
  },
  polygonAmoy: {
    id: 80002,
    name: 'Polygon Amoy',
    rpcUrl: process.env.POLYGON_AMOY_RPC_URL,
    eid: 40267,
    adapter: '0x46d82E977CAB15e142FaAC9377D5098D63a4987e',
    minterBurner: '0x2C74bD3469559C7AF718962192707828741D839f',
    token: '0x5b404eAeEdc91178a4BE0C464e81BA19E98e4A3B',
    configured: !!process.env.POLYGON_AMOY_RPC_URL,
    connectedTo: ['sepolia', 'baseSepolia', 'arbitrumSepolia'],
  },
};

// Provide chain configuration to frontend
app.get('/api/config', (req, res) => {
  const config = {
    chains: {},
    abis: {
      token: [
        'function balanceOf(address) view returns (uint256)',
        'function allowance(address owner, address spender) view returns (uint256)',
        'function approve(address spender, uint256 amount) returns (bool)',
        'function decimals() view returns (uint8)',
        'function symbol() view returns (string)',
        'function totalSupply() view returns (uint256)',
      ],
      adapter: [
        'function send((uint32 dstEid, bytes32 to, uint256 amountLD, uint256 minAmountLD, bytes extraOptions, bytes composeMsg, bytes oftCmd) sendParam, (uint256 nativeFee, uint256 lzTokenFee) fee, address refundAddress) payable returns ((bytes32 guid, uint64 nonce, bytes receipt), (uint256 amountSentLD, uint256 amountReceivedLD))',
        'function quoteSend((uint32 dstEid, bytes32 to, uint256 amountLD, uint256 minAmountLD, bytes extraOptions, bytes composeMsg, bytes oftCmd) sendParam, bool payInLzToken) view returns ((uint256 nativeFee, uint256 lzTokenFee))',
        'event OFTSent(bytes32 indexed guid, uint32 indexed dstEid, address indexed from, uint256 amountSentLD, uint256 amountReceivedLD)'
      ],
      minterBurner: [
        'function burn(address from, uint256 amount) returns (bool)',
      ]
    }
  };

  // Only include configured chains with RPC URLs
  for (const [key, chain] of Object.entries(CHAINS)) {
    if (chain.configured && chain.rpcUrl) {
      config.chains[key] = {
        id: chain.id,
        name: chain.name,
        rpcUrl: chain.rpcUrl,
        eid: chain.eid,
        adapter: chain.adapter,
        minterBurner: chain.minterBurner,
        token: chain.token,
        connectedTo: chain.connectedTo
      };
    }
  }

  res.json(config);
});

// Get network overview - circulating supply and distribution across chains
app.get('/api/overview', async (req, res) => {
  try {
    const overview = {
      chains: {},
      totalSupply: 0
    };

    // Get total supply from Sepolia (main chain)
    const sepoliaChain = CHAINS.sepolia;
    const sepoliaProvider = new ethers.JsonRpcProvider(sepoliaChain.rpcUrl);
    const sepoliaToken = new ethers.Contract(
      sepoliaChain.token,
      ['function totalSupply() view returns (uint256)'],
      sepoliaProvider
    );
    
    const totalSupplyRaw = await sepoliaToken.totalSupply();
    const totalSupply = parseFloat(ethers.formatEther(totalSupplyRaw));

    // Get actual token distribution by checking total supply on each chain
    for (const [key, chain] of Object.entries(CHAINS)) {
      if (!chain.configured) continue;
      
      try {
        const provider = new ethers.JsonRpcProvider(chain.rpcUrl);
        const token = new ethers.Contract(
          chain.token,
          ['function totalSupply() view returns (uint256)'],
          provider
        );
        
        const chainSupply = await token.totalSupply();
        const chainSupplyEth = parseFloat(ethers.formatEther(chainSupply));
        
        overview.chains[key] = {
          name: chain.name,
          balance: chainSupplyEth.toFixed(4),
          balanceRaw: chainSupplyEth,
          configured: true
        };
        
        overview.totalSupply += chainSupplyEth;
      } catch (error) {
        console.error(`Failed to get supply for ${chain.name}:`, error);
        overview.chains[key] = {
          name: chain.name,
          balance: '0.0000',
          balanceRaw: 0,
          configured: true
        };
      }
    }

    // Calculate percentages
    for (const key of Object.keys(overview.chains)) {
      if (overview.chains[key].configured && overview.totalSupply > 0) {
        overview.chains[key].percentage = (
          (overview.chains[key].balanceRaw / overview.totalSupply) * 100
        ).toFixed(2);
      } else {
        overview.chains[key].percentage = '0.00';
      }
    }

    overview.totalSupply = overview.totalSupply.toFixed(4);
    res.json(overview);
  } catch (error) {
    console.error('Overview error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Quote fees for a bridge transaction
app.post('/api/quote', async (req, res) => {
  try {
    const { fromChain, toChain, amount, userAddress } = req.body;

    const from = CHAINS[fromChain];
    const to = CHAINS[toChain];

    if (!from?.configured || !to?.configured) {
      return res.status(400).json({ error: 'Chain not configured' });
    }

    // Create a provider to query the blockchain
    const provider = new ethers.JsonRpcProvider(from.rpcUrl);
    
    // Build the send parameters
    const amountLD = ethers.parseEther(amount.toString());
    const recipientBytes32 = ethers.zeroPadValue(userAddress, 32);
    
    const sendParam = {
      dstEid: to.eid,
      to: recipientBytes32,
      amountLD: amountLD,
      minAmountLD: amountLD,
      extraOptions: Options.newOptions().addExecutorLzReceiveOption(200000, 0).toHex(),
      composeMsg: '0x',
      oftCmd: '0x'
    };

    // Get quote from adapter contract
    const adapter = new ethers.Contract(
      from.adapter,
      ['function quoteSend((uint32 dstEid, bytes32 to, uint256 amountLD, uint256 minAmountLD, bytes extraOptions, bytes composeMsg, bytes oftCmd) sendParam, bool payInLzToken) view returns ((uint256 nativeFee, uint256 lzTokenFee))'],
      provider
    );

    const quote = await adapter.quoteSend(sendParam, false);
    const nativeFee = quote[0];
    const lzTokenFee = quote[1];

    res.json({
      nativeFee: ethers.formatEther(nativeFee),
      lzTokenFee: ethers.formatEther(lzTokenFee),
      totalFeeWei: nativeFee.toString()
    });
  } catch (error) {
    console.error('Quote error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Build transaction data for client to sign
app.post('/api/build-transaction', async (req, res) => {
  try {
    const { fromChain, toChain, amount, userAddress, type } = req.body;
    
    const from = CHAINS[fromChain];
    const to = CHAINS[toChain];
    
    if (!from?.configured || !to?.configured) {
      return res.status(400).json({ error: 'Chain not configured' });
    }

    const amountWei = ethers.parseEther(amount.toString());

    if (type === 'approve') {
      // Build approval transaction
      const iface = new ethers.Interface([
        'function approve(address spender, uint256 amount) returns (bool)'
      ]);
      
      const data = iface.encodeFunctionData('approve', [from.minterBurner, amountWei]);
      
      res.json({
        to: from.token,
        data: data,
        value: '0x0'
      });
    } else if (type === 'send') {
      // Build send transaction
      const recipientBytes32 = ethers.zeroPadValue(userAddress, 32);
      
      const sendParam = {
        dstEid: to.eid,
        to: recipientBytes32,
        amountLD: amountWei,
        minAmountLD: amountWei,
        extraOptions: Options.newOptions().addExecutorLzReceiveOption(200000, 0).toHex(),
        composeMsg: '0x',
        oftCmd: '0x'
      };

      // Get the native fee from quote first
      const provider = new ethers.JsonRpcProvider(from.rpcUrl);
      const adapter = new ethers.Contract(
        from.adapter,
        ['function quoteSend((uint32 dstEid, bytes32 to, uint256 amountLD, uint256 minAmountLD, bytes extraOptions, bytes composeMsg, bytes oftCmd) sendParam, bool payInLzToken) view returns ((uint256 nativeFee, uint256 lzTokenFee))'],
        provider
      );
      
      const quote = await adapter.quoteSend(sendParam, false);
      const nativeFee = quote[0];
      const lzTokenFee = quote[1];
      
      // Build the send transaction with correct signature including fee parameter
      const iface = new ethers.Interface([
        'function send((uint32 dstEid, bytes32 to, uint256 amountLD, uint256 minAmountLD, bytes extraOptions, bytes composeMsg, bytes oftCmd) sendParam, (uint256 nativeFee, uint256 lzTokenFee) fee, address refundAddress) payable returns ((bytes32 guid, uint64 nonce, bytes receipt), (uint256 amountSentLD, uint256 amountReceivedLD))'
      ]);
      
      const feeParam = {
        nativeFee: nativeFee,
        lzTokenFee: lzTokenFee
      };
      
      const data = iface.encodeFunctionData('send', [sendParam, feeParam, userAddress]);
      
      res.json({
        to: from.adapter,
        data: data,
        value: nativeFee.toString()
      });
    } else {
      res.status(400).json({ error: 'Invalid transaction type' });
    }
  } catch (error) {
    console.error('Build transaction error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', version: '2.0' });
});

const PORT = process.env.PORT || 3002;
app.listen(PORT, () => {
  console.log('');
  console.log('🌉 OFT Bridge v2 API running on http://localhost:' + PORT);
  console.log('📱 Frontend: http://localhost:' + PORT);
  console.log('');
});