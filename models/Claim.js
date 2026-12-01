const mongoose = require('mongoose');

const claimSchema = new mongoose.Schema({
  item: { type: mongoose.Schema.Types.ObjectId, ref: 'Item', required: true },
  claimant: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  message: { type: String, required: [true, 'Explain why this item is yours.'], trim: true, minlength: [10, 'Give at least 10 characters of detail.'], maxlength: 500 },
  status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' }
}, { timestamps: true });

claimSchema.index({ item: 1, claimant: 1 }, { unique: true }); // one claim per person per item
module.exports = mongoose.model('Claim', claimSchema);
