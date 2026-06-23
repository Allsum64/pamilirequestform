import { NavLink } from 'react-router-dom';
import { useRole } from '../context/RoleContext';
import { ROLE_LABELS } from '../constants';
import logo from '../assets/pmi-logo.png';

export default function Sidebar({ pendingCount }) {
  const { users, activeUser, switchUser } = useRole();

  if (!activeUser) return null;

  return (
    <aside className="sidebar">
      <div className="brand">
        <div className="brand-logo-wrap">
          <img src={logo} alt="Pamili Ministry Inc. logo" className="brand-logo" />
        </div>
        <div className="brand-subtitle">Payment Requisition Form</div>
      </div>

      <nav className="nav">
        <NavLink to="/" end className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}>
          Dashboard
          {pendingCount > 0 && <span className="nav-badge">{pendingCount}</span>}
        </NavLink>
        {activeUser.role === 'Requestor' && (
          <NavLink to="/new" className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}>
            New Request
          </NavLink>
        )}
      </nav>

      <div className="role-switcher">
        <label htmlFor="role-select">Simulated Active User</label>
        <select
          id="role-select"
          value={activeUser.id}
          onChange={(e) => switchUser(e.target.value)}
        >
          {users.map((u) => (
            <option key={u.id} value={u.id}>
              {u.name} &mdash; {ROLE_LABELS[u.role] || u.role}
            </option>
          ))}
        </select>
        <div className="role-pill">{ROLE_LABELS[activeUser.role] || activeUser.role}</div>
      </div>
    </aside>
  );
}
