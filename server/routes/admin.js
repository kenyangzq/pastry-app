const express = require('express');
const router = express.Router();
const db = require('../db');

// Simple admin authentication middleware
// In production, use proper authentication (Azure AD, JWT, etc.)
const adminAuth = (req, res, next) => {
  const adminKey = req.headers['x-admin-key'];
  const validKey = process.env.ADMIN_KEY || 'admin123';

  if (adminKey !== validKey) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  next();
};

// GET all inventory (including out of stock)
router.get('/inventory', adminAuth, async (req, res) => {
  try {
    const inventory = await db.getAllInventory();
    res.json(inventory);
  } catch (error) {
    console.error('Error fetching inventory:', error);
    res.status(500).json({ error: 'Failed to fetch inventory' });
  }
});

// POST create new inventory item
router.post('/inventory', adminAuth, async (req, res) => {
  try {
    const { name, description, price, quantity, category, imageUrl } = req.body;

    if (!name || price === undefined || quantity === undefined || !category) {
      return res.status(400).json({ error: 'Name, price, quantity, and category are required' });
    }

    const item = await db.createInventoryItem({
      name,
      description: description || '',
      price: parseFloat(price),
      quantity: parseInt(quantity),
      category,
      imageUrl: imageUrl || ''
    });

    res.status(201).json(item);
  } catch (error) {
    console.error('Error creating item:', error);
    res.status(500).json({ error: 'Failed to create item' });
  }
});

// PUT update inventory item
router.put('/inventory/:id', adminAuth, async (req, res) => {
  try {
    const { name, description, price, quantity, category, imageUrl } = req.body;
    const updates = {};

    if (name !== undefined) updates.name = name;
    if (description !== undefined) updates.description = description;
    if (price !== undefined) updates.price = parseFloat(price);
    if (quantity !== undefined) updates.quantity = parseInt(quantity);
    if (category !== undefined) updates.category = category;
    if (imageUrl !== undefined) updates.imageUrl = imageUrl;

    const item = await db.updateInventoryItem(req.params.id, updates);
    if (!item) {
      return res.status(404).json({ error: 'Item not found' });
    }

    res.json(item);
  } catch (error) {
    console.error('Error updating item:', error);
    res.status(500).json({ error: 'Failed to update item' });
  }
});

// DELETE inventory item
router.delete('/inventory/:id', adminAuth, async (req, res) => {
  try {
    const deleted = await db.deleteInventoryItem(req.params.id);
    if (!deleted) {
      return res.status(404).json({ error: 'Item not found' });
    }
    res.json({ message: 'Item deleted successfully' });
  } catch (error) {
    console.error('Error deleting item:', error);
    res.status(500).json({ error: 'Failed to delete item' });
  }
});

// GET all orders
router.get('/orders', adminAuth, async (req, res) => {
  try {
    const orders = await db.getOrders();
    res.json(orders);
  } catch (error) {
    console.error('Error fetching orders:', error);
    res.status(500).json({ error: 'Failed to fetch orders' });
  }
});

// PATCH update order status
router.patch('/orders/:id/status', adminAuth, async (req, res) => {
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
