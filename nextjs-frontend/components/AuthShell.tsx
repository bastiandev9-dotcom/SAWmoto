import { ReactNode } from 'react';

interface AuthShellProps {
  badge: string;
  title: string;
  subtitle: string;
  children: ReactNode;
  footer?: ReactNode;
}

export default function AuthShell({ badge, title, subtitle, children, footer }: AuthShellProps) {
  return (
    <section className="auth-shell">
      <div className="auth-glow" aria-hidden="true" />
      <div className="card auth-card">
        <div className="section-label">{badge}</div>
        <h1 className="auth-title">{title}</h1>
        <p className="auth-subtitle">{subtitle}</p>
        {children}
      </div>
      {footer && <div className="auth-footer">{footer}</div>}
    </section>
  );
}
