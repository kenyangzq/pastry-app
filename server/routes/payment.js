const express = require('express');
const router = express.Router();

// Initialize Stripe with secret key
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY || 'sk_test_your_test_key');

const db = require('../db');

// Create a payment intent for an order
router.post('/create-payment-intent', async (req, res) => {
  try {
    const { items, customerEmail } = req.body;

    if (!items || items.length === 0) {
      return res.status(400).json({ error: 'No items provided' });
    }

    // Calculate total amount from items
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

      totalAmount += inventoryItem.price * orderItem.quantity;
      orderItems.push({
        id: inventoryItem.id,
        name: inventoryItem.name,
        price: inventoryItem.price,
        quantity: orderItem.quantity
      });
    }

    // Stripe expects amount in cents
    const amountInCents = Math.round(totalAmount * 100);

    // Create a Payment Intent
    const paymentIntent = await stripe.paymentIntents.create({
      amount: amountInCents,
      currency: 'usd',
      automatic_payment_methods: {
        enabled: true,
      },
      metadata: {
        items: JSON.stringify(orderItems.map(item => ({
          id: item.id,
          quantity: item.quantity
        })))
      },
      receipt_email: customerEmail || undefined,
    });

    res.json({
      clientSecret: paymentIntent.client_secret,
      paymentIntentId: paymentIntent.id,
      amount: totalAmount,
      items: orderItems
    });
  } catch (error) {
    console.error('Error creating payment intent:', error);
    res.status(500).json({ error: 'Failed to create payment intent' });
  }
});

// Confirm payment and create order
router.post('/confirm-payment', async (req, res) => {
  try {
    const { paymentIntentId, customerName, customerEmail, customerPhone } = req.body;

    if (!paymentIntentId || !customerName) {
      return res.status(400).json({ error: 'Payment intent ID and customer name are required' });
    }

    // Retrieve the payment intent from Stripe
    const paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentId);

    if (paymentIntent.status !== 'succeeded') {
      return res.status(400).json({
        error: 'Payment not completed',
        status: paymentIntent.status
      });
    }

    // Parse items from metadata
    const items = JSON.parse(paymentIntent.metadata.items);
    const totalAmount = paymentIntent.amount / 100;

    // Update inventory and build order items
    const orderItems = [];
    for (const item of items) {
      const inventoryItem = await db.getInventoryItem(item.id);

      if (!inventoryItem) {
        return res.status(400).json({ error: `Item ${item.id} not found` });
      }

      // Update inventory
      await db.updateInventoryItem(item.id, {
        quantity: inventoryItem.quantity - item.quantity
      });

      orderItems.push({
        id: inventoryItem.id,
        name: inventoryItem.name,
        price: inventoryItem.price,
        quantity: item.quantity
      });
    }

    // Create the order
    const order = await db.createOrder({
      customerName,
      customerEmail,
      customerPhone,
      items: orderItems,
      totalAmount,
      paymentIntentId,
      paymentStatus: 'paid'
    });

    res.status(201).json(order);
  } catch (error) {
    console.error('Error confirming payment:', error);
    res.status(500).json({ error: 'Failed to confirm payment' });
  }
});

// Webhook to handle Stripe events (optional but recommended)
router.post('/webhook', express.raw({ type: 'application/json' }), async (req, res) => {
  const sig = req.headers['stripe-signature'];
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

  if (!webhookSecret) {
    console.log('Webhook secret not configured, skipping verification');
    return res.status(200).json({ received: true });
  }

  let event;

  try {
    event = stripe.webhooks.constructEvent(req.body, sig, webhookSecret);
  } catch (err) {
    console.error('Webhook signature verification failed:', err.message);
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  // Handle specific events
  switch (event.type) {
    case 'payment_intent.succeeded':
      console.log('Payment succeeded:', event.data.object.id);
      break;
    case 'payment_intent.payment_failed':
      console.log('Payment failed:', event.data.object.id);
      break;
    default:
      console.log(`Unhandled event type: ${event.type}`);
  }

  res.status(200).json({ received: true });
});

// Get Stripe publishable key (for frontend)
router.get('/config', (req, res) => {
  res.json({
    publishableKey: process.env.STRIPE_PUBLISHABLE_KEY || 'pk_test_your_test_key'
  });
});

module.exports = router;
