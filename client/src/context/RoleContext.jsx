import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from '../api';

const RoleContext = createContext(null);

export function RoleProvider({ children }) {
  const [users, setUsers] = useState([]);
  const [activeUser, setActiveUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.getUsers().then((list) => {
      setUsers(list);
      const storedId = localStorage.getItem('pmi_active_user_id');
      const initial = (storedId && list.find((u) => String(u.id) === storedId)) || list[0];
      if (initial) {
        localStorage.setItem('pmi_active_user_id', String(initial.id));
        setActiveUser(initial);
      }
      setLoading(false);
    });
  }, []);

  const switchUser = useCallback((userId) => {
    localStorage.setItem('pmi_active_user_id', String(userId));
    setActiveUser((prev) => {
      return prev;
    });
    setUsers((current) => {
      const found = current.find((u) => u.id === Number(userId));
      if (found) setActiveUser(found);
      return current;
    });
  }, []);

  return (
    <RoleContext.Provider value={{ users, activeUser, switchUser, loading }}>
      {children}
    </RoleContext.Provider>
  );
}

export function useRole() {
  const ctx = useContext(RoleContext);
  if (!ctx) throw new Error('useRole must be used within RoleProvider');
  return ctx;
}
