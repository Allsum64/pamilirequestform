import { useCallback, useEffect, useState } from 'react';
import { Route, Routes } from 'react-router-dom';
import Sidebar from './components/Sidebar';
import Dashboard from './pages/Dashboard';
import NewRequest from './pages/NewRequest';
import RequestDetail from './pages/RequestDetail';
import PrintVoucher from './pages/PrintVoucher';
import { useRole } from './context/RoleContext';
import { api } from './api';

function Layout() {
  const { activeUser, loading } = useRole();
  const [requests, setRequests] = useState([]);

  const refresh = useCallback(() => {
    if (!activeUser) return Promise.resolve();
    return api.getRequests().then(setRequests).catch(() => setRequests([]));
  }, [activeUser]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  if (loading || !activeUser) {
    return <div className="app-loading">Loading Pamili Ministry Payment Requisition Form&hellip;</div>;
  }

  const pendingCount = requests.filter((r) => r.canAct).length;

  return (
    <div className="app-shell">
      <Sidebar pendingCount={pendingCount} />
      <main className="main-content">
        <Routes>
          <Route path="/" element={<Dashboard requests={requests} />} />
          <Route path="/new" element={<NewRequest onCreated={refresh} />} />
          <Route path="/requests/:id" element={<RequestDetail onChanged={refresh} />} />
        </Routes>
      </main>
    </div>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/requests/:id/print" element={<PrintVoucher />} />
      <Route path="/*" element={<Layout />} />
    </Routes>
  );
}
