const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { sendPasswordResetEmail } = require('../config/mailer');

function signToken(userId) {
  return jwt.sign(
    { id: userId },
    process.env.JWT_SECRET || 'socialconnect_dev_secret',
    { expiresIn: process.env.JWT_EXPIRE || '7d' }
  );
}

async function register(req, res, next) {
  try {
    const { fullName, username, email, password, confirmPassword } = req.body || {};

    if (
      typeof fullName !== 'string' ||
      typeof username !== 'string' ||
      typeof email !== 'string' ||
      typeof password !== 'string' ||
      !fullName.trim() ||
      !username.trim() ||
      !email.trim() ||
      !password
    ) {
      return res.status(400).json({ message: 'All fields are required.' });
    }

    if (fullName.trim().length < 2 || fullName.trim().length > 60) {
      return res.status(400).json({ message: 'Full name must be between 2 and 60 characters.' });
    }

    const normalizedUsername = username.trim().toLowerCase();
    if (!/^[a-z0-9._]{3,30}$/.test(normalizedUsername)) {
      return res.status(400).json({
        message: 'Username must be 3-30 characters and contain only letters, numbers, dots, or underscores.',
      });
    }

    const normalizedEmail = email.trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(normalizedEmail)) {
      return res.status(400).json({ message: 'Please provide a valid email address.' });
    }

    if (confirmPassword !== undefined && password !== confirmPassword) {
      return res.status(400).json({ message: 'Passwords do not match.' });
    }

    if (password.length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters.' });
    }

    const existing = await User.findOne({
      $or: [{ email: normalizedEmail }, { username: normalizedUsername }],
    });

    if (existing) {
      const conflictField = existing.email === normalizedEmail ? 'email' : 'username';
      return res.status(409).json({
        message: `That ${conflictField} is already registered.`,
      });
    }

    const user = await User.create({
      fullName: fullName.trim(),
      username: normalizedUsername,
      email: normalizedEmail,
      password,
    });

    const token = signToken(user._id);
    return res.status(200).json({
      token,
      user: user.toSafeObject(),
    });
  } catch (err) {
    next(err);
  }
}

async function login(req, res, next) {
  try {
    const { identifier, email, password } = req.body || {};
    const rawKey = typeof identifier === 'string' ? identifier : typeof email === 'string' ? email : '';
    const loginKey = rawKey.trim().toLowerCase();

    if (!loginKey || typeof password !== 'string' || !password) {
      return res.status(400).json({ message: 'Email/username and password are required.' });
    }

    const user = await User.findOne({
      $or: [{ email: loginKey }, { username: loginKey }],
    }).select('+password');

    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({ message: 'Invalid credentials.' });
    }

    user.lastSeen = new Date();
    await user.save({ validateBeforeSave: false });

    const token = signToken(user._id);
    return res.json({
      token,
      user: user.toSafeObject(),
    });
  } catch (err) {
    next(err);
  }
}

async function getMe(req, res, next) {
  try {
    const user = await User.findById(req.user._id)
      .select('-password')
      .populate('followers', 'fullName username avatar isVerified')
      .populate('following', 'fullName username avatar isVerified');

    if (!user) {
      return res.status(404).json({ message: 'User not found.' });
    }

    return res.json({ user });
  } catch (err) {
    next(err);
  }
}

async function logout(_req, res) {
  return res.json({ message: 'Logged out successfully.' });
}

async function forgotPassword(req, res, next) {
  try {
    const { email } = req.body || {};
    if (typeof email !== 'string' || !email.trim()) {
      return res.status(400).json({ message: 'Please enter your email address.' });
    }

    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      return res.status(400).json({ message: 'Please provide a valid email address.' });
    }

    const user = await User.findOne({ email: email.trim().toLowerCase() });
    if (!user) {
      return res.status(404).json({ message: 'No account found with that email address.' });
    }

    const rawToken = crypto.randomInt(100000, 1000000).toString();
    const hashedToken = crypto.createHash('sha256').update(rawToken).digest('hex');

    user.resetPasswordToken = hashedToken;
    user.resetPasswordExpire = new Date(Date.now() + 15 * 60 * 1000);
    await user.save({ validateBeforeSave: false });

    const clientBase = (req.headers.origin || process.env.CLIENT_URL || 'http://localhost:5173').replace(/\/$/, '');
    const resetUrl = `${clientBase}/forgot-password?token=${rawToken}`;

    let mailResult;
    try {
      mailResult = await sendPasswordResetEmail({
        to: user.email,
        fullName: user.fullName,
        resetToken: rawToken,
        resetUrl,
      });
    } catch (mailErr) {
      user.resetPasswordToken = undefined;
      user.resetPasswordExpire = undefined;
      await user.save({ validateBeforeSave: false });
      return res.status(502).json({
        message:
          mailErr.friendlyMessage ||
          'Failed to send password reset email. Please check your SMTP configuration.',
      });
    }

    const responsePayload = {
      message:
        mailResult.mode === 'smtp'
          ? `6-digit reset code sent to ${user.email}. Please check your inbox.`
          : mailResult.mode === 'ethereal'
            ? `Test reset email sent for ${user.email}. Check the Ethereal preview or code below.`
            : '6-digit reset code generated. It expires in 15 minutes.',
      deliveryMode: mailResult.mode,
      ...(mailResult.previewUrl ? { previewUrl: mailResult.previewUrl } : {}),
    };

    if (process.env.NODE_ENV !== 'production' && mailResult.mode !== 'smtp') {
      responsePayload.resetToken = rawToken;
    }

    return res.json(responsePayload);
  } catch (err) {
    next(err);
  }
}

async function resetPassword(req, res, next) {
  try {
    const { token, password, confirmPassword } = req.body || {};
    if (typeof token !== 'string' || !token.trim() || typeof password !== 'string' || !password) {
      return res.status(400).json({ message: 'Reset token and new password are required.' });
    }

    if (confirmPassword !== undefined && password !== confirmPassword) {
      return res.status(400).json({ message: 'Passwords do not match.' });
    }

    if (password.length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters.' });
    }

    const hashedToken = crypto.createHash('sha256').update(token.trim()).digest('hex');
    const user = await User.findOne({
      resetPasswordToken: hashedToken,
      resetPasswordExpire: { $gt: new Date() },
    }).select('+password');

    if (!user) {
      return res.status(400).json({ message: 'Invalid or expired reset token.' });
    }

    user.password = password;
    user.resetPasswordToken = undefined;
    user.resetPasswordExpire = undefined;
    await user.save();

    const authToken = signToken(user._id);
    return res.json({
      message: 'Password reset successful.',
      token: authToken,
      user: user.toSafeObject(),
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  register,
  login,
  getMe,
  logout,
  forgotPassword,
  resetPassword,
};
