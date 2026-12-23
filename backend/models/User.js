const mongoose = require('mongoose');
const bcrypt = require('bcrypt');

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Please enter your name'],
    trim: true,
    minlength: [2, 'Name must be at least 2 characters long'],
    maxlength: [80, 'Name must be at most 80 characters long'],
  },
  email: {
    type: String,
    required: [true, 'Please enter your email'],
    unique: true,
    lowercase: true,
    trim: true,
    validate: {
      validator(v) {
        return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
      },
      message: 'Please enter a valid email address',
    },
  },
  googleId: { type: String, unique: true, sparse: true, select: false },
  password: {
    type: String,
    required: function () { return !this.googleId; },
    minlength: [6, 'Password must be at least 6 characters long'],
  },
  profilePicture: {
    type: String,
    default: '',
  },
  role: {
    type: String,
    enum: ['user', 'admin'],
    default: 'user',
  },
  resetPasswordToken: String,
  resetPasswordExpires: Date,
}, { timestamps: true });

userSchema.pre('save', async function () {
  if (!this.password || !this.isModified('password')) return;
  this.password = await bcrypt.hash(this.password, 10);
});

userSchema.statics.signup = async function (name, email, password) {
  const cleanName = typeof name === 'string' ? name.trim() : '';
  const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';

  if (!cleanName || !cleanEmail || !password) {
    throw new Error('All fields must be filled');
  }

  const exists = await this.findOne({ email: cleanEmail });
  if (exists) {
    throw new Error('Email already in use');
  }

  return this.create({ name: cleanName, email: cleanEmail, password });
};

module.exports = mongoose.model('User', userSchema);
