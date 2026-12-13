const mongoose = require('mongoose');
const ServiceRequest = require('../models/ServiceRequest');
const Participation = require('../models/Participation');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { normalizeSlabs, priceForCount } = require('../utils/slabPricing');
const withLock = require('../utils/lock');
const toFlatKey = require('../utils/flatKey');
const { STATUSES, canTransition } = require('../utils/statusFlow');

// Loads a request only if it belongs to the caller's society, otherwise 404 (never reveals other societies).
const loadRequest = async (req) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw new ApiError(404, 'Request not found');
  const request = await ServiceRequest.findOne({ _id: req.params.id, society: req.user.society });
  if (!request) throw new ApiError(404, 'Request not found');
  return request;
};

// Changes to participants or status are serialised per society
const locked = (handler) => asyncHandler((req, res) => withLock(String(req.user.society), () => handler(req, res)));

// True when this user's flat is in, whether through them or a flatmate
const isMyFlat = (req, p) => Boolean(req.user.flat) && toFlatKey(p.flat) === toFlatKey(req.user.flat);

exports.list = asyncHandler(async (req, res) => {
  const filter = { society: req.user.society };
  if (req.query.status) {
    if (!STATUSES.includes(req.query.status)) throw new ApiError(400, 'Invalid status filter');
    filter.status = req.query.status;
  }

  const requests = await ServiceRequest.find(filter).sort({ createdAt: -1 }).populate('createdBy', 'name flat').lean();
  const joins = await Participation.find({ request: { $in: requests.map((r) => r._id) } })
    .select('request user flat')
    .lean();

  const counts = {};
  const mine = new Set();
  const myFlat = new Set();
  joins.forEach((p) => {
    const key = String(p.request);
    counts[key] = (counts[key] || 0) + 1;
    if (String(p.user) === String(req.user._id)) mine.add(key);
    if (isMyFlat(req, p)) myFlat.add(key);
  });

  res.json(
    requests.map((r) => ({ ...r, participantCount: counts[String(r._id)] || 0, joined: mine.has(String(r._id)), flatJoined: myFlat.has(String(r._id)) }))
  );
});

exports.getOne = asyncHandler(async (req, res) => {
  const request = await loadRequest(req);
  await request.populate('createdBy', 'name flat');
  const participants = await Participation.find({ request: request._id }).populate('user', 'name').sort({ createdAt: 1 });

  const count = participants.length;
  const joined = participants.some((p) => String(p.user?._id) === String(req.user._id));
  const currentPrice = request.slabs.length && count >= 1 ? priceForCount(request.slabs, count) : null;

  res.json({
    request,
    participants: participants.map((p) => ({ _id: p._id, name: p.user?.name, flat: p.flat })),
    participantCount: count,
    joined,
    flatJoined: participants.some((p) => isMyFlat(req, p)),
    currentPrice,
  });
});

exports.create = asyncHandler(async (req, res) => {
  const { service, notes, preferredDate } = req.body;
  const request = await ServiceRequest.create({
    society: req.user.society,
    createdBy: req.user._id,
    service,
    notes,
    preferredDate,
  });
  // The person who lodges a request is its first participant
  await Participation.create({ request: request._id, user: req.user._id, flat: req.user.flat });
  res.status(201).json(request);
});

exports.join = locked(async (req, res) => {
  const request = await loadRequest(req);
  if (request.status !== 'open') throw new ApiError(409, 'This request is no longer open for joining');

  // The account may have been removed while this join was waiting for the lock
  if (!(await User.exists({ _id: req.user._id }))) throw new ApiError(401, 'This account no longer exists');

  try {
    await Participation.create({ request: request._id, user: req.user._id, flat: req.user.flat });
  } catch (err) {
    if (err.code === 11000) throw new ApiError(409, 'Your flat has already joined this request');
    throw err;
  }
  res.status(201).json({ message: 'Joined' });
});

exports.leave = locked(async (req, res) => {
  const request = await loadRequest(req);
  if (request.status !== 'open') throw new ApiError(409, 'You can only leave while the request is open');

  const removed = await Participation.findOneAndDelete({ request: request._id, user: req.user._id });
  if (!removed) throw new ApiError(404, 'You have not joined this request');
  res.json({ message: 'Left' });
});

exports.confirm = locked(async (req, res) => {
  const request = await loadRequest(req);
  if (!canTransition(request.status, 'confirmed')) {
    throw new ApiError(409, `A ${request.status} request cannot be confirmed`);
  }

  const count = await Participation.countDocuments({ request: request._id });
  if (count < 1) throw new ApiError(409, 'Cannot confirm a request with no participants');

  let slabs;
  try {
    slabs = normalizeSlabs(req.body.slabs);
  } catch (err) {
    throw new ApiError(400, err.message);
  }

  request.vendorName = req.body.vendorName;
  request.slabs = slabs;
  request.participantCount = count;
  request.finalPrice = priceForCount(slabs, count);
  request.status = 'confirmed';
  request.confirmedAt = new Date();
  await request.save();

  res.json(request);
});

exports.updateStatus = locked(async (req, res) => {
  const request = await loadRequest(req);
  const { status } = req.body;
  if (!canTransition(request.status, status)) {
    throw new ApiError(409, `Cannot move a request from ${request.status} to ${status}`);
  }
  request.status = status;
  await request.save();
  res.json(request);
});
