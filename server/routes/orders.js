const express = require('express');
const router = express.Router();
const db = require('../db');

// POST create a new order
router.post('/', async (req, res) => {
  try {
    const { customerName, customerEmail, customerPhone, items } = req.body;

    if (!customerName || !items || items.length === 0) {
      return res.status(400).json({ error: 'Customer name and items are required' });
    }

    // Validate and update inventory
    let totalAmount = 0;
    const orderItems = [];

    for (const orderItem of items) {
      const inventoryItem = await db.getInventoryItem(orderItem.id);

      if (!inventoryItem) {
        return res.status(400).json({ error: `Item ${orderItem.id} not found` });
      }

      if (inventoryItem.quantity < orderItem.quantity) {
        return res.status(400).json({
          error: `Insufficient stock for ${inventoryItem.name}. Available: ${inventoryItem.quantity}`
        });
      }

      // Update inventory
      await db.updateInventoryItem(orderItem.id, {
        quantity: inventoryItem.quantity - orderItem.quantity
      });

      totalAmount += inventoryItem.price * orderItem.quantity;
      orderItems.push({
        id: inventoryItem.id,
        name: inventoryItem.name,
        price: inventoryItem.price,
        quantity: orderItem.quantity
      });
    }

    // Create order
    const order = await db.createOrder({
      customerName,
      customerEmail,
      customerPhone,
      items: orderItems,
      totalAmount
    });

    res.status(201).json(order);
  } catch (error) {
    console.error('Error creating order:', error);
    res.status(500).json({ error: 'Failed to create order' });
  }
});

// GET all orders (for admin)
router.get('/', async (req, res) => {
  try {
    const orders = await db.getOrders();
    res.json(orders);
  } catch (error) {
    console.error('Error fetching orders:', error);
    res.status(500).json({ error: 'Failed to fetch orders' });
  }
});

// PATCH update order status
router.patch('/:id/status', async (req, res) => {
  try {
    const { status } = req.body;
    const validStatuses = ['pending', 'confirmed', 'preparing', 'ready', 'completed', 'cancelled'];

    if (!validStatuses.includes(status)) {
      return res.status(400).json({ error: 'Invalid status' });
    }

    const order = await db.updateOrderStatus(req.params.id, status);
    if (!order) {
      return res.status(404).json({ error: 'Order not found' });
    }

    res.json(order);
  } catch (error) {
    console.error('Error updating order:', error);
    res.status(500).json({ error: 'Failed to update order' });
  }
});

module.exports = router;
