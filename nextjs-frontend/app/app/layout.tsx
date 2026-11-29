import { ReactNode } from 'react';
import ProtectedGate from '@/components/ProtectedGate';
import { SawResultProvider } from '@/components/SawResultProvider';

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <SawResultProvider>
      <ProtectedGate>{children}</ProtectedGate>
    </SawResultProvider>
  );
}
