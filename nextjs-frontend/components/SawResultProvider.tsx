'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, ReactNode } from 'react';
import type { RankedMotor } from '@/lib/api';
import { useAuth } from '@/components/AuthProvider';

interface SawResultContextValue {
  result: RankedMotor[] | null;
  setResult: (result: RankedMotor[]) => void;
  clearResult: () => void;
}

const SawResultContext = createContext<SawResultContextValue | undefined>(undefined);

export function SawResultProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [result, setResultState] = useState<RankedMotor[] | null>(null);

  useEffect(() => {
    setResultState(null);
  }, [user?.id]);

  const setResult = useCallback((next: RankedMotor[]) => setResultState(next), []);
  const clearResult = useCallback(() => setResultState(null), []);
  const value = useMemo(() => ({ result, setResult, clearResult }), [result, setResult, clearResult]);

  return <SawResultContext.Provider value={value}>{children}</SawResultContext.Provider>;
}

export function useSawResult() {
  const context = useContext(SawResultContext);
  if (!context) throw new Error('useSawResult must be used within SawResultProvider');
  return context;
}
