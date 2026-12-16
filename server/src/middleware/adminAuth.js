const crypto = require('crypto');

function getConfiguredPin() {
  return String(process.env.ADMIN_PIN || '123456').trim();
}

function isValidPin(providedPin) {
  if (!providedPin || typeof providedPin !== 'string') return false;
  const expected = Buffer.from(getConfiguredPin(), 'utf8');
  const provided = Buffer.from(providedPin.trim(), 'utf8');
  if (expected.length !== provided.length) return false;
  return crypto.timingSafeEqual(expected, provided);
}

function requireAdminPin(req, res, next) {
  const pin = req.headers['x-admin-pin'];
  if (!isValidPin(typeof pin === 'string' ? pin : '')) {
    return res.status(401).json({
      error: 'Invalid or missing Admin PIN',
      code: 'ADMIN_PIN_REQUIRED',
    });
  }
  return next();
}

module.exports = {
  getConfiguredPin,
  isValidPin,
  requireAdminPin,
};
