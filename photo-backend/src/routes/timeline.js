'use strict';
const express = require('express');
const { stmts } = require('../database');
const router = express.Router();

// GET /api/timeline -> { total, days: [{ date, count, hours: { "7": 24 } }] }
router.get('/timeline', (req, res) => {
  const days = new Map();
  let total = 0;
  for (const r of stmts.timeline.all()) {
    if (!days.has(r.date)) days.set(r.date, { date: r.date, count: 0, hours: {} });
    const d = days.get(r.date);
    d.count += r.n;
    if (r.hour !== null) d.hours[String(r.hour)] = r.n; // null = no camera time
    total += r.n;
  }
  res.set('Cache-Control', 'no-cache');
  res.json({ total, days: [...days.values()] });
});

module.exports = router;
