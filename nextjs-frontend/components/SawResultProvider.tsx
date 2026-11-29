'use client';

import { createContext, useCallback, useContext, useMemo, useState, ReactNode } from 'react';
import type { RankedMotor } from '@/lib/api';

interface SawResultContextValue {
  result: RankedMotor[] | null;
  setResult: (result: RankedMotor[]) => void;
  clearResult: () => void;
}

const SawResultContext = createContext<SawResultContextValue | undefined>(undefined);

export function SawResultProvider({ children }: { children: ReactNode }) {
  const [result, setResultState] = useState<RankedMotor[] | null>(null);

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
