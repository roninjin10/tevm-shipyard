// SPDX-License-Identifier: MIT
pragma solidity 0.8.30;

// Single-product, single-buyer local fixture. Day is a controlled logical clock.
contract Countertop {
    uint256 public immutable price;
    uint256 public immutable window;
    uint256 public day;
    uint256 public bought;
    address public buyer;
    event Checkout(address indexed customer, uint256 amount, uint256 day);
    event Refunded(address indexed customer, uint256 amount, uint256 day);
    event Advanced(uint256 day);

    constructor(uint256 amount, uint256 daysAllowed) {
        price = amount;
        window = daysAllowed;
    }

    function checkout() external payable {
        require(buyer == address(0), "Already purchased");
        require(msg.value == price, "Wrong price");
        buyer = msg.sender;
        bought = day;
        emit Checkout(msg.sender, msg.value, day);
    }

    function advance(uint256 daysForward) external {
        day += daysForward;
        emit Advanced(day);
    }

    function refund() external {
        require(buyer == msg.sender, "No open order");
        require(day - bought <= window, "Refund window closed");
        buyer = address(0);
        bought = 0;
        (bool ok,) = msg.sender.call{value: price}("");
        require(ok, "Transfer failed");
        emit Refunded(msg.sender, price, day);
    }

    function inspect() external view returns(uint256, uint256, uint256, uint256, address) {
        return (price, window, day, bought, buyer);
    }
}
