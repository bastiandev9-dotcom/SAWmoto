'use client';

import { ReactNode, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

export default function ModalPortal({ children }: { children: ReactNode }) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);

    const navbar = document.querySelector<HTMLElement>('.navbar');
    const syncNavbarHeight = () => {
      if (!navbar) return;
      document.documentElement.style.setProperty(
        '--navbar-height',
        `${Math.ceil(navbar.getBoundingClientRect().height)}px`,
      );
    };
    syncNavbarHeight();
    const resizeObserver = navbar ? new ResizeObserver(syncNavbarHeight) : null;
    if (navbar && resizeObserver) resizeObserver.observe(navbar);

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      resizeObserver?.disconnect();
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  if (!mounted) return null;
  return createPortal(children, document.body);
}
