const mongoose = require('mongoose');

// Tracks every time someone visits via a doctor's referral link
const VisitSchema = new mongoose.Schema({
  doctorCode: { type: String, required: true, index: true },
  doctorId: { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor', index: true },

  // Patient identification (best effort - before they place an order)
  sessionId: { type: String }, // from cookie/localStorage
  patientEmail: { type: String, lowercase: true },
  patientName: { type: String },

  // Meta
  ipAddress: { type: String },
  userAgent: { type: String },
  referrerUrl: { type: String },
  landingPage: { type: String },
}, {
  timestamps: true
});

module.exports = mongoose.model('Visit', VisitSchema);
