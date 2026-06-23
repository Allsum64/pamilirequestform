const path = require('path');
const express = require('express');
const cors = require('cors');

require('./seed');
const { uploadsDir } = require('./upload');
const usersRouter = require('./routes/users');
const requestsRouter = require('./routes/requests');

const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors());
app.use(express.json());
app.use('/uploads', express.static(uploadsDir));

app.use('/api/users', usersRouter);
app.use('/api/requests', requestsRouter);

app.get('/api/health', (req, res) => res.json({ ok: true }));

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: err.message || 'Internal server error' });
});

app.listen(PORT, () => {
  console.log(`Pamili Ministry Payment Requisition Form API listening on http://localhost:${PORT}`);
});
