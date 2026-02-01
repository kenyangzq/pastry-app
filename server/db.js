const { CosmosClient } = require('@azure/cosmos');

let client;
let database;
let inventoryContainer;
let ordersContainer;

// In-memory fallback for local development without Cosmos DB
let inMemoryInventory = [
  {
    id: '1',
    name: 'Croissant',
    description: 'Buttery, flaky French pastry',
    price: 3.50,
    quantity: 50,
    category: 'Pastries',
    imageUrl: 'https://images.unsplash.com/photo-1555507036-ab1f4038808a?w=400'
  },
  {
    id: '2',
    name: 'Chocolate Éclair',
    description: 'Choux pastry filled with cream and topped with chocolate',
    price: 4.50,
    quantity: 30,
    category: 'Pastries',
    imageUrl: 'https://images.unsplash.com/photo-1587668178277-295251f900ce?w=400'
  },
  {
    id: '3',
    name: 'Blueberry Muffin',
    description: 'Fresh blueberries baked in a fluffy muffin',
    price: 3.00,
    quantity: 40,
    category: 'Muffins',
    imageUrl: 'https://images.unsplash.com/photo-1607958996333-41aef7caefaa?w=400'
  },
  {
    id: '4',
    name: 'Cinnamon Roll',
    description: 'Soft, gooey roll with cinnamon and cream cheese frosting',
    price: 4.00,
    quantity: 25,
    category: 'Rolls',
    imageUrl: 'https://images.unsplash.com/photo-1609127102567-8a9a21dc27d8?w=400'
  },
  {
    id: '5',
    name: 'Apple Danish',
    description: 'Flaky pastry with sweet apple filling',
    price: 3.75,
    quantity: 35,
    category: 'Pastries',
    imageUrl: 'https://images.unsplash.com/photo-1568051243851-f9b136146e97?w=400'
  },
  {
    id: '6',
    name: 'Red Velvet Cupcake',
    description: 'Classic red velvet with cream cheese frosting',
    price: 3.50,
    quantity: 45,
    category: 'Cupcakes',
    imageUrl: 'https://images.unsplash.com/photo-1614707267537-b85aaf00c4b7?w=400'
  }
];

let inMemoryOrders = [];

const useCosmosDB = () => {
  return process.env.COSMOS_ENDPOINT && process.env.COSMOS_KEY;
};

const initializeCosmosDB = async () => {
  if (!useCosmosDB()) {
    console.log('Using in-memory storage (Cosmos DB not configured)');
    return;
  }

  try {
    client = new CosmosClient({
      endpoint: process.env.COSMOS_ENDPOINT,
      key: process.env.COSMOS_KEY
    });

    const { database: db } = await client.databases.createIfNotExists({
      id: process.env.COSMOS_DATABASE || 'pastry-db'
    });
    database = db;

    const { container: invContainer } = await database.containers.createIfNotExists({
      id: 'inventory',
      partitionKey: { paths: ['/category'] }
    });
    inventoryContainer = invContainer;

    const { container: ordContainer } = await database.containers.createIfNotExists({
      id: 'orders',
      partitionKey: { paths: ['/status'] }
    });
    ordersContainer = ordContainer;

    console.log('Connected to Azure Cosmos DB');

    // Seed initial data if inventory is empty
    const { resources } = await inventoryContainer.items.readAll().fetchAll();
    if (resources.length === 0) {
      for (const item of inMemoryInventory) {
        await inventoryContainer.items.create(item);
      }
      console.log('Seeded initial inventory data');
    }
  } catch (error) {
    console.error('Failed to connect to Cosmos DB:', error.message);
    console.log('Falling back to in-memory storage');
  }
};

// Inventory operations
const getInventory = async () => {
  if (!useCosmosDB() || !inventoryContainer) {
    return inMemoryInventory.filter(item => item.quantity > 0);
  }
  const { resources } = await inventoryContainer.items
    .query('SELECT * FROM c WHERE c.quantity > 0')
    .fetchAll();
  return resources;
};

const getAllInventory = async () => {
  if (!useCosmosDB() || !inventoryContainer) {
    return inMemoryInventory;
  }
  const { resources } = await inventoryContainer.items.readAll().fetchAll();
  return resources;
};

const getInventoryItem = async (id) => {
  if (!useCosmosDB() || !inventoryContainer) {
    return inMemoryInventory.find(item => item.id === id);
  }
  const { resources } = await inventoryContainer.items
    .query({ query: 'SELECT * FROM c WHERE c.id = @id', parameters: [{ name: '@id', value: id }] })
    .fetchAll();
  return resources[0];
};

const updateInventoryItem = async (id, updates) => {
  if (!useCosmosDB() || !inventoryContainer) {
    const index = inMemoryInventory.findIndex(item => item.id === id);
    if (index !== -1) {
      inMemoryInventory[index] = { ...inMemoryInventory[index], ...updates };
      return inMemoryInventory[index];
    }
    return null;
  }
  const item = await getInventoryItem(id);
  if (!item) return null;
  const updatedItem = { ...item, ...updates };
  const { resource } = await inventoryContainer.items.upsert(updatedItem);
  return resource;
};

const createInventoryItem = async (item) => {
  if (!useCosmosDB() || !inventoryContainer) {
    const newItem = { ...item, id: Date.now().toString() };
    inMemoryInventory.push(newItem);
    return newItem;
  }
  const { resource } = await inventoryContainer.items.create({
    ...item,
    id: Date.now().toString()
  });
  return resource;
};

const deleteInventoryItem = async (id) => {
  if (!useCosmosDB() || !inventoryContainer) {
    const index = inMemoryInventory.findIndex(item => item.id === id);
    if (index !== -1) {
      inMemoryInventory.splice(index, 1);
      return true;
    }
    return false;
  }
  const item = await getInventoryItem(id);
  if (!item) return false;
  await inventoryContainer.item(id, item.category).delete();
  return true;
};

// Order operations
const createOrder = async (order) => {
  const newOrder = {
    ...order,
    id: Date.now().toString(),
    status: 'pending',
    createdAt: new Date().toISOString()
  };

  if (!useCosmosDB() || !ordersContainer) {
    inMemoryOrders.push(newOrder);
    return newOrder;
  }
  const { resource } = await ordersContainer.items.create(newOrder);
  return resource;
};

const getOrders = async () => {
  if (!useCosmosDB() || !ordersContainer) {
    return inMemoryOrders.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }
  const { resources } = await ordersContainer.items
    .query('SELECT * FROM c ORDER BY c.createdAt DESC')
    .fetchAll();
  return resources;
};

const updateOrderStatus = async (id, status) => {
  if (!useCosmosDB() || !ordersContainer) {
    const order = inMemoryOrders.find(o => o.id === id);
    if (order) {
      order.status = status;
      return order;
    }
    return null;
  }
  const { resources } = await ordersContainer.items
    .query({ query: 'SELECT * FROM c WHERE c.id = @id', parameters: [{ name: '@id', value: id }] })
    .fetchAll();
  if (resources.length === 0) return null;
  const order = resources[0];
  const updatedOrder = { ...order, status };
  const { resource } = await ordersContainer.items.upsert(updatedOrder);
  return resource;
};

module.exports = {
  initializeCosmosDB,
  getInventory,
  getAllInventory,
  getInventoryItem,
  updateInventoryItem,
  createInventoryItem,
  deleteInventoryItem,
  createOrder,
  getOrders,
  updateOrderStatus
};
