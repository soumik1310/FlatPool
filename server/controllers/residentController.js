const mongoose = require('mongoose');
const User = require('../models/User');
const ServiceRequest = require('../models/ServiceRequest');
const Participation = require('../models/Participation');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const withLock = require('../utils/lock');

// Every query is scoped to the admin's own society (multi-tenancy).
const findResident = async (req) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw new ApiError(404, 'Resident not found');
  const resident = await User.findOne({ _id: req.params.id, society: req.user.society, role: 'resident' });
  if (!resident) throw new ApiError(404, 'Resident not found');
  return resident;
};

exports.list = asyncHandler(async (req, res) => {
  const filter = { society: req.user.society, role: 'resident' };
  if (req.query.status === 'pending') filter.approved = false;
  if (req.query.status === 'approved') filter.approved = true;
  const residents = await User.find(filter).sort({ createdAt: -1 });
  res.json(residents);
});

exports.approve = asyncHandler(async (req, res) => {
  const resident = await findResident(req);
  resident.approved = true;
  await resident.save();
  res.json(resident);
});

// Rejects a pending resident or removes an approved one (and their joins on open requests).
exports.remove = asyncHandler(async (req, res) => {
  const resident = await findResident(req);
  await withLock(String(req.user.society), async () => {
    const openIds = await ServiceRequest.find({ society: req.user.society, status: 'open' }).distinct('_id');
    await Participation.deleteMany({ user: resident._id, request: { $in: openIds } });
    await resident.deleteOne();
  });
  res.json({ message: 'Resident removed' });
});
