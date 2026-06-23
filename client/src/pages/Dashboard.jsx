import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import StatusBadge from '../components/StatusBadge';
import { useRole } from '../context/RoleContext';

function formatMoney(n) {
  return Number(n || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export default function Dashboard({ requests }) {
  const { activeUser } = useRole();
  const [tab, setTab] = useState('action');

  const actionable = useMemo(() => requests.filter((r) => r.canAct), [requests]);
  const others = useMemo(() => requests.filter((r) => !r.canAct), [requests]);
  const list = tab === 'action' ? actionable : others;

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <h1>Dashboard</h1>
          <p className="muted">
            Welcome back, {activeUser.name}. {activeUser.role === 'Requestor'
              ? 'Track your purchase requests and acquittals below.'
              : `You have ${actionable.length} item(s) awaiting your action.`}
          </p>
        </div>
      </header>

      <div className="tabs">
        <button className={`tab${tab === 'action' ? ' active' : ''}`} onClick={() => setTab('action')}>
          Needs My Action ({actionable.length})
        </button>
        <button className={`tab${tab === 'all' ? ' active' : ''}`} onClick={() => setTab('all')}>
          {activeUser.role === 'Requestor' ? 'My Requests' : 'All / History'} ({others.length})
        </button>
      </div>

      <div className="card">
        {list.length === 0 ? (
          <p className="muted empty-state">Nothing here right now.</p>
        ) : (
          <table className="data-table">
            <thead>
              <tr>
                <th>Title</th>
                <th>Requestor</th>
                <th>Status</th>
                <th>Estimated</th>
                <th>Actual</th>
                <th>Updated</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {list.map((r) => (
                <tr key={r.id}>
                  <td>{r.title}</td>
                  <td>{r.requestor_name}</td>
                  <td><StatusBadge status={r.status} /></td>
                  <td>{formatMoney(r.total_estimated_amount)}</td>
                  <td>{r.total_actual_amount != null ? formatMoney(r.total_actual_amount) : '—'}</td>
                  <td>{new Date(r.updated_at.replace(' ', 'T') + 'Z').toLocaleDateString()}</td>
                  <td>
                    <Link className="btn btn-ghost btn-sm" to={`/requests/${r.id}`}>
                      View
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
