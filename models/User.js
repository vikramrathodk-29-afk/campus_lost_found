const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  name: { type: String, required: [true, 'Name is required.'], trim: true, maxlength: 60 },
  email: { type: String, required: [true, 'Email is required.'], unique: true, lowercase: true, trim: true,
           match: [/^\S+@\S+\.\S+$/, 'Enter a valid email address.'] },
  password: { type: String, required: [true, 'Password is required.'], minlength: [8, 'Password must be at least 8 characters.'], select: false },
  department: { type: String, trim: true, maxlength: 60, default: '' },
  role: { type: String, enum: ['user', 'admin'], default: 'user' }
}, { timestamps: true });

userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, 10);
  next();
});
userSchema.methods.matches = function (plain) { return bcrypt.compare(plain, this.password); };

module.exports = mongoose.model('User', userSchema);
