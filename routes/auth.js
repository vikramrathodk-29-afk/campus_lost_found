const router = require('express').Router();
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { protect } = require('../middleware/auth');

const sign = (user) => jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '7d' });
const publicUser = (u) => ({ id: u._id, name: u.name, email: u.email, department: u.department, role: u.role });

router.post('/register', async (req, res, next) => {
  try {
    const { name, email, password, department } = req.body;
    if (await User.findOne({ email: String(email || '').toLowerCase() }))
      return res.status(409).json({ message: 'An account with this email already exists.' });
    const user = await User.create({ name, email, password, department }); // role is never taken from the request
    res.status(201).json({ token: sign(user), user: publicUser(user) });
  } catch (e) { next(e); }
});

router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email: String(email || '').toLowerCase() }).select('+password');
    if (!user || !(await user.matches(String(password || ''))))
      return res.status(401).json({ message: 'Email or password is incorrect.' });
    res.json({ token: sign(user), user: publicUser(user) });
  } catch (e) { next(e); }
});

router.get('/me', protect, (req, res) => res.json({ user: publicUser(req.user) }));

module.exports = router;
