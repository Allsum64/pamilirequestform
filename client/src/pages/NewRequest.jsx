import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api';
import SignaturePad from '../components/SignaturePad';

function emptyItem() {
  return { item_name: '', quantity: 1, estimated_unit_price: 0 };
}

export default function NewRequest({ onCreated }) {
  const navigate = useNavigate();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [items, setItems] = useState([emptyItem()]);
  const [files, setFiles] = useState([]);
  const [signature, setSignature] = useState(null);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const total = items.reduce((sum, it) => sum + Number(it.quantity || 0) * Number(it.estimated_unit_price || 0), 0);

  function updateItem(index, field, value) {
    setItems((prev) => prev.map((it, i) => (i === index ? { ...it, [field]: value } : it)));
  }

  function addItem() {
    setItems((prev) => [...prev, emptyItem()]);
  }

  function removeItem(index) {
    setItems((prev) => prev.filter((_, i) => i !== index));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    if (!title.trim()) return setError('Title is required.');
    if (items.length === 0 || items.some((it) => !it.item_name.trim())) {
      return setError('Every line item needs a name.');
    }
    if (!signature) return setError('Please sign the request before submitting.');

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('title', title);
      formData.append('description', description);
      formData.append('items', JSON.stringify(items));
      formData.append('signature', signature);
      files.forEach((f) => formData.append('quotes', f));

      const created = await api.createRequest(formData);
      await onCreated?.();
      navigate(`/requests/${created.id}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="page">
      <header className="page-header">
        <h1>New Purchase Request</h1>
        <p className="muted">Provide the purchase details, line items, and any supporting quotes.</p>
      </header>

      <form className="card form" onSubmit={handleSubmit}>
        {error && <div className="alert alert-error">{error}</div>}

        <div className="form-row">
          <label>Title</label>
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Youth Camp Supplies" />
        </div>

        <div className="form-row">
          <label>Description</label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Purpose and additional context for this request"
            rows={3}
          />
        </div>

        <h3 className="section-title">Line Items</h3>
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
                placeholder="Qty"
                value={it.quantity}
                onChange={(e) => updateItem(idx, 'quantity', e.target.value)}
              />
              <input
                className="li-price"
                type="number"
                min="0"
                step="0.01"
                placeholder="Unit Price"
                value={it.estimated_unit_price}
                onChange={(e) => updateItem(idx, 'estimated_unit_price', e.target.value)}
              />
              <div className="li-total">
                {(Number(it.quantity || 0) * Number(it.estimated_unit_price || 0)).toFixed(2)}
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => removeItem(idx)}
                disabled={items.length === 1}
              >
                Remove
              </button>
            </div>
          ))}
        </div>
        <button type="button" className="btn btn-secondary btn-sm" onClick={addItem}>
          + Add Line Item
        </button>

        <div className="total-row">
          <span>Total Estimated Amount</span>
          <strong>{total.toFixed(2)}</strong>
        </div>

        <div className="form-row">
          <label>Supporting Quotes / Documents</label>
          <input type="file" multiple onChange={(e) => setFiles(Array.from(e.target.files))} />
        </div>

        <SignaturePad label="Requestor Signature" onChange={setSignature} />

        <div className="form-actions">
          <button className="btn btn-primary" type="submit" disabled={submitting}>
            {submitting ? 'Submitting…' : 'Submit Request'}
          </button>
        </div>
      </form>
    </div>
  );
}
