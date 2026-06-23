import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import StatusBadge from '../components/StatusBadge';
import Timeline from '../components/Timeline';
import SignaturePad from '../components/SignaturePad';
import { useRole } from '../context/RoleContext';
import { api } from '../api';

function formatMoney(n) {
  return Number(n || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function ApprovalPanel({ requestId, onDone }) {
  const [comments, setComments] = useState('');
  const [signature, setSignature] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function act(action) {
    if (action === 'approve' && !signature) {
      return setError('Please sign before approving.');
    }
    setBusy(true);
    setError('');
    try {
      await api.actOnRequest(requestId, action, comments, signature);
      await onDone();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card action-panel">
      <h3 className="section-title">Approval Decision</h3>
      {error && <div className="alert alert-error">{error}</div>}
      <textarea
        placeholder="Optional comments for this decision"
        value={comments}
        onChange={(e) => setComments(e.target.value)}
        rows={3}
      />
      <SignaturePad label="Your Signature (required to approve)" onChange={setSignature} />
      <div className="form-actions">
        <button className="btn btn-success" disabled={busy} onClick={() => act('approve')}>
          Approve
        </button>
        <button className="btn btn-danger" disabled={busy} onClick={() => act('reject')}>
          Reject
        </button>
      </div>
    </div>
  );
}

function AcquittalReviewPanel({ requestId, onDone }) {
  const [comments, setComments] = useState('');
  const [signature, setSignature] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function act(action) {
    if (action === 'approve' && !signature) {
      return setError('Please sign before approving.');
    }
    setBusy(true);
    setError('');
    try {
      await api.actOnAcquittal(requestId, action, comments, signature);
      await onDone();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="card action-panel">
      <h3 className="section-title">Acquittal Review</h3>
      {error && <div className="alert alert-error">{error}</div>}
      <textarea
        placeholder="Optional comments for this decision"
        value={comments}
        onChange={(e) => setComments(e.target.value)}
        rows={3}
      />
      <SignaturePad label="Your Signature (required to approve)" onChange={setSignature} />
      <div className="form-actions">
        <button className="btn btn-success" disabled={busy} onClick={() => act('approve')}>
          Approve
        </button>
        <button className="btn btn-danger" disabled={busy} onClick={() => act('reject')}>
          Reject
        </button>
      </div>
    </div>
  );
}

function ResubmitPanel({ request, onDone }) {
  const [title, setTitle] = useState(request.title);
  const [description, setDescription] = useState(request.description || '');
  const [items, setItems] = useState(
    request.items.map((it) => ({
      item_name: it.item_name,
      quantity: it.quantity,
      estimated_unit_price: it.estimated_unit_price
    }))
  );
  const [files, setFiles] = useState([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  function updateItem(idx, field, value) {
    setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, [field]: value } : it)));
  }
  function addItem() {
    setItems((prev) => [...prev, { item_name: '', quantity: 1, estimated_unit_price: 0 }]);
  }
  function removeItem(idx) {
    setItems((prev) => prev.filter((_, i) => i !== idx));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    if (!title.trim() || items.length === 0 || items.some((it) => !it.item_name.trim())) {
      return setError('Title and all line item names are required.');
    }
    setBusy(true);
    try {
      const formData = new FormData();
      formData.append('title', title);
      formData.append('description', description);
      formData.append('items', JSON.stringify(items));
      files.forEach((f) => formData.append('quotes', f));
      await api.updateRequest(request.id, formData);
      await onDone();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="card form" onSubmit={handleSubmit}>
      <h3 className="section-title">Edit &amp; Resubmit</h3>
      {error && <div className="alert alert-error">{error}</div>}
      <div className="form-row">
        <label>Title</label>
        <input value={title} onChange={(e) => setTitle(e.target.value)} />
      </div>
      <div className="form-row">
        <label>Description</label>
        <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3} />
      </div>
      <div className="line-items">
        {items.map((it, idx) => (
          <div className="line-item-row" key={idx}>
            <input
              className="li-name"
              placeholder="Item name"
              value={it.item_name}
              onChange={(e) => updateItem(idx, 'item_name', e.target.value)}
            />
            <input
              className="li-qty"
              type="number"
              min="1"
              value={it.quantity}
              onChange={(e) => updateItem(idx, 'quantity', e.target.value)}
            />
            <input
              className="li-price"
              type="number"
              min="0"
              step="0.01"
              value={it.estimated_unit_price}
              onChange={(e) => updateItem(idx, 'estimated_unit_price', e.target.value)}
            />
            <div className="li-total">
              {(Number(it.quantity || 0) * Number(it.estimated_unit_price || 0)).toFixed(2)}
            </div>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => removeItem(idx)} disabled={items.length === 1}>
              Remove
            </button>
          </div>
        ))}
      </div>
      <button type="button" className="btn btn-secondary btn-sm" onClick={addItem}>
        + Add Line Item
      </button>
      <div className="form-row">
        <label>Additional Supporting Documents</label>
        <input type="file" multiple onChange={(e) => setFiles(Array.from(e.target.files))} />
      </div>
      <div className="form-actions">
        <button className="btn btn-primary" type="submit" disabled={busy}>
          {busy ? 'Resubmitting…' : 'Resubmit Request'}
        </button>
      </div>
    </form>
  );
}

function AcquittalSubmitPanel({ request, onDone }) {
  const [actuals, setActuals] = useState(request.items.map((it) => ({ id: it.id, actual_unit_price: it.actual_unit_price ?? it.estimated_unit_price })));
  const [notes, setNotes] = useState(request.acquittal_notes || '');
  const [files, setFiles] = useState([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  function updateActual(id, value) {
    setActuals((prev) => prev.map((a) => (a.id === id ? { ...a, actual_unit_price: value } : a)));
  }

  const total = request.items.reduce((sum, it) => {
    const a = actuals.find((x) => x.id === it.id);
    return sum + Number(a?.actual_unit_price || 0) * Number(it.quantity || 0);
  }, 0);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const formData = new FormData();
      formData.append('items', JSON.stringify(actuals));
      formData.append('acquittal_notes', notes);
      files.forEach((f) => formData.append('receipts', f));
      await api.submitAcquittal(request.id, formData);
      await onDone();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="card form" onSubmit={handleSubmit}>
      <h3 className="section-title">Submit Acquittal</h3>
      {error && <div className="alert alert-error">{error}</div>}
      <table className="data-table">
        <thead>
          <tr>
            <th>Item</th>
            <th>Qty</th>
            <th>Estimated Unit</th>
            <th>Actual Unit</th>
            <th>Actual Total</th>
          </tr>
        </thead>
        <tbody>
          {request.items.map((it) => {
            const a = actuals.find((x) => x.id === it.id);
            return (
              <tr key={it.id}>
                <td>{it.item_name}</td>
                <td>{it.quantity}</td>
                <td>{formatMoney(it.estimated_unit_price)}</td>
                <td>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={a?.actual_unit_price ?? ''}
                    onChange={(e) => updateActual(it.id, e.target.value)}
                  />
                </td>
                <td>{formatMoney(Number(a?.actual_unit_price || 0) * Number(it.quantity || 0))}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <div className="total-row">
        <span>Total Actual Amount</span>
        <strong>{formatMoney(total)}</strong>
      </div>
      <div className="form-row">
        <label>Acquittal Notes</label>
        <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} />
      </div>
      <div className="form-row">
        <label>Receipts / Invoices</label>
        <input type="file" multiple onChange={(e) => setFiles(Array.from(e.target.files))} />
      </div>
      <div className="form-actions">
        <button className="btn btn-primary" type="submit" disabled={busy}>
          {busy ? 'Submitting…' : 'Submit Acquittal'}
        </button>
      </div>
    </form>
  );
}

export default function RequestDetail({ onChanged }) {
  const { id } = useParams();
  const { activeUser } = useRole();
  const navigate = useNavigate();
  const [request, setRequest] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    return api
      .getRequest(id)
      .then(setRequest)
      .catch((err) => setError(err.message));
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const refreshAll = useCallback(async () => {
    await load();
    await onChanged?.();
  }, [load, onChanged]);

  if (error) return <div className="page"><div className="alert alert-error">{error}</div></div>;
  if (!request) return <div className="page">Loading…</div>;

  const role = activeUser.role;
  const isOwner = request.isOwner;
  const status = request.status;

  const showApprovalPanel =
    request.canAct &&
    ['Coordinator', 'Accountant', 'Treasurer'].includes(role) &&
    ['PENDING_COORDINATOR', 'PENDING_ACCOUNTANT', 'PENDING_TREASURER'].includes(status);

  const showAcquittalReviewPanel =
    request.canAct &&
    ['Accountant', 'Treasurer'].includes(role) &&
    ['ACQUITTAL_PENDING_ACCOUNTANT', 'ACQUITTAL_PENDING_TREASURER'].includes(status);

  const showResubmitPanel = isOwner && role === 'Requestor' && status === 'REJECTED';
  const showAcquittalSubmitPanel =
    isOwner && role === 'Requestor' && ['APPROVED_FOR_PURCHASE', 'ACQUITTAL_REJECTED'].includes(status);
  const showPrintButton =
    status === 'ACQUITTAL_CLOSED' ||
    (status === 'APPROVED_FOR_PURCHASE' && (role === 'Treasurer' || (role === 'Requestor' && isOwner)));

  const quotes = request.attachments.filter((a) => a.file_type === 'quote');
  const receipts = request.attachments.filter((a) => a.file_type === 'receipt');

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <button className="btn btn-ghost btn-sm" onClick={() => navigate('/')}>
            ← Back
          </button>
          <h1>{request.title}</h1>
          <p className="muted">Requested by {request.requestor_name}</p>
        </div>
        <div className="header-actions">
          <StatusBadge status={status} />
          {showPrintButton && (
            <Link className="btn btn-secondary" to={`/requests/${request.id}/print`} target="_blank" rel="noreferrer">
              Print Voucher
            </Link>
          )}
        </div>
      </header>

      <div className="detail-grid">
        <div className="detail-main">
          <div className="card">
            <h3 className="section-title">Details</h3>
            <p>{request.description || <span className="muted">No description provided.</span>}</p>

            <table className="data-table">
              <thead>
                <tr>
                  <th>Item</th>
                  <th>Qty</th>
                  <th>Est. Unit</th>
                  <th>Est. Total</th>
                  <th>Actual Unit</th>
                  <th>Actual Total</th>
                </tr>
              </thead>
              <tbody>
                {request.items.map((it) => (
                  <tr key={it.id}>
                    <td>{it.item_name}</td>
                    <td>{it.quantity}</td>
                    <td>{formatMoney(it.estimated_unit_price)}</td>
                    <td>{formatMoney(it.total_price)}</td>
                    <td>{it.actual_unit_price != null ? formatMoney(it.actual_unit_price) : '—'}</td>
                    <td>{it.actual_total_price != null ? formatMoney(it.actual_total_price) : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="total-row">
              <span>Total Estimated</span>
              <strong>{formatMoney(request.total_estimated_amount)}</strong>
            </div>
            {request.total_actual_amount != null && (
              <div className="total-row">
                <span>Total Actual</span>
                <strong>{formatMoney(request.total_actual_amount)}</strong>
              </div>
            )}

            <div className="attachments-grid">
              <div>
                <h4>Quotes / Documents</h4>
                {quotes.length === 0 ? (
                  <p className="muted">None uploaded.</p>
                ) : (
                  <ul className="file-list">
                    {quotes.map((a) => (
                      <li key={a.id}>
                        <a href={`/uploads/${a.file_path}`} target="_blank" rel="noreferrer">
                          {a.file_name}
                        </a>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div>
                <h4>Receipts</h4>
                {receipts.length === 0 ? (
                  <p className="muted">None uploaded.</p>
                ) : (
                  <ul className="file-list">
                    {receipts.map((a) => (
                      <li key={a.id}>
                        <a href={`/uploads/${a.file_path}`} target="_blank" rel="noreferrer">
                          {a.file_name}
                        </a>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>

          {showApprovalPanel && <ApprovalPanel requestId={request.id} onDone={refreshAll} />}
          {showAcquittalReviewPanel && <AcquittalReviewPanel requestId={request.id} onDone={refreshAll} />}
          {showResubmitPanel && <ResubmitPanel request={request} onDone={refreshAll} />}
          {showAcquittalSubmitPanel && <AcquittalSubmitPanel request={request} onDone={refreshAll} />}
        </div>

        <div className="detail-side">
          <div className="card">
            <h3 className="section-title">History</h3>
            <Timeline logs={request.logs} />
          </div>
        </div>
      </div>
    </div>
  );
}
