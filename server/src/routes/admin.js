const express = require('express');
const { isValidPin } = require('../middleware/adminAuth');

const router = express.Router();

router.post('/verify', (req, res) => {
  const { pin } = req.body || {};
  if (isValidPin(typeof pin === 'string' ? pin : String(pin || ''))) {
    return res.json({ valid: true });
  }
  return res.status(401).json({ valid: false, error: 'Invalid Admin PIN' });
});

module.exports = router;
