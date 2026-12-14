const { app, ensureReady } = require('../backend/server');

module.exports = async function handler(req, res) {
  try {
    if (!req.url.startsWith('/api/health')) {
      await ensureReady();
    }
    return app(req, res);
  } catch (err) {
    console.error('Vercel API initialization error:', err);
    return res.status(500).json({
      message: err.message || 'Server initialization failed.',
    });
  }
};
