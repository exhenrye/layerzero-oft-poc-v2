// SPDX-License-Identifier: MIT
pragma solidity 0.8.22;

import { MintBurnOFTAdapter, IMintableBurnable } from "@layerzerolabs/oft-evm/contracts/MintBurnOFTAdapter.sol";
import { Ownable } from "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title ProtoCoinEEMintBurnAdapter
 * @notice MintBurnOFTAdapter wrapper for ProtoCoinEE token
 * @dev Simple wrapper that extends LayerZero's MintBurnOFTAdapter
 */
contract ProtoCoinEEMintBurnAdapter is MintBurnOFTAdapter {
    constructor(
        address _token,
        IMintableBurnable _minterBurner,
        address _lzEndpoint,
        address _owner
    ) MintBurnOFTAdapter(_token, _minterBurner, _lzEndpoint, _owner) Ownable(_owner) {}
}
