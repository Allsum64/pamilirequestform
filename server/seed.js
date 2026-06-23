const db = require('./db');

const users = [
  { username: 'requestor1', role: 'Requestor', name: 'Maria Santos' },
  { username: 'coordinator1', role: 'Coordinator', name: 'James Reyes' },
  { username: 'accountant1', role: 'Accountant', name: 'Liza Cruz' },
  { username: 'treasurer1', role: 'Treasurer', name: 'Daniel Tan' }
];

const insert = db.prepare('INSERT INTO users (username, role, name) VALUES (?, ?, ?)');
const countRow = db.prepare('SELECT COUNT(*) AS c FROM users').get();

if (countRow.c === 0) {
  const tx = db.transaction(() => {
    users.forEach((u) => insert.run(u.username, u.role, u.name));
  });
  tx();
  console.log('Seeded mock users.');
} else {
  console.log('Users already seeded, skipping.');
}
