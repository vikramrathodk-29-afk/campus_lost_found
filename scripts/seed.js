require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const User = require('../models/User');
const Item = require('../models/Item');
const Claim = require('../models/Claim');

const daysAgo = (n) => new Date(Date.now() - n * 86400000);

(async () => {
  await connectDB();
  await Promise.all([User.deleteMany({}), Item.deleteMany({}), Claim.deleteMany({})]);
  const admin = await User.create({ name: process.env.ADMIN_NAME || 'Portal Administrator', email: process.env.ADMIN_EMAIL || 'admin@saiuniversity.edu.in', password: process.env.ADMIN_PASSWORD || 'Admin@12345', role: 'admin' });
  const student = await User.create({ name: 'Demo Student', email: 'student@saiuniversity.edu.in', password: 'Student@123', department: 'Computer Science' });

  const rows = [
    ['Black Dell laptop bag', 'Bags', 'Black backpack with a Dell sticker and a blue water bottle in the side pocket.', 'Library, 2nd floor', 1, 'lost'],
    ['Student ID card', 'ID & Cards', 'ID card found near the canteen billing counter. Name partly rubbed off.', 'Canteen', 2, 'found'],
    ['Casio scientific calculator', 'Electronics', 'fx-991 calculator left on a desk after the maths exam.', 'Block B, Room 204', 3, 'found'],
    ['Bike key with red tag', 'Keys', 'Single bike key on a red rubber keychain.', 'Parking lot', 3, 'lost'],
    ['Wireless earbuds case', 'Electronics', 'White charging case, left earbud missing.', 'Seminar hall', 4, 'lost'],
    ['Data Structures notebook', 'Books & Notes', 'Spiral notebook with a green cover; name on the first page starts with "R".', 'Block A corridor', 5, 'found'],
    ['Grey hoodie', 'Clothing', 'Grey zip hoodie, size M, left on a bench.', 'Ground near the gym', 6, 'found'],
    ['Silver wrist watch', 'Accessories', 'Analog watch with a metal strap, lost after sports practice.', 'Sports complex', 7, 'lost'],
    ['Water bottle (steel)', 'Other', 'Blue steel bottle with a dent near the bottom.', 'Bus bay', 8, 'found'],
    ['Spectacles in black case', 'Accessories', 'Round-frame glasses in a hard black case.', 'Lab 3', 9, 'lost']
  ];
  await Item.insertMany(rows.map(([title, category, description, location, d, type], i) => ({
    title, category, description, location, type, date: daysAgo(d), owner: i % 2 ? student._id : admin._id
  })));
  console.log('Seeded 2 users and 10 items.');
  await mongoose.disconnect();
})().catch((e) => { console.error(e.message); process.exit(1); });
