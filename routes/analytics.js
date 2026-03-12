const express = require('express');
const router = express.Router();
const Doctor = require('../models/Doctor');
const Order = require('../models/Order');
const Visit = require('../models/Visit');
const AbandonedCheckout = require('../models/AbandonedCheckout');
const auth = require('../middleware/auth');

// GET /api/analytics/overview
// Main dashboard summary cards
router.get('/overview', auth, async (req, res) => {
  try {
    const [
      totalDoctors,
      activeDoctors,
      totalOrders,
      totalVisits,
      totalAbandoned,
      revenueResult
    ] = await Promise.all([
      Doctor.countDocuments(),
      Doctor.countDocuments({ isActive: true }),
      Order.countDocuments({ status: { $ne: 'cancelled' } }),
      Visit.countDocuments(),
      AbandonedCheckout.countDocuments({ converted: false }),
      Order.aggregate([
        { $match: { status: { $ne: 'cancelled' } } },
        { $group: { _id: null, total: { $sum: '$orderAmount' } } }
      ])
    ]);

    const totalRevenue = revenueResult[0]?.total || 0;
    const conversionRate = totalVisits > 0 ? ((totalOrders / totalVisits) * 100).toFixed(1) : 0;

    res.json({
      success: true,
      data: {
        totalDoctors,
        activeDoctors,
        totalOrders,
        totalVisits,
        totalAbandoned,
        totalRevenue,
        conversionRate
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET /api/analytics/top-doctors
// Leaderboard of top performing doctors
router.get('/top-doctors', auth, async (req, res) => {
  try {
    const { by = 'revenue', limit = 10 } = req.query;

    const sortField = {
      revenue: 'stats.totalRevenue',
      orders: 'stats.totalOrders',
      visits: 'stats.totalVisits',
    }[by] || 'stats.totalRevenue';

    const doctors = await Doctor.find({ isActive: true })
      .sort({ [sortField]: -1 })
      .limit(Number(limit))
      .select('name email doctorCode specialty city stats referralLink');

    res.json({ success: true, data: doctors });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET /api/analytics/orders-over-time
// For a chart - orders per day for last 30 days
router.get('/orders-over-time', auth, async (req, res) => {
  try {
    const { days = 30 } = req.query;
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - Number(days));

    const data = await Order.aggregate([
      { $match: { createdAt: { $gte: startDate }, status: { $ne: 'cancelled' } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          orders: { $sum: 1 },
          revenue: { $sum: '$orderAmount' }
        }
      },
      { $sort: { _id: 1 } }
    ]);

    res.json({ success: true, data });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET /api/analytics/recent-orders
router.get('/recent-orders', auth, async (req, res) => {
  try {
    const orders = await Order.find()
      .populate('doctorId', 'name doctorCode')
      .sort({ createdAt: -1 })
      .limit(20);

    res.json({ success: true, data: orders });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
