const db = require('./db');

function identifyUser(req, res, next) {
  const userId = Number(req.header('x-user-id'));
  if (!userId) return res.status(401).json({ error: 'Missing x-user-id header (simulated auth)' });
  const user = db.prepare('SELECT id, username, role, name FROM users WHERE id = ?').get(userId);
  if (!user) return res.status(401).json({ error: 'Unknown simulated user' });
  req.user = user;
  next();
}

module.exports = { identifyUser };
