const express = require('express');
const router = express.Router();
const Doctor = require('../models/Doctor');
const Visit = require('../models/Visit');
const Order = require('../models/Order');
const AbandonedCheckout = require('../models/AbandonedCheckout');

// POST /api/track/visit
// Called by the script on herbalhillswellness.in when someone lands via ?doctor=CODE
router.post('/visit', async (req, res) => {
  try {
    const { doctorCode, sessionId, landingPage, referrerUrl } = req.body;

    if (!doctorCode)
      return res.status(400).json({ success: false, message: 'doctorCode required' });

    const doctor = await Doctor.findOne({ doctorCode: doctorCode.toUpperCase(), isActive: true });
    if (!doctor)
      return res.status(404).json({ success: false, message: 'Invalid doctor code' });

    // Record the visit
    await Visit.create({
      doctorCode: doctor.doctorCode,
      doctorId: doctor._id,
      sessionId,
      landingPage,
      referrerUrl,
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });

    // Increment visit count
    await Doctor.findByIdAndUpdate(doctor._id, {
      $inc: { 'stats.totalVisits': 1 }
    });

    res.json({
      success: true,
      message: 'Visit tracked',
      doctor: {
        code: doctor.doctorCode,
        name: doctor.name
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// POST /api/track/order
// Called from Shopify webhook orders/create OR manually
router.post('/order', async (req, res) => {
  try {
    const {
      shopifyOrderId, shopifyOrderNumber,
      doctorCode, patientEmail, patientName, patientPhone,
      orderAmount, currency, status, items,
      source, rawShopifyData
    } = req.body;

    if (!doctorCode)
      return res.status(400).json({ success: false, message: 'doctorCode required' });

    const doctor = await Doctor.findOne({ doctorCode: doctorCode.toUpperCase() });
    if (!doctor)
      return res.status(404).json({ success: false, message: 'Doctor not found' });

    // Check for duplicate
    if (shopifyOrderId) {
      const existing = await Order.findOne({ shopifyOrderId });
      if (existing)
        return res.json({ success: true, message: 'Order already tracked', data: existing });
    }

    const order = await Order.create({
      shopifyOrderId, shopifyOrderNumber,
      doctorCode: doctor.doctorCode,
      doctorId: doctor._id,
      patientEmail, patientName, patientPhone,
      orderAmount: orderAmount || 0,
      currency: currency || 'INR',
      status: status || 'confirmed',
      items: items || [],
      source: source || 'api',
      rawShopifyData
    });

    // Update doctor stats
    await Doctor.findByIdAndUpdate(doctor._id, {
      $inc: {
        'stats.totalOrders': 1,
        'stats.totalRevenue': orderAmount || 0
      }
    });

    // If this was an abandoned checkout, mark it as converted
    if (patientEmail) {
      await AbandonedCheckout.findOneAndUpdate(
        { doctorId: doctor._id, patientEmail, converted: false },
        { converted: true, convertedOrderId: order._id, convertedAt: new Date() }
      );
    }

    res.status(201).json({ success: true, message: 'Order tracked', data: order });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// POST /api/track/abandoned
// Called from Shopify webhook checkouts/update
router.post('/abandoned', async (req, res) => {
  try {
    const { shopifyCheckoutId, doctorCode, patientEmail, patientName, cartValue, currency, checkoutUrl, items } = req.body;

    if (!doctorCode)
      return res.status(400).json({ success: false, message: 'doctorCode required' });

    const doctor = await Doctor.findOne({ doctorCode: doctorCode.toUpperCase() });
    if (!doctor)
      return res.status(404).json({ success: false, message: 'Doctor not found' });

    // Upsert - update if exists, create if not
    const checkout = await AbandonedCheckout.findOneAndUpdate(
      { shopifyCheckoutId },
      {
        shopifyCheckoutId,
        doctorCode: doctor.doctorCode,
        doctorId: doctor._id,
        patientEmail, patientName,
        cartValue: cartValue || 0,
        currency: currency || 'INR',
        checkoutUrl,
        items: items || []
      },
      { upsert: true, new: true }
    );

    // Only increment if this is a new abandoned checkout
    if (checkout.wasNew) {
      await Doctor.findByIdAndUpdate(doctor._id, {
        $inc: { 'stats.abandonedCheckouts': 1 }
      });
    }

    res.json({ success: true, message: 'Abandoned checkout tracked', data: checkout });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET /api/track/verify/:code
// Used by the Shopify script to verify a doctor code is valid before storing in localStorage
router.get('/verify/:code', async (req, res) => {
  try {
    const doctor = await Doctor.findOne({
      doctorCode: req.params.code.toUpperCase(),
      isActive: true
    }).select('doctorCode name specialty city');

    if (!doctor)
      return res.status(404).json({ success: false, valid: false });

    res.json({ success: true, valid: true, doctor });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
