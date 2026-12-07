'use strict';
const express = require('express');
const router = express.Router();

// Public: must return exactly { status: "ok" } (the frontend's offline detection uses it).
router.get('/health', (req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json({ status: 'ok' });
});

module.exports = router;
