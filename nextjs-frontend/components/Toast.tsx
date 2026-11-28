'use client';
import { createContext, useContext, useState, useCallback, useRef, useEffect, ReactNode } from 'react';
import { FaRegCheckCircle } from "react-icons/fa";
import { TbXboxX, TbInfoCircle } from "react-icons/tb";

const TOAST_DURATION = 3000;

interface Toast { id: number; message: string; type: 'success' | 'error' | 'info'; }
interface ToastCtx { showToast: (msg: string, type?: 'success' | 'error' | 'info') => void; }

const ToastContext = createContext<ToastCtx | undefined>(undefined);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(0);
  const activeKeys = useRef(new Set<string>());
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>());

  const showToast = useCallback((message: string, type: 'success' | 'error' | 'info' = 'success') => {
    const key = `${type}:${message}`;
    if (activeKeys.current.has(key)) return;

    activeKeys.current.add(key);
    const id = ++nextId.current;
    setToasts(prev => [...prev, { id, message, type }]);

    const timer = setTimeout(() => {
      activeKeys.current.delete(key);
      timers.current.delete(id);
      setToasts(prev => prev.filter(t => t.id !== id));
    }, TOAST_DURATION);
    timers.current.set(id, timer);
  }, []);

  useEffect(() => {
    return () => {
      timers.current.forEach(clearTimeout);
      timers.current.clear();
      activeKeys.current.clear();
    };
  }, []);

  const icons = { success: <FaRegCheckCircle />, error: <TbXboxX />, info: <TbInfoCircle /> };

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div className="toast-container" role="status" aria-live="polite">
        {toasts.map(t => (
          <div key={t.id} className={`toast toast-${t.type}`}>
            <span>{icons[t.type]}</span>
            <span>{t.message}</span>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within ToastProvider');
  return ctx;
}
