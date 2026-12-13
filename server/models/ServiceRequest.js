const mongoose = require('mongoose');
const { STATUSES } = require('../utils/statusFlow');

const slabSchema = new mongoose.Schema(
  {
    minParticipants: { type: Number, required: true, min: 1 },
    price: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const serviceRequestSchema = new mongoose.Schema(
  {
    society: { type: mongoose.Schema.Types.ObjectId, ref: 'Society', required: true, index: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    service: { type: String, required: [true, 'Service is required'], trim: true, minlength: 2, maxlength: 80 },
    notes: { type: String, trim: true, maxlength: 500 },
    preferredDate: { type: Date },
    status: { type: String, enum: STATUSES, default: 'open' },
    // Filled in by the admin when the request is confirmed
    vendorName: { type: String, trim: true, maxlength: 80 },
    slabs: { type: [slabSchema], default: [] },
    participantCount: { type: Number },
    finalPrice: { type: Number },
    confirmedAt: { type: Date },
  },
  { timestamps: true }
);

serviceRequestSchema.index({ society: 1, status: 1, createdAt: -1 });

module.exports = mongoose.model('ServiceRequest', serviceRequestSchema);
