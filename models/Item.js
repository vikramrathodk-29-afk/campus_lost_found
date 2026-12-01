const mongoose = require('mongoose');

const CATEGORIES = ['Electronics', 'ID & Cards', 'Books & Notes', 'Bags', 'Keys', 'Clothing', 'Accessories', 'Other'];

const itemSchema = new mongoose.Schema({
  title: { type: String, required: [true, 'Title is required.'], trim: true, maxlength: 80 },
  category: { type: String, enum: { values: CATEGORIES, message: 'Choose a valid category.' }, required: true },
  description: { type: String, required: [true, 'Description is required.'], trim: true, maxlength: 600 },
  location: { type: String, required: [true, 'Location is required.'], trim: true, maxlength: 80 },
  date: { type: Date, required: [true, 'Date is required.'] },
  type: { type: String, enum: ['lost', 'found'], required: true },
  status: { type: String, enum: ['open', 'claimed', 'returned'], default: 'open' },
  image: { type: String, default: '' },
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }
}, { timestamps: true });

module.exports = mongoose.model('Item', itemSchema);
module.exports.CATEGORIES = CATEGORIES;
