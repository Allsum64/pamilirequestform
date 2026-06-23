const express = require('express');
const db = require('../db');

const router = express.Router();

router.get('/', (req, res) => {
  const users = db.prepare('SELECT id, username, role, name FROM users ORDER BY id').all();
  res.json(users);
});

router.get('/current', (req, res) => {
  const userId = Number(req.query.userId);
  if (!userId) return res.status(400).json({ error: 'userId query param required' });
  const user = db.prepare('SELECT id, username, role, name FROM users WHERE id = ?').get(userId);
  if (!user) return res.status(404).json({ error: 'User not found' });
  res.json(user);
});

module.exports = router;
