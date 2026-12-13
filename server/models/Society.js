const mongoose = require('mongoose');
const crypto = require('crypto');

const generateCode = () => crypto.randomBytes(4).toString('hex').slice(0, 6).toUpperCase();

const societySchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, 'Society name is required'], trim: true, minlength: 2, maxlength: 80 },
    inviteCode: { type: String, unique: true, uppercase: true, default: generateCode },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Society', societySchema);
