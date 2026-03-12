const express = require('express');
const router = express.Router();
const Doctor = require('../models/Doctor');
const Order = require('../models/Order');
const Visit = require('../models/Visit');
const AbandonedCheckout = require('../models/AbandonedCheckout');
const auth = require('../middleware/auth');

// GET /api/doctors - List all doctors
router.get('/', auth, async (req, res) => {
  try {
    const { search, page = 1, limit = 20, isActive } = req.query;
    const query = {};

    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
        { doctorCode: { $regex: search, $options: 'i' } },
        { city: { $regex: search, $options: 'i' } },
      ];
    }

    if (isActive !== undefined) query.isActive = isActive === 'true';

    const total = await Doctor.countDocuments(query);
    const doctors = await Doctor.find(query)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit));

    res.json({
      success: true,
      data: doctors,
      pagination: { total, page: Number(page), limit: Number(limit), pages: Math.ceil(total / limit) }
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET /api/doctors/:id - Single doctor with full stats
router.get('/:id', auth, async (req, res) => {
  try {
    const doctor = await Doctor.findById(req.params.id);
    if (!doctor) return res.status(404).json({ success: false, message: 'Doctor not found' });

    // Fetch recent orders for this doctor
    const recentOrders = await Order.find({ doctorId: doctor._id })
      .sort({ createdAt: -1 })
      .limit(10);

    const recentVisits = await Visit.find({ doctorId: doctor._id })
      .sort({ createdAt: -1 })
      .limit(10);

    res.json({ success: true, data: { ...doctor.toObject(), recentOrders, recentVisits } });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// POST /api/doctors - Create doctor
router.post('/', auth, async (req, res) => {
  try {
    const { name, email, phone, specialty, city, notes } = req.body;

    if (!name || !email)
      return res.status(400).json({ success: false, message: 'Name and email are required' });

    const existing = await Doctor.findOne({ email });
    if (existing)
      return res.status(400).json({ success: false, message: 'A doctor with this email already exists' });

    const doctor = await Doctor.create({ name, email, phone, specialty, city, notes });

    res.status(201).json({
      success: true,
      message: 'Doctor created successfully',
      data: doctor
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// PUT /api/doctors/:id - Update doctor
router.put('/:id', auth, async (req, res) => {
  try {
    const { name, email, phone, specialty, city, notes, isActive } = req.body;

    const doctor = await Doctor.findByIdAndUpdate(
      req.params.id,
      { name, email, phone, specialty, city, notes, isActive },
      { new: true, runValidators: true }
    );

    if (!doctor) return res.status(404).json({ success: false, message: 'Doctor not found' });

    res.json({ success: true, message: 'Doctor updated', data: doctor });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// DELETE /api/doctors/:id - Soft delete (deactivate)
router.delete('/:id', auth, async (req, res) => {
  try {
    const doctor = await Doctor.findByIdAndUpdate(
      req.params.id,
      { isActive: false },
      { new: true }
    );
    if (!doctor) return res.status(404).json({ success: false, message: 'Doctor not found' });
    res.json({ success: true, message: 'Doctor deactivated' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
