const mongoose = require('mongoose');
const toFlatKey = require('../utils/flatKey');

const participationSchema = new mongoose.Schema(
  {
    request: { type: mongoose.Schema.Types.ObjectId, ref: 'ServiceRequest', required: true, index: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    flat: { type: String, required: true, trim: true, uppercase: true },
    flatKey: { type: String },
  },
  { timestamps: true }
);

// One join per user and one join per flat for each request
participationSchema.index({ request: 1, user: 1 }, { unique: true });
// Partial, so records saved before flatKey existed do not collide with each other
participationSchema.index({ request: 1, flatKey: 1 }, { unique: true, partialFilterExpression: { flatKey: { $exists: true } } });

participationSchema.pre('validate', function setFlatKey() {
  this.flatKey = toFlatKey(this.flat);
});

module.exports = mongoose.model('Participation', participationSchema);
