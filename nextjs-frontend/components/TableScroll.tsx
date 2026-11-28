'use client';

import { CSSProperties, ReactNode, useCallback, useEffect, useRef, useState } from 'react';

interface TableScrollProps {
  children: ReactNode;
  hint?: string;
  className?: string;
  style?: CSSProperties;
}

export default function TableScroll({ children, hint, className, style }: TableScrollProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const update = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    const maxScrollLeft = el.scrollWidth - el.clientWidth;
    setCanScrollLeft(el.scrollLeft > 1);
    setCanScrollRight(maxScrollLeft > 1 && el.scrollLeft < maxScrollLeft - 1);
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const frame = requestAnimationFrame(update);
    const observer = new ResizeObserver(update);
    observer.observe(el);
    if (el.firstElementChild) observer.observe(el.firstElementChild);
    window.addEventListener('resize', update);

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener('resize', update);
    };
  }, [update]);

  return (
    <div className={`table-scroll-shell ${className ?? ''}`} style={style}>
      <div ref={containerRef} className="table-container" onScroll={update}>
        {children}
      </div>
      <div className={`table-fade table-fade-left ${canScrollLeft ? 'visible' : ''}`} aria-hidden="true" />
      <div className={`table-fade table-fade-right ${canScrollRight ? 'visible' : ''}`} aria-hidden="true" />
      {hint && (canScrollLeft || canScrollRight) && (
        <p className="table-scroll-hint">{hint}</p>
      )}
    </div>
  );
}
