import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { api, setApiAdminPin } from '../services/api';

const AdminContext = createContext(null);

export function AdminProvider({ children }) {
  const [adminPin, setAdminPinState] = useState(() => {
    try {
      return sessionStorage.getItem('chess_league_admin_pin') || '';
    } catch {
      return '';
    }
  });
  const [isAdmin, setIsAdmin] = useState(false);
  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [toast, setToast] = useState(null);

  const showToast = useCallback((message, type = 'success') => {
    const id = Date.now() + Math.random();
    setToast({ id, message, type });
    setTimeout(() => {
      setToast((prev) => (prev && prev.id === id ? null : prev));
    }, 3600);
  }, []);

  // Re-verify saved session PIN silently on mount
  useEffect(() => {
    if (!adminPin) {
      setApiAdminPin('');
      setIsAdmin(false);
      return;
    }
    api
      .verifyAdminPin(adminPin)
      .then((res) => {
        if (res?.valid) {
          setApiAdminPin(adminPin);
          setIsAdmin(true);
        } else {
          setApiAdminPin('');
          setIsAdmin(false);
          sessionStorage.removeItem('chess_league_admin_pin');
        }
      })
      .catch(() => {
        setApiAdminPin('');
        setIsAdmin(false);
      });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const unlockAdmin = useCallback(async (pin) => {
    const res = await api.verifyAdminPin(pin);
    if (res?.valid) {
      setAdminPinState(pin);
      setApiAdminPin(pin);
      setIsAdmin(true);
      try {
        sessionStorage.setItem('chess_league_admin_pin', pin);
      } catch {
        // ignore
      }
      setPinModalOpen(false);
      return true;
    }
    return false;
  }, []);

  const lockAdmin = useCallback(() => {
    setAdminPinState('');
    setApiAdminPin('');
    setIsAdmin(false);
    try {
      sessionStorage.removeItem('chess_league_admin_pin');
    } catch {
      // ignore
    }
  }, []);

  const openPinModal = useCallback(() => setPinModalOpen(true), []);
  const closePinModal = useCallback(() => setPinModalOpen(false), []);

  return (
    <AdminContext.Provider
      value={{
        isAdmin,
        adminPin,
        pinModalOpen,
        openPinModal,
        closePinModal,
        unlockAdmin,
        lockAdmin,
        toast,
        showToast,
        clearToast: () => setToast(null),
      }}
    >
      {children}
    </AdminContext.Provider>
  );
}

export function useAdmin() {
  const ctx = useContext(AdminContext);
  if (!ctx) throw new Error('useAdmin must be used within AdminProvider');
  return ctx;
}
