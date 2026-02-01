import React, { useState, useEffect, createContext, useContext } from 'react';
import { BrowserRouter as Router, Routes, Route, Link, useLocation } from 'react-router-dom';
import './App.css';

// Context for cart
const CartContext = createContext();

export const useCart = () => useContext(CartContext);

// API service
const API_BASE = process.env.REACT_APP_API_URL || '';

const api = {
  getInventory: () => fetch(`${API_BASE}/api/inventory`).then(res => res.json()),
  createOrder: (order) => fetch(`${API_BASE}/api/orders`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(order)
  }).then(res => res.json()),

  // Admin endpoints
  getAdminInventory: (adminKey) => fetch(`${API_BASE}/api/admin/inventory`, {
    headers: { 'x-admin-key': adminKey }
  }).then(res => res.json()),
  getAdminOrders: (adminKey) => fetch(`${API_BASE}/api/admin/orders`, {
    headers: { 'x-admin-key': adminKey }
  }).then(res => res.json()),
  createInventoryItem: (adminKey, item) => fetch(`${API_BASE}/api/admin/inventory`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-admin-key': adminKey },
    body: JSON.stringify(item)
  }).then(res => res.json()),
  updateInventoryItem: (adminKey, id, item) => fetch(`${API_BASE}/api/admin/inventory/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', 'x-admin-key': adminKey },
    body: JSON.stringify(item)
  }).then(res => res.json()),
  deleteInventoryItem: (adminKey, id) => fetch(`${API_BASE}/api/admin/inventory/${id}`, {
    method: 'DELETE',
    headers: { 'x-admin-key': adminKey }
  }).then(res => res.json()),
  updateOrderStatus: (adminKey, id, status) => fetch(`${API_BASE}/api/admin/orders/${id}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', 'x-admin-key': adminKey },
    body: JSON.stringify({ status })
  }).then(res => res.json())
};

// Header Component
function Header() {
  const { cart } = useCart();
  const location = useLocation();
  const isAdmin = location.pathname.startsWith('/admin');
  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <header className="header">
      <div className="header-content">
        <Link to="/" className="logo">
          <span className="logo-icon">🥐</span>
          <span className="logo-text">Sweet Delights</span>
        </Link>
        <nav className="nav">
          <Link to="/" className={location.pathname === '/' ? 'active' : ''}>Menu</Link>
          {!isAdmin && (
            <Link to="/cart" className={`cart-link ${location.pathname === '/cart' ? 'active' : ''}`}>
              Cart
              {cartCount > 0 && <span className="cart-badge">{cartCount}</span>}
            </Link>
          )}
          <Link to="/admin" className={isAdmin ? 'active admin-link' : 'admin-link'}>Admin</Link>
        </nav>
      </div>
    </header>
  );
}

// Product Card Component
function ProductCard({ item, onAddToCart }) {
  const [adding, setAdding] = useState(false);

  const handleAdd = () => {
    setAdding(true);
    onAddToCart(item);
    setTimeout(() => setAdding(false), 500);
  };

  return (
    <div className="product-card">
      <div className="product-image">
        <img src={item.imageUrl || 'https://via.placeholder.com/300x200?text=Pastry'} alt={item.name} />
        <span className="product-category">{item.category}</span>
      </div>
      <div className="product-info">
        <h3>{item.name}</h3>
        <p className="product-description">{item.description}</p>
        <div className="product-footer">
          <span className="product-price">${item.price.toFixed(2)}</span>
          <span className="product-stock">{item.quantity} left</span>
        </div>
        <button
          className={`add-to-cart-btn ${adding ? 'adding' : ''}`}
          onClick={handleAdd}
          disabled={item.quantity === 0}
        >
          {item.quantity === 0 ? 'Out of Stock' : adding ? 'Added!' : 'Add to Cart'}
        </button>
      </div>
    </div>
  );
}

// Menu Page
function MenuPage() {
  const [inventory, setInventory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('All');
  const { addToCart } = useCart();

  useEffect(() => {
    loadInventory();
  }, []);

  const loadInventory = async () => {
    try {
      const data = await api.getInventory();
      setInventory(data);
    } catch (error) {
      console.error('Failed to load inventory:', error);
    } finally {
      setLoading(false);
    }
  };

  const categories = ['All', ...new Set(inventory.map(item => item.category))];
  const filteredItems = filter === 'All'
    ? inventory
    : inventory.filter(item => item.category === filter);

  if (loading) {
    return <div className="loading">Loading delicious pastries...</div>;
  }

  return (
    <div className="menu-page">
      <section className="hero">
        <h1>Freshly Baked Daily</h1>
        <p>Handcrafted pastries made with love and the finest ingredients</p>
      </section>

      <div className="filter-tabs">
        {categories.map(cat => (
          <button
            key={cat}
            className={`filter-tab ${filter === cat ? 'active' : ''}`}
            onClick={() => setFilter(cat)}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="product-grid">
        {filteredItems.map(item => (
          <ProductCard key={item.id} item={item} onAddToCart={addToCart} />
        ))}
      </div>

      {filteredItems.length === 0 && (
        <p className="no-items">No items available in this category</p>
      )}
    </div>
  );
}

// Cart Page
function CartPage() {
  const { cart, updateQuantity, removeFromCart, clearCart } = useCart();
  const [customerInfo, setCustomerInfo] = useState({
    name: '',
    email: '',
    phone: ''
  });
  const [orderPlaced, setOrderPlaced] = useState(false);
  const [orderDetails, setOrderDetails] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const total = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      const order = await api.createOrder({
        customerName: customerInfo.name,
        customerEmail: customerInfo.email,
        customerPhone: customerInfo.phone,
        items: cart.map(item => ({ id: item.id, quantity: item.quantity }))
      });

      if (order.error) {
        setError(order.error);
      } else {
        setOrderDetails(order);
        setOrderPlaced(true);
        clearCart();
      }
    } catch (err) {
      setError('Failed to place order. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (orderPlaced) {
    return (
      <div className="cart-page">
        <div className="order-success">
          <div className="success-icon">✓</div>
          <h2>Order Placed Successfully!</h2>
          <p>Thank you, {orderDetails.customerName}!</p>
          <p className="order-id">Order ID: {orderDetails.id}</p>
          <p>Total: ${orderDetails.totalAmount.toFixed(2)}</p>
          <Link to="/" className="btn-primary">Continue Shopping</Link>
        </div>
      </div>
    );
  }

  if (cart.length === 0) {
    return (
      <div className="cart-page">
        <div className="empty-cart">
          <span className="empty-icon">🛒</span>
          <h2>Your cart is empty</h2>
          <p>Add some delicious pastries!</p>
          <Link to="/" className="btn-primary">Browse Menu</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="cart-page">
      <h1>Your Cart</h1>

      <div className="cart-content">
        <div className="cart-items">
          {cart.map(item => (
            <div key={item.id} className="cart-item">
              <img src={item.imageUrl || 'https://via.placeholder.com/80'} alt={item.name} />
              <div className="cart-item-info">
                <h3>{item.name}</h3>
                <p className="cart-item-price">${item.price.toFixed(2)}</p>
              </div>
              <div className="quantity-controls">
                <button onClick={() => updateQuantity(item.id, item.quantity - 1)}>-</button>
                <span>{item.quantity}</span>
                <button onClick={() => updateQuantity(item.id, item.quantity + 1)}>+</button>
              </div>
              <button className="remove-btn" onClick={() => removeFromCart(item.id)}>×</button>
            </div>
          ))}
        </div>

        <div className="cart-summary">
          <h2>Order Summary</h2>
          <div className="summary-row">
            <span>Subtotal</span>
            <span>${total.toFixed(2)}</span>
          </div>
          <div className="summary-total">
            <span>Total</span>
            <span>${total.toFixed(2)}</span>
          </div>

          <form onSubmit={handleSubmit} className="checkout-form">
            <h3>Customer Information</h3>
            <input
              type="text"
              placeholder="Your Name *"
              value={customerInfo.name}
              onChange={e => setCustomerInfo({...customerInfo, name: e.target.value})}
              required
            />
            <input
              type="email"
              placeholder="Email"
              value={customerInfo.email}
              onChange={e => setCustomerInfo({...customerInfo, email: e.target.value})}
            />
            <input
              type="tel"
              placeholder="Phone"
              value={customerInfo.phone}
              onChange={e => setCustomerInfo({...customerInfo, phone: e.target.value})}
            />

            {error && <p className="error-message">{error}</p>}

            <button type="submit" className="btn-primary checkout-btn" disabled={submitting}>
              {submitting ? 'Placing Order...' : 'Place Order'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

// Admin Page
function AdminPage() {
  const [adminKey, setAdminKey] = useState(localStorage.getItem('adminKey') || '');
  const [authenticated, setAuthenticated] = useState(false);
  const [inventory, setInventory] = useState([]);
  const [orders, setOrders] = useState([]);
  const [activeTab, setActiveTab] = useState('inventory');
  const [editingItem, setEditingItem] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState({
    name: '', description: '', price: '', quantity: '', category: '', imageUrl: ''
  });

  const handleLogin = async (e) => {
    e.preventDefault();
    try {
      const data = await api.getAdminInventory(adminKey);
      if (data.error) {
        alert('Invalid admin key');
      } else {
        localStorage.setItem('adminKey', adminKey);
        setAuthenticated(true);
        setInventory(data);
        loadOrders();
      }
    } catch (err) {
      alert('Authentication failed');
    }
  };

  const loadInventory = async () => {
    const data = await api.getAdminInventory(adminKey);
    setInventory(data);
  };

  const loadOrders = async () => {
    const data = await api.getAdminOrders(adminKey);
    setOrders(data);
  };

  const handleSaveItem = async (e) => {
    e.preventDefault();
    try {
      if (editingItem) {
        await api.updateInventoryItem(adminKey, editingItem.id, formData);
      } else {
        await api.createInventoryItem(adminKey, formData);
      }
      loadInventory();
      setShowForm(false);
      setEditingItem(null);
      setFormData({ name: '', description: '', price: '', quantity: '', category: '', imageUrl: '' });
    } catch (err) {
      alert('Failed to save item');
    }
  };

  const handleDeleteItem = async (id) => {
    if (window.confirm('Are you sure you want to delete this item?')) {
      await api.deleteInventoryItem(adminKey, id);
      loadInventory();
    }
  };

  const handleUpdateOrderStatus = async (orderId, status) => {
    await api.updateOrderStatus(adminKey, orderId, status);
    loadOrders();
  };

  const openEditForm = (item) => {
    setEditingItem(item);
    setFormData({
      name: item.name,
      description: item.description,
      price: item.price.toString(),
      quantity: item.quantity.toString(),
      category: item.category,
      imageUrl: item.imageUrl || ''
    });
    setShowForm(true);
  };

  if (!authenticated) {
    return (
      <div className="admin-page">
        <div className="admin-login">
          <h1>Admin Access</h1>
          <form onSubmit={handleLogin}>
            <input
              type="password"
              placeholder="Enter admin key"
              value={adminKey}
              onChange={e => setAdminKey(e.target.value)}
              required
            />
            <button type="submit" className="btn-primary">Login</button>
          </form>
          <p className="hint">Default key: admin123</p>
        </div>
      </div>
    );
  }

  return (
    <div className="admin-page">
      <div className="admin-header">
        <h1>Admin Dashboard</h1>
        <button className="btn-secondary" onClick={() => {
          localStorage.removeItem('adminKey');
          setAuthenticated(false);
        }}>Logout</button>
      </div>

      <div className="admin-tabs">
        <button
          className={activeTab === 'inventory' ? 'active' : ''}
          onClick={() => setActiveTab('inventory')}
        >
          Inventory
        </button>
        <button
          className={activeTab === 'orders' ? 'active' : ''}
          onClick={() => { setActiveTab('orders'); loadOrders(); }}
        >
          Orders
        </button>
      </div>

      {activeTab === 'inventory' && (
        <div className="admin-inventory">
          <button className="btn-primary add-btn" onClick={() => {
            setEditingItem(null);
            setFormData({ name: '', description: '', price: '', quantity: '', category: '', imageUrl: '' });
            setShowForm(true);
          }}>
            + Add New Item
          </button>

          {showForm && (
            <div className="modal-overlay" onClick={() => setShowForm(false)}>
              <div className="modal" onClick={e => e.stopPropagation()}>
                <h2>{editingItem ? 'Edit Item' : 'Add New Item'}</h2>
                <form onSubmit={handleSaveItem}>
                  <input
                    type="text"
                    placeholder="Name *"
                    value={formData.name}
                    onChange={e => setFormData({...formData, name: e.target.value})}
                    required
                  />
                  <textarea
                    placeholder="Description"
                    value={formData.description}
                    onChange={e => setFormData({...formData, description: e.target.value})}
                  />
                  <input
                    type="number"
                    step="0.01"
                    placeholder="Price *"
                    value={formData.price}
                    onChange={e => setFormData({...formData, price: e.target.value})}
                    required
                  />
                  <input
                    type="number"
                    placeholder="Quantity *"
                    value={formData.quantity}
                    onChange={e => setFormData({...formData, quantity: e.target.value})}
                    required
                  />
                  <input
                    type="text"
                    placeholder="Category *"
                    value={formData.category}
                    onChange={e => setFormData({...formData, category: e.target.value})}
                    required
                  />
                  <input
                    type="url"
                    placeholder="Image URL"
                    value={formData.imageUrl}
                    onChange={e => setFormData({...formData, imageUrl: e.target.value})}
                  />
                  <div className="form-actions">
                    <button type="button" className="btn-secondary" onClick={() => setShowForm(false)}>Cancel</button>
                    <button type="submit" className="btn-primary">Save</button>
                  </div>
                </form>
              </div>
            </div>
          )}

          <table className="admin-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Category</th>
                <th>Price</th>
                <th>Quantity</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {inventory.map(item => (
                <tr key={item.id} className={item.quantity === 0 ? 'out-of-stock' : ''}>
                  <td>{item.name}</td>
                  <td>{item.category}</td>
                  <td>${item.price.toFixed(2)}</td>
                  <td>{item.quantity}</td>
                  <td>
                    <button className="btn-edit" onClick={() => openEditForm(item)}>Edit</button>
                    <button className="btn-delete" onClick={() => handleDeleteItem(item.id)}>Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {activeTab === 'orders' && (
        <div className="admin-orders">
          {orders.length === 0 ? (
            <p className="no-orders">No orders yet</p>
          ) : (
            <div className="orders-list">
              {orders.map(order => (
                <div key={order.id} className={`order-card status-${order.status}`}>
                  <div className="order-header">
                    <span className="order-id">Order #{order.id}</span>
                    <span className={`order-status ${order.status}`}>{order.status}</span>
                  </div>
                  <div className="order-details">
                    <p><strong>Customer:</strong> {order.customerName}</p>
                    {order.customerEmail && <p><strong>Email:</strong> {order.customerEmail}</p>}
                    {order.customerPhone && <p><strong>Phone:</strong> {order.customerPhone}</p>}
                    <p><strong>Date:</strong> {new Date(order.createdAt).toLocaleString()}</p>
                  </div>
                  <div className="order-items">
                    {order.items.map((item, idx) => (
                      <div key={idx} className="order-item">
                        <span>{item.name} x {item.quantity}</span>
                        <span>${(item.price * item.quantity).toFixed(2)}</span>
                      </div>
                    ))}
                  </div>
                  <div className="order-footer">
                    <span className="order-total">Total: ${order.totalAmount.toFixed(2)}</span>
                    <select
                      value={order.status}
                      onChange={e => handleUpdateOrderStatus(order.id, e.target.value)}
                    >
                      <option value="pending">Pending</option>
                      <option value="confirmed">Confirmed</option>
                      <option value="preparing">Preparing</option>
                      <option value="ready">Ready</option>
                      <option value="completed">Completed</option>
                      <option value="cancelled">Cancelled</option>
                    </select>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// Main App
function App() {
  const [cart, setCart] = useState(() => {
    const saved = localStorage.getItem('cart');
    return saved ? JSON.parse(saved) : [];
  });

  useEffect(() => {
    localStorage.setItem('cart', JSON.stringify(cart));
  }, [cart]);

  const addToCart = (item) => {
    setCart(prev => {
      const existing = prev.find(i => i.id === item.id);
      if (existing) {
        return prev.map(i =>
          i.id === item.id ? { ...i, quantity: i.quantity + 1 } : i
        );
      }
      return [...prev, { ...item, quantity: 1 }];
    });
  };

  const updateQuantity = (id, quantity) => {
    if (quantity <= 0) {
      removeFromCart(id);
      return;
    }
    setCart(prev => prev.map(i => i.id === id ? { ...i, quantity } : i));
  };

  const removeFromCart = (id) => {
    setCart(prev => prev.filter(i => i.id !== id));
  };

  const clearCart = () => setCart([]);

  return (
    <CartContext.Provider value={{ cart, addToCart, updateQuantity, removeFromCart, clearCart }}>
      <Router>
        <div className="app">
          <Header />
          <main className="main-content">
            <Routes>
              <Route path="/" element={<MenuPage />} />
              <Route path="/cart" element={<CartPage />} />
              <Route path="/admin" element={<AdminPage />} />
            </Routes>
          </main>
        </div>
      </Router>
    </CartContext.Provider>
  );
}

export default App;
