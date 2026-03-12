const mongoose = require('mongoose');

const OrderSchema = new mongoose.Schema({
  // Shopify data
  shopifyOrderId: { type: String, unique: true, sparse: true },
  shopifyOrderNumber: { type: String },

  // Attribution
  doctorCode: { type: String, index: true },
  doctorId: { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor', index: true },

  // Patient
  patientEmail: { type: String, lowercase: true },
  patientName: { type: String },
  patientPhone: { type: String },

  // Order details
  orderAmount: { type: Number, default: 0 },
  currency: { type: String, default: 'INR' },
  status: {
    type: String,
    enum: ['pending', 'confirmed', 'fulfilled', 'cancelled', 'refunded'],
    default: 'pending'
  },
  items: [{
    name: String,
    quantity: Number,
    price: Number
  }],

  // Source
  source: { type: String, enum: ['shopify_webhook', 'manual', 'api'], default: 'api' },
  rawShopifyData: { type: mongoose.Schema.Types.Mixed }, // store original webhook payload
}, {
  timestamps: true
});

module.exports = mongoose.model('Order', OrderSchema);
