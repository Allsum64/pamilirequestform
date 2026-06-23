import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { api } from '../api';
import logo from '../assets/pmi-logo.png';

function formatMoney(n) {
  return Number(n || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function formatDate(ts) {
  if (!ts) return '';
  const d = new Date(ts.replace(' ', 'T') + 'Z');
  if (Number.isNaN(d.getTime())) return ts;
  return d.toLocaleDateString();
}

function findSignOff(logs, action, role) {
  return logs.find((l) => l.action === action && l.user_role === role);
}

function SignatureBlock({ signOff, name, role, date }) {
  return (
    <div className="signature-block">
      {signOff?.signature ? (
        <img src={signOff.signature} alt={`${name || role} signature`} className="signature-img" />
      ) : (
        <div className="signature-line" />
      )}
      <div className="signature-name">{name || '—'}</div>
      <div className="signature-role">{role}</div>
      <div className="signature-date">{date || ''}</div>
    </div>
  );
}

export default function PrintVoucher() {
  const { id } = useParams();
  const [request, setRequest] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.getRequest(id).then(setRequest).catch((err) => setError(err.message));
  }, [id]);

  if (error) return <div style={{ padding: 24 }}>{error}</div>;
  if (!request) return <div style={{ padding: 24 }}>Loading…</div>;

  const logs = request.logs || [];
  const createLog = logs.find((l) => l.action === 'CREATE');
  const coordinatorSignOff = findSignOff(logs, 'APPROVE', 'Coordinator');
  const accountantSignOff = findSignOff(logs, 'APPROVE', 'Accountant');
  const treasurerInitial = findSignOff(logs, 'APPROVE', 'Treasurer');
  const accountantAcquittal = logs.find((l) => l.user_role === 'Accountant' && (l.to_status === 'ACQUITTAL_PENDING_TREASURER'));
  const treasurerClose = logs.find((l) => l.action === 'CLOSE');

  return (
    <div className="print-voucher">
      <div className="print-toolbar no-print">
        <button className="btn btn-primary" onClick={() => window.print()}>
          Print / Save as PDF
        </button>
      </div>

      <div className="voucher-sheet">
        <header className="voucher-header">
          <img src={logo} alt="Pamili Ministry Inc. logo" className="voucher-logo" />
          <div className="voucher-org">
            <h2>Payment Requisition Form</h2>
            <p>
              {request.status === 'ACQUITTAL_CLOSED'
                ? 'Official Acquittal & Payment Voucher'
                : 'Official Purchase Approval Voucher'}
            </p>
          </div>
          <div className="voucher-id">
            <div>Voucher No.</div>
            <strong>PMI-{String(request.id).padStart(5, '0')}</strong>
          </div>
        </header>

        <section className="voucher-meta">
          <div>
            <span className="meta-label">Title</span>
            <span>{request.title}</span>
          </div>
          <div>
            <span className="meta-label">Requestor</span>
            <span>{request.requestor_name}</span>
          </div>
          <div>
            <span className="meta-label">Date Submitted</span>
            <span>{formatDate(request.created_at)}</span>
          </div>
          <div>
            <span className="meta-label">Date Closed</span>
            <span>{formatDate(treasurerClose?.timestamp) || '—'}</span>
          </div>
        </section>

        {request.description && (
          <section className="voucher-description">
            <span className="meta-label">Description</span>
            <p>{request.description}</p>
          </section>
        )}

        <table className="voucher-table">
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
          <tfoot>
            <tr>
              <td colSpan={3}>Totals</td>
              <td>{formatMoney(request.total_estimated_amount)}</td>
              <td></td>
              <td>{request.total_actual_amount != null ? formatMoney(request.total_actual_amount) : '—'}</td>
            </tr>
          </tfoot>
        </table>

        {request.acquittal_notes && (
          <section className="voucher-description">
            <span className="meta-label">Acquittal Notes</span>
            <p>{request.acquittal_notes}</p>
          </section>
        )}

        <section className="voucher-signatures">
          <SignatureBlock
            signOff={createLog}
            name={request.requestor_name}
            role="Requestor"
            date={formatDate(createLog?.timestamp || request.created_at)}
          />
          <SignatureBlock
            signOff={coordinatorSignOff}
            name={coordinatorSignOff?.user_name}
            role="Immediate Coordinator"
            date={formatDate(coordinatorSignOff?.timestamp)}
          />
          <SignatureBlock
            signOff={accountantAcquittal || accountantSignOff}
            name={accountantAcquittal?.user_name || accountantSignOff?.user_name}
            role="Accountant"
            date={formatDate(accountantAcquittal?.timestamp || accountantSignOff?.timestamp)}
          />
          <SignatureBlock
            signOff={treasurerClose || treasurerInitial}
            name={treasurerClose?.user_name || treasurerInitial?.user_name}
            role="Treasurer (Final Sign-off)"
            date={formatDate(treasurerClose?.timestamp)}
          />
        </section>

        <footer className="voucher-footer">
          Generated by the Pamili Ministry Payment Requisition Form system on {new Date().toLocaleString()}.
        </footer>
      </div>
    </div>
  );
}
