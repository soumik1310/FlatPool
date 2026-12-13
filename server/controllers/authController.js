const User = require('../models/User');
const Society = require('../models/Society');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const signToken = require('../utils/token');

// Shape returned to the client. Only admins get to see the society invite code.
const publicUser = async (user) => {
  await user.populate('society', 'name inviteCode');
  const obj = user.toJSON();
  if (user.role !== 'admin' && obj.society) delete obj.society.inviteCode;
  return obj;
};

exports.register = asyncHandler(async (req, res) => {
  const { name, email, password, flat, mode, societyName, inviteCode } = req.body;

  if (await User.exists({ email })) throw new ApiError(409, 'This email is already registered');

  let society;
  let role;
  let approved;

  if (mode === 'create') {
    society = await Society.create({ name: societyName });
    role = 'admin';
    approved = true;
  } else {
    society = await Society.findOne({ inviteCode: inviteCode.toUpperCase() });
    if (!society) throw new ApiError(404, 'Invalid invite code');
    role = 'resident';
    approved = false;
  }

  let user;
  try {
    user = await User.create({ name, email, password, flat, role, approved, society: society._id });
  } catch (err) {
    if (mode === 'create') await Society.deleteOne({ _id: society._id }); // avoid orphan society
    throw err;
  }

  res.status(201).json({ token: signToken(user._id), user: await publicUser(user) });
});

exports.login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email }).select('+password');

  if (!user || !(await user.matchPassword(password))) {
    throw new ApiError(401, 'Incorrect email or password');
  }

  res.json({ token: signToken(user._id), user: await publicUser(user) });
});

exports.me = asyncHandler(async (req, res) => {
  res.json({ user: await publicUser(req.user) });
});
