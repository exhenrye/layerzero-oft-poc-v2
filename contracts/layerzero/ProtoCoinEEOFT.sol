// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "../USDSM.sol";
import { ILayerZeroEndpointV2, MessagingFee, MessagingReceipt, Origin, MessagingParams } from "@layerzerolabs/lz-evm-protocol-v2/contracts/interfaces/ILayerZeroEndpointV2.sol";
import { IOFT, SendParam, OFTLimit, OFTReceipt, OFTFeeDetail } from "@layerzerolabs/oft-evm/contracts/interfaces/IOFT.sol";
import { OFTMsgCodec } from "@layerzerolabs/oft-evm/contracts/libs/OFTMsgCodec.sol";

/**
 * @title ProtoCoinEEOFT
 * @notice ProtoCoinEE with LayerZero OFT cross-chain capability
 * @dev Extends USDSM and adds OFT functionality without inheriting OApp
 *      This allows upgradeable proxy compatibility
 */
contract ProtoCoinEEOFT is USDSM, IOFT {
    using OFTMsgCodec for bytes;
    using OFTMsgCodec for bytes32;

    // OFT Constants
    uint16 public constant SEND = 1;
    uint16 public constant SEND_AND_CALL = 2;
    uint256 public constant DECIMAL_CONVERSION_RATE = 10 ** 12; // 18 - 6 decimals

    // LayerZero state (stored, not immutable, for proxy compatibility)
    ILayerZeroEndpointV2 public lzEndpoint;
    address public delegate;
    mapping(uint32 => bytes32) public peers; // eid => peer address

    // Enforced options per message type and eid
    mapping(uint32 => mapping(uint16 => bytes)) public enforcedOptions;

    // Storage gap for future upgrades
    uint256[45] private __gap_oft;

    // Custom errors
    error OnlyEndpoint();
    error OnlyPeer();
    error NoPeer();
    error InvalidDelegate();

    // Events (from IOFT interface)
    event PeerSet(uint32 eid, bytes32 peer);
    event EnforcedOptionSet(uint32 eid, uint16 msgType, bytes options);

    /// @notice Initialize OFT functionality (call after upgrade)
    function initializeOFT(address _lzEndpoint, address _delegate) public reinitializer(2) {
        require(_lzEndpoint != address(0), "Invalid endpoint");
        require(_delegate != address(0), "Invalid delegate");
        lzEndpoint = ILayerZeroEndpointV2(_lzEndpoint);
        delegate = _delegate;
    }

    /// @notice Setup OFT (admin fallback if reinitializer fails)
    function setupOFT(address _lzEndpoint, address _delegate) external onlyRole(DEFAULT_ADMIN_ROLE) {
        require(address(lzEndpoint) == address(0), "Already configured");
        require(_lzEndpoint != address(0), "Invalid endpoint");
        require(_delegate != address(0), "Invalid delegate");
        lzEndpoint = ILayerZeroEndpointV2(_lzEndpoint);
        delegate = _delegate;
    }

    // ============ Admin Functions ============

    function setPeer(uint32 _eid, bytes32 _peer) external onlyRole(DEFAULT_ADMIN_ROLE) {
        peers[_eid] = _peer;
        emit PeerSet(_eid, _peer);
    }

    function setEnforcedOptions(uint32 _eid, uint16 _msgType, bytes calldata _options)
        external onlyRole(DEFAULT_ADMIN_ROLE)
    {
        enforcedOptions[_eid][_msgType] = _options;
        emit EnforcedOptionSet(_eid, _msgType, _options);
    }

    function setDelegate(address _delegate) external onlyRole(DEFAULT_ADMIN_ROLE) {
        if (_delegate == address(0)) revert InvalidDelegate();
        delegate = _delegate;
        lzEndpoint.setDelegate(_delegate);
    }

    // ============ IOFT Interface ============

    function oftVersion() external pure returns (bytes4 interfaceId, uint64 version) {
        return (type(IOFT).interfaceId, 1);
    }

    function token() external view returns (address) {
        return address(this);
    }

    function approvalRequired() external pure returns (bool) {
        return false;
    }

    function sharedDecimals() public pure returns (uint8) {
        return 6;
    }

    // ============ OFT Core Functions ============

    function quoteOFT(SendParam calldata _sendParam)
        external
        view
        returns (OFTLimit memory oftLimit, OFTFeeDetail[] memory oftFeeDetails, OFTReceipt memory oftReceipt)
    {
        oftLimit = OFTLimit(0, type(uint64).max);
        oftFeeDetails = new OFTFeeDetail[](0);

        (uint256 amountSentLD, uint256 amountReceivedLD) = _debitView(
            _sendParam.amountLD,
            _sendParam.minAmountLD
        );
        oftReceipt = OFTReceipt(amountSentLD, amountReceivedLD);
    }

    function quoteSend(SendParam calldata _sendParam, bool _payInLzToken)
        external
        view
        returns (MessagingFee memory msgFee)
    {
        (bytes memory message, bytes memory options) = _buildMsgAndOptions(_sendParam);
        return lzEndpoint.quote(
            MessagingParams(_sendParam.dstEid, peers[_sendParam.dstEid], message, options, _payInLzToken),
            address(this)
        );
    }

    function send(
        SendParam calldata _sendParam,
        MessagingFee calldata _fee,
        address _refundAddress
    ) external payable returns (MessagingReceipt memory msgReceipt, OFTReceipt memory oftReceipt) {
        if (peers[_sendParam.dstEid] == bytes32(0)) revert NoPeer();

        // Debit tokens (burn)
        (uint256 amountSentLD, uint256 amountReceivedLD) = _debit(
            msg.sender,
            _sendParam.amountLD,
            _sendParam.minAmountLD
        );

        // Build message
        (bytes memory message, bytes memory options) = _buildMsgAndOptions(_sendParam);

        // Send via LayerZero
        msgReceipt = lzEndpoint.send{value: msg.value}(
            MessagingParams(_sendParam.dstEid, peers[_sendParam.dstEid], message, options, _fee.lzTokenFee > 0),
            _refundAddress
        );

        oftReceipt = OFTReceipt(amountSentLD, amountReceivedLD);

        emit OFTSent(msgReceipt.guid, _sendParam.dstEid, msg.sender, amountSentLD, amountReceivedLD);
    }

    // ============ LayerZero Receiver ============

    function lzReceive(
        Origin calldata _origin,
        bytes32 _guid,
        bytes calldata _message,
        address /*_executor*/,
        bytes calldata /*_extraData*/
    ) external payable {
        if (msg.sender != address(lzEndpoint)) revert OnlyEndpoint();
        if (peers[_origin.srcEid] != _origin.sender) revert OnlyPeer();

        // Decode message
        bytes32 toBytes = _message.sendTo();
        address to = address(uint160(uint256(toBytes)));
        uint64 amountSD = _message.amountSD();
        uint256 amountLD = amountSD * DECIMAL_CONVERSION_RATE;

        // Credit tokens (mint)
        uint256 amountReceivedLD = _credit(to, amountLD);

        emit OFTReceived(_guid, _origin.srcEid, to, amountReceivedLD);
    }

    function allowInitializePath(Origin calldata _origin) external view returns (bool) {
        return peers[_origin.srcEid] == _origin.sender;
    }

    function nextNonce(uint32 /*_srcEid*/, bytes32 /*_sender*/) external pure returns (uint64) {
        return 0; // Not using ordered delivery
    }

    // ============ Internal Functions ============

    function _debitView(uint256 _amountLD, uint256 _minAmountLD)
        internal
        pure
        returns (uint256 amountSentLD, uint256 amountReceivedLD)
    {
        // Remove dust (round down to shared decimals)
        amountSentLD = (_amountLD / DECIMAL_CONVERSION_RATE) * DECIMAL_CONVERSION_RATE;
        amountReceivedLD = amountSentLD;
        if (amountReceivedLD < _minAmountLD) revert SlippageExceeded(amountReceivedLD, _minAmountLD);
    }

    function _debit(address _from, uint256 _amountLD, uint256 _minAmountLD)
        internal
        returns (uint256 amountSentLD, uint256 amountReceivedLD)
    {
        require(!paused(), "Paused");
        require(!isBlacklisted[_from], "Blacklisted");

        (amountSentLD, amountReceivedLD) = _debitView(_amountLD, _minAmountLD);
        _burn(_from, amountSentLD);
    }

    function _credit(address _to, uint256 _amountLD) internal returns (uint256) {
        require(!paused(), "Paused");
        require(!isBlacklisted[_to], "Blacklisted");

        _mint(_to, _amountLD);
        return _amountLD;
    }

    function _buildMsgAndOptions(SendParam calldata _sendParam)
        internal
        view
        returns (bytes memory message, bytes memory options)
    {
        uint64 amountSD = uint64(_sendParam.amountLD / DECIMAL_CONVERSION_RATE);

        if (_sendParam.composeMsg.length > 0) {
            message = abi.encodePacked(_sendParam.to, amountSD, bytes32(uint256(uint160(msg.sender))), _sendParam.composeMsg);
        } else {
            message = abi.encodePacked(_sendParam.to, amountSD);
        }

        // Combine enforced options with user options
        bytes memory enforced = enforcedOptions[_sendParam.dstEid][SEND];
        if (enforced.length > 0 && _sendParam.extraOptions.length > 0) {
            options = abi.encodePacked(enforced, _sendParam.extraOptions);
        } else if (enforced.length > 0) {
            options = enforced;
        } else {
            options = _sendParam.extraOptions;
        }
    }
}
