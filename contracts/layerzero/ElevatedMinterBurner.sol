// SPDX-License-Identifier: MIT
pragma solidity 0.8.22;

import "@layerzerolabs/oft-evm/contracts/interfaces/IMintableBurnable.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";

/**
 * @title IUSDSM
 * @notice Interface for USDSM token's mint and burn functions
 */
interface IUSDSM is IERC20 {
    function mint(address to, uint256 amount, string calldata id) external;
    function burn(uint256 amount, string calldata id) external;
}

/**
 * @title ElevatedMinterBurner
 * @notice Intermediary contract that implements IMintableBurnable for USDSM token
 * @dev This contract must have MINTER_ROLE and BURNER_ROLE on the USDSM token
 *      It adapts USDSM's mint(to, amount, id) and burn(amount, id) to the standard
 *      IMintableBurnable interface: mint(to, amount) and burn(from, amount)
 */
contract ElevatedMinterBurner is IMintableBurnable {
    IUSDSM public immutable token;
    address public adapter; // The MintBurnOFTAdapter that can call mint/burn
    uint256 private nonce; // Used to generate unique IDs

    error OnlyAdapter();
    error InvalidAdapter();

    event AdapterSet(address indexed adapter);

    constructor(address _token) {
        require(_token != address(0), "Invalid token");
        token = IUSDSM(_token);
    }

    /**
     * @notice Set the adapter address (only callable once by deployer)
     * @param _adapter The MintBurnOFTAdapter address
     */
    function setAdapter(address _adapter) external {
        require(adapter == address(0), "Adapter already set");
        require(_adapter != address(0), "Invalid adapter");
        adapter = _adapter;
        emit AdapterSet(_adapter);
    }

    /**
     * @notice Mint tokens via USDSM's mint function
     * @param _to Recipient address
     * @param _amount Amount to mint
     * @dev Only callable by the authorized adapter
     *      Generates unique ID using nonce and block data
     */
    function mint(address _to, uint256 _amount) external override returns (bool) {
        if (msg.sender != adapter) revert OnlyAdapter();

        // Generate unique ID for USDSM's mint function
        string memory id = _generateId("mint");

        // Call USDSM's mint function
        token.mint(_to, _amount, id);

        return true;
    }

    /**
     * @notice Burn tokens via USDSM's burn function
     * @param _from Address to burn from
     * @param _amount Amount to burn
     * @dev Only callable by the authorized adapter
     *      First transfers tokens to this contract, then burns them
     */
    function burn(address _from, uint256 _amount) external override returns (bool) {
        if (msg.sender != adapter) revert OnlyAdapter();

        // Transfer tokens from user to this contract first
        // (MintBurnOFTAdapter should have already called token.approve())
        require(
            token.transferFrom(_from, address(this), _amount),
            "Transfer failed"
        );

        // Generate unique ID for USDSM's burn function
        string memory id = _generateId("burn");

        // Burn the tokens (this contract needs BURNER_ROLE)
        token.burn(_amount, id);

        return true;
    }

    /**
     * @notice Generate a unique ID for mint/burn operations
     * @param _operation The operation type ("mint" or "burn")
     * @return Unique string ID
     */
    function _generateId(string memory _operation) internal returns (string memory) {
        nonce++;
        return string(
            abi.encodePacked(
                _operation,
                "-lz-",
                _uint2str(block.chainid),
                "-",
                _uint2str(block.number),
                "-",
                _uint2str(nonce)
            )
        );
    }

    /**
     * @notice Convert uint to string
     * @param _i The uint to convert
     * @return String representation
     */
    function _uint2str(uint _i) internal pure returns (string memory) {
        if (_i == 0) {
            return "0";
        }
        uint j = _i;
        uint len;
        while (j != 0) {
            len++;
            j /= 10;
        }
        bytes memory bstr = new bytes(len);
        uint k = len;
        while (_i != 0) {
            k = k-1;
            uint8 temp = (48 + uint8(_i - _i / 10 * 10));
            bytes1 b1 = bytes1(temp);
            bstr[k] = b1;
            _i /= 10;
        }
        return string(bstr);
    }
}
