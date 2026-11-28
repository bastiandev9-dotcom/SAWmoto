import { ReactNode } from 'react';
import ProtectedGate from '@/components/ProtectedGate';

export default function AppLayout({ children }: { children: ReactNode }) {
  return <ProtectedGate>{children}</ProtectedGate>;
}
