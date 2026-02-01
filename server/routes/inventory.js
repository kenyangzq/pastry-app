const express = require('express');
const router = express.Router();
const db = require('../db');

// Initialize database connection
db.initializeCosmosDB();

// GET all inventory (including sold out items)
router.get('/', async (req, res) => {
  try {
    const inventory = await db.getAllInventory();
    res.json(inventory);
  } catch (error) {
    console.error('Error fetching inventory:', error);
    res.status(500).json({ error: 'Failed to fetch inventory' });
  }
});

// GET single inventory item
router.get('/:id', async (req, res) => {
  try {
    const item = await db.getInventoryItem(req.params.id);
    if (!item) {
      return res.status(404).json({ error: 'Item not found' });
    }
    res.json(item);
  } catch (error) {
    console.error('Error fetching item:', error);
    res.status(500).json({ error: 'Failed to fetch item' });
  }
});

module.exports = router;
