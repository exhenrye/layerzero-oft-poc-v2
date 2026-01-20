// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "./ProtoCoinEEOFT.sol";

/**
 * @title ProtoCoinEEOFTv2
 * @notice Adds DVN configuration capability to fix the testnet issue
 */
contract ProtoCoinEEOFTv2 is ProtoCoinEEOFT {
    
    // Events
    event DVNConfigUpdated(uint32 dstEid, address dvn);
    event ExecutorConfigUpdated(uint32 dstEid, address executor);
    
    /**
     * @notice Configure DVN for a destination chain
     * @param _dstEid Destination endpoint ID
     * @param _dvn DVN address to use
     * @param _executor Executor address to use
     */
    function configureDVN(
        uint32 _dstEid,
        address _dvn,
        address _executor
    ) external onlyRole(DEFAULT_ADMIN_ROLE) {
        require(address(lzEndpoint) != address(0), "Endpoint not set");
        
        // Get the send library
        address sendLib = lzEndpoint.getSendLibrary(address(this), _dstEid);
        require(sendLib != address(0), "No send library");
        
        // Prepare the config params
        // Config type 2 is ULN config
        bytes memory ulnConfig = abi.encode(
            uint64(1),    // confirmations
            uint8(1),     // requiredDVNCount
            uint8(0),     // optionalDVNCount
            uint8(0),     // optionalDVNThreshold
            toAddressArray(_dvn),  // requiredDVNs
            new address[](0)       // optionalDVNs
        );
        
        // Config type 1 is Executor config
        bytes memory executorConfig = abi.encode(
            uint32(10000), // maxMessageSize
            _executor      // executor address
        );
        
        // Call setConfig on the send library
        IMessageLibManager(sendLib).setConfig(
            address(this),
            _buildConfigParams(_dstEid, ulnConfig, executorConfig)
        );
        
        emit DVNConfigUpdated(_dstEid, _dvn);
        emit ExecutorConfigUpdated(_dstEid, _executor);
    }
    
    /**
     * @notice Helper to create address array
     */
    function toAddressArray(address _addr) private pure returns (address[] memory) {
        address[] memory arr = new address[](1);
        arr[0] = _addr;
        return arr;
    }
    
    /**
     * @notice Helper to build config params
     */
    function _buildConfigParams(
        uint32 _dstEid,
        bytes memory _ulnConfig,
        bytes memory _executorConfig
    ) private pure returns (IMessageLibManager.SetConfigParam[] memory) {
        IMessageLibManager.SetConfigParam[] memory params = new IMessageLibManager.SetConfigParam[](2);
        
        params[0] = IMessageLibManager.SetConfigParam({
            dstEid: _dstEid,
            configType: 2, // ULN config
            config: _ulnConfig
        });
        
        params[1] = IMessageLibManager.SetConfigParam({
            dstEid: _dstEid,
            configType: 1, // Executor config
            config: _executorConfig
        });
        
        return params;
    }
}

// Interface for the message lib manager
interface IMessageLibManager {
    struct SetConfigParam {
        uint32 dstEid;
        uint32 configType;
        bytes config;
    }
    
    function setConfig(address oapp, SetConfigParam[] calldata params) external;
}