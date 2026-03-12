const mongoose = require('mongoose');

const AbandonedCheckoutSchema = new mongoose.Schema({
  shopifyCheckoutId: { type: String, unique: true, sparse: true },

  doctorCode: { type: String, index: true },
  doctorId: { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor', index: true },

  patientEmail: { type: String, lowercase: true },
  patientName: { type: String },

  cartValue: { type: Number, default: 0 },
  currency: { type: String, default: 'INR' },

  // Did they eventually complete the purchase?
  converted: { type: Boolean, default: false },
  convertedOrderId: { type: mongoose.Schema.Types.ObjectId, ref: 'Order' },
  convertedAt: { type: Date },

  checkoutUrl: { type: String },
  items: [{
    name: String,
    quantity: Number,
    price: Number
  }],
}, {
  timestamps: true
});

module.exports = mongoose.model('AbandonedCheckout', AbandonedCheckoutSchema);
