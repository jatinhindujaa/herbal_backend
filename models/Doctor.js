const mongoose = require('mongoose');

// Generates readable unique 5-char codes like "A3X9K" — no external package needed
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function generateCode() {
  let code = '';
  for (let i = 0; i < 5; i++) {
    code += ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
  }
  return code;
}

const DoctorSchema = new mongoose.Schema({
  name:      { type: String, required: true, trim: true },
  email:     { type: String, required: true, unique: true, lowercase: true, trim: true },
  phone:     { type: String, trim: true },
  specialty: { type: String, trim: true },
  city:      { type: String, trim: true },

  doctorCode:   { type: String, unique: true },
  referralLink: { type: String },

  stats: {
    totalVisits:        { type: Number, default: 0 },
    totalPatients:      { type: Number, default: 0 },
    totalOrders:        { type: Number, default: 0 },
    totalRevenue:       { type: Number, default: 0 },
    abandonedCheckouts: { type: Number, default: 0 },
  },

  isActive: { type: Boolean, default: true },
  notes:    { type: String },
}, { timestamps: true });

// async pre-save (no next() needed in Mongoose 6+)
DoctorSchema.pre('save', async function() {
  if (!this.doctorCode) {
    let code;
    let exists = true;
    while (exists) {
      code = generateCode();
      exists = await mongoose.model('Doctor').findOne({ doctorCode: code });
    }
    this.doctorCode = code;
    this.referralLink = `https://www.herbalhillswellness.in/?doctor=${code}`;
  }
});

module.exports = mongoose.model('Doctor', DoctorSchema);
