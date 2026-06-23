const express = require('express');
const db = require('../db');
const { upload } = require('../upload');
const { identifyUser } = require('../middleware');
const { STATUS } = require('../statuses');

const router = express.Router();
router.use(identifyUser);

function logAudit(requestId, userId, action, fromStatus, toStatus, comments, signature) {
  db.prepare(
    `INSERT INTO audit_logs (request_id, user_id, action, from_status, to_status, comments, signature)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(requestId, userId, action, fromStatus, toStatus, comments || null, signature || null);
}

function isValidSignature(signature) {
  return typeof signature === 'string' && signature.startsWith('data:image/');
}

function canActOn(role, status) {
  if (role === 'Coordinator') return status === STATUS.PENDING_COORDINATOR;
  if (role === 'Accountant')
    return status === STATUS.PENDING_ACCOUNTANT || status === STATUS.ACQUITTAL_PENDING_ACCOUNTANT;
  if (role === 'Treasurer')
    return status === STATUS.PENDING_TREASURER || status === STATUS.ACQUITTAL_PENDING_TREASURER;
  return false;
}

function serializeRequest(reqRow, currentUser) {
  return {
    ...reqRow,
    canAct: canActOn(currentUser.role, reqRow.status),
    isOwner: reqRow.requestor_id === currentUser.id
  };
}

// GET /api/requests - all requests visible to current user, annotated with canAct/isOwner
router.get('/', (req, res) => {
  const user = req.user;
  let rows;
  if (user.role === 'Requestor') {
    rows = db
      .prepare(
        `SELECT pr.*, u.name AS requestor_name FROM purchase_requests pr
         JOIN users u ON u.id = pr.requestor_id
         WHERE pr.requestor_id = ? ORDER BY pr.updated_at DESC`
      )
      .all(user.id);
  } else {
    rows = db
      .prepare(
        `SELECT pr.*, u.name AS requestor_name FROM purchase_requests pr
         JOIN users u ON u.id = pr.requestor_id
         ORDER BY pr.updated_at DESC`
      )
      .all();
  }
  res.json(rows.map((r) => serializeRequest(r, user)));
});

// GET /api/requests/:id - full detail
router.get('/:id', (req, res) => {
  const id = Number(req.params.id);
  const request = db
    .prepare(
      `SELECT pr.*, u.name AS requestor_name, u.username AS requestor_username FROM purchase_requests pr
       JOIN users u ON u.id = pr.requestor_id WHERE pr.id = ?`
    )
    .get(id);
  if (!request) return res.status(404).json({ error: 'Request not found' });

  if (req.user.role === 'Requestor' && request.requestor_id !== req.user.id) {
    return res.status(403).json({ error: 'Not your request' });
  }

  const items = db.prepare('SELECT * FROM request_items WHERE request_id = ? ORDER BY id').all(id);
  const attachments = db
    .prepare('SELECT * FROM attachments WHERE request_id = ? ORDER BY id')
    .all(id);
  const logs = db
    .prepare(
      `SELECT al.*, u.name AS user_name, u.role AS user_role FROM audit_logs al
       JOIN users u ON u.id = al.user_id WHERE al.request_id = ? ORDER BY al.timestamp ASC`
    )
    .all(id);

  res.json({ ...serializeRequest(request, req.user), items, attachments, logs });
});

// POST /api/requests - create new request (Requestor only)
router.post('/', upload.array('quotes', 10), (req, res) => {
  if (req.user.role !== 'Requestor') {
    return res.status(403).json({ error: 'Only requestors can create requests' });
  }
  const { title, description, signature } = req.body;
  let items = [];
  try {
    items = JSON.parse(req.body.items || '[]');
  } catch {
    return res.status(400).json({ error: 'Invalid items payload' });
  }
  if (!title || !title.trim()) return res.status(400).json({ error: 'Title is required' });
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'At least one line item is required' });
  }
  if (!isValidSignature(signature)) {
    return res.status(400).json({ error: 'Requestor signature is required' });
  }

  const totalEstimated = items.reduce(
    (sum, it) => sum + Number(it.quantity || 0) * Number(it.estimated_unit_price || 0),
    0
  );

  const tx = db.transaction(() => {
    const result = db
      .prepare(
        `INSERT INTO purchase_requests (title, description, requestor_id, status, total_estimated_amount)
         VALUES (?, ?, ?, ?, ?)`
      )
      .run(title.trim(), description || '', req.user.id, STATUS.PENDING_COORDINATOR, totalEstimated);
    const requestId = result.lastInsertRowid;

    const insertItem = db.prepare(
      `INSERT INTO request_items (request_id, item_name, quantity, estimated_unit_price, total_price)
       VALUES (?, ?, ?, ?, ?)`
    );
    items.forEach((it) => {
      const qty = Number(it.quantity || 0);
      const price = Number(it.estimated_unit_price || 0);
      insertItem.run(requestId, it.item_name, qty, price, qty * price);
    });

    const insertAttachment = db.prepare(
      `INSERT INTO attachments (request_id, file_path, file_name, file_type) VALUES (?, ?, ?, ?)`
    );
    (req.files || []).forEach((f) => {
      insertAttachment.run(requestId, f.filename, f.originalname, 'quote');
    });

    logAudit(requestId, req.user.id, 'CREATE', null, STATUS.PENDING_COORDINATOR, null, signature);
    return requestId;
  });

  const requestId = tx();
  res.status(201).json({ id: requestId });
});

// PUT /api/requests/:id - update/resubmit a rejected request (Requestor, owner only)
router.put('/:id', upload.array('quotes', 10), (req, res) => {
  const id = Number(req.params.id);
  const request = db.prepare('SELECT * FROM purchase_requests WHERE id = ?').get(id);
  if (!request) return res.status(404).json({ error: 'Request not found' });
  if (request.requestor_id !== req.user.id) {
    return res.status(403).json({ error: 'Not your request' });
  }
  if (request.status !== STATUS.REJECTED) {
    return res.status(400).json({ error: 'Only rejected requests can be edited/resubmitted' });
  }

  const { title, description } = req.body;
  let items = [];
  try {
    items = JSON.parse(req.body.items || '[]');
  } catch {
    return res.status(400).json({ error: 'Invalid items payload' });
  }
  if (!title || !title.trim()) return res.status(400).json({ error: 'Title is required' });
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'At least one line item is required' });
  }

  const totalEstimated = items.reduce(
    (sum, it) => sum + Number(it.quantity || 0) * Number(it.estimated_unit_price || 0),
    0
  );

  const tx = db.transaction(() => {
    db.prepare(
      `UPDATE purchase_requests SET title = ?, description = ?, status = ?, total_estimated_amount = ?, updated_at = datetime('now')
       WHERE id = ?`
    ).run(title.trim(), description || '', STATUS.PENDING_COORDINATOR, totalEstimated, id);

    db.prepare('DELETE FROM request_items WHERE request_id = ?').run(id);
    const insertItem = db.prepare(
      `INSERT INTO request_items (request_id, item_name, quantity, estimated_unit_price, total_price)
       VALUES (?, ?, ?, ?, ?)`
    );
    items.forEach((it) => {
      const qty = Number(it.quantity || 0);
      const price = Number(it.estimated_unit_price || 0);
      insertItem.run(id, it.item_name, qty, price, qty * price);
    });

    const insertAttachment = db.prepare(
      `INSERT INTO attachments (request_id, file_path, file_name, file_type) VALUES (?, ?, ?, ?)`
    );
    (req.files || []).forEach((f) => {
      insertAttachment.run(id, f.filename, f.originalname, 'quote');
    });

    logAudit(id, req.user.id, 'RESUBMIT', STATUS.REJECTED, STATUS.PENDING_COORDINATOR, 'Resubmitted by requestor');
  });
  tx();

  res.json({ ok: true });
});

// POST /api/requests/:id/action - approve/reject initial request
router.post('/:id/action', (req, res) => {
  const id = Number(req.params.id);
  const { action, comments, signature } = req.body;
  if (!['approve', 'reject'].includes(action)) {
    return res.status(400).json({ error: "action must be 'approve' or 'reject'" });
  }
  if (action === 'approve' && !isValidSignature(signature)) {
    return res.status(400).json({ error: 'Signature is required to approve' });
  }
  const request = db.prepare('SELECT * FROM purchase_requests WHERE id = ?').get(id);
  if (!request) return res.status(404).json({ error: 'Request not found' });

  const role = req.user.role;
  const transitions = {
    Coordinator: {
      from: STATUS.PENDING_COORDINATOR,
      approveTo: STATUS.PENDING_ACCOUNTANT
    },
    Accountant: {
      from: STATUS.PENDING_ACCOUNTANT,
      approveTo: STATUS.PENDING_TREASURER
    },
    Treasurer: {
      from: STATUS.PENDING_TREASURER,
      approveTo: STATUS.APPROVED_FOR_PURCHASE
    }
  };

  const transition = transitions[role];
  if (!transition || request.status !== transition.from) {
    return res.status(403).json({ error: 'You cannot act on this request at its current stage' });
  }

  const toStatus = action === 'approve' ? transition.approveTo : STATUS.REJECTED;
  const auditAction = action === 'approve' ? 'APPROVE' : 'REJECT';

  db.prepare(`UPDATE purchase_requests SET status = ?, updated_at = datetime('now') WHERE id = ?`).run(
    toStatus,
    id
  );
  logAudit(id, req.user.id, auditAction, request.status, toStatus, comments || null, signature);

  res.json({ ok: true, status: toStatus });
});

// POST /api/requests/:id/acquittal - submit acquittal (Requestor, owner only)
router.post('/:id/acquittal', upload.array('receipts', 10), (req, res) => {
  const id = Number(req.params.id);
  const request = db.prepare('SELECT * FROM purchase_requests WHERE id = ?').get(id);
  if (!request) return res.status(404).json({ error: 'Request not found' });
  if (request.requestor_id !== req.user.id) {
    return res.status(403).json({ error: 'Not your request' });
  }
  if (![STATUS.APPROVED_FOR_PURCHASE, STATUS.ACQUITTAL_REJECTED].includes(request.status)) {
    return res.status(400).json({ error: 'Request is not awaiting acquittal submission' });
  }

  let actualItems = [];
  try {
    actualItems = JSON.parse(req.body.items || '[]');
  } catch {
    return res.status(400).json({ error: 'Invalid items payload' });
  }
  const acquittalNotes = req.body.acquittal_notes || '';

  const tx = db.transaction(() => {
    const updateItem = db.prepare(
      `UPDATE request_items SET actual_unit_price = ?, actual_total_price = ? WHERE id = ? AND request_id = ?`
    );
    let totalActual = 0;
    actualItems.forEach((it) => {
      const unit = Number(it.actual_unit_price || 0);
      const existing = db.prepare('SELECT quantity FROM request_items WHERE id = ?').get(it.id);
      const qty = existing ? existing.quantity : 0;
      const total = unit * qty;
      totalActual += total;
      updateItem.run(unit, total, it.id, id);
    });

    const insertAttachment = db.prepare(
      `INSERT INTO attachments (request_id, file_path, file_name, file_type) VALUES (?, ?, ?, ?)`
    );
    (req.files || []).forEach((f) => {
      insertAttachment.run(id, f.filename, f.originalname, 'receipt');
    });

    db.prepare(
      `UPDATE purchase_requests SET status = ?, total_actual_amount = ?, acquittal_notes = ?, updated_at = datetime('now')
       WHERE id = ?`
    ).run(STATUS.ACQUITTAL_PENDING_ACCOUNTANT, totalActual, acquittalNotes, id);

    logAudit(
      id,
      req.user.id,
      'SUBMIT_ACQUITTAL',
      request.status,
      STATUS.ACQUITTAL_PENDING_ACCOUNTANT,
      acquittalNotes || null
    );
  });
  tx();

  res.json({ ok: true });
});

// POST /api/requests/:id/acquittal/action - approve/reject acquittal
router.post('/:id/acquittal/action', (req, res) => {
  const id = Number(req.params.id);
  const { action, comments, signature } = req.body;
  if (!['approve', 'reject'].includes(action)) {
    return res.status(400).json({ error: "action must be 'approve' or 'reject'" });
  }
  if (action === 'approve' && !isValidSignature(signature)) {
    return res.status(400).json({ error: 'Signature is required to approve' });
  }
  const request = db.prepare('SELECT * FROM purchase_requests WHERE id = ?').get(id);
  if (!request) return res.status(404).json({ error: 'Request not found' });

  const role = req.user.role;
  const transitions = {
    Accountant: {
      from: STATUS.ACQUITTAL_PENDING_ACCOUNTANT,
      approveTo: STATUS.ACQUITTAL_PENDING_TREASURER
    },
    Treasurer: {
      from: STATUS.ACQUITTAL_PENDING_TREASURER,
      approveTo: STATUS.ACQUITTAL_CLOSED
    }
  };

  const transition = transitions[role];
  if (!transition || request.status !== transition.from) {
    return res.status(403).json({ error: 'You cannot act on this acquittal at its current stage' });
  }

  const toStatus = action === 'approve' ? transition.approveTo : STATUS.ACQUITTAL_REJECTED;
  const auditAction = action === 'approve' ? (toStatus === STATUS.ACQUITTAL_CLOSED ? 'CLOSE' : 'APPROVE') : 'REJECT';

  db.prepare(`UPDATE purchase_requests SET status = ?, updated_at = datetime('now') WHERE id = ?`).run(
    toStatus,
    id
  );
  logAudit(id, req.user.id, auditAction, request.status, toStatus, comments || null, signature);

  res.json({ ok: true, status: toStatus });
});

module.exports = router;
