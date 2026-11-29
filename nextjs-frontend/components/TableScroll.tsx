'use client';

import { CSSProperties, ReactNode, useCallback, useEffect, useRef, useState } from 'react';

interface TableScrollProps {
  children: ReactNode;
  hint?: string;
  className?: string;
  style?: CSSProperties;
  maxRows?: number;
}

export default function TableScroll({ children, hint, className, style, maxRows }: TableScrollProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  const [maxHeight, setMaxHeight] = useState<number>();
  const [totalRows, setTotalRows] = useState(0);

  const update = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    const maxScrollLeft = el.scrollWidth - el.clientWidth;
    setCanScrollLeft(el.scrollLeft > 1);
    setCanScrollRight(maxScrollLeft > 1 && el.scrollLeft < maxScrollLeft - 1);
  }, []);

  const measure = useCallback(() => {
    const el = containerRef.current;
    if (!el || !maxRows) {
      setMaxHeight(undefined);
      setTotalRows(0);
      return;
    }

    const header = el.querySelector('thead');
    const rows = el.querySelectorAll('tbody tr');
    setTotalRows(rows.length);

    if (!header || rows.length <= maxRows) {
      setMaxHeight(undefined);
      return;
    }

    let height = header.getBoundingClientRect().height;
    for (let index = 0; index < maxRows; index += 1) {
      height += rows[index].getBoundingClientRect().height;
    }
    setMaxHeight(Math.ceil(height) + 2);
  }, [maxRows]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const sync = () => {
      update();
      measure();
    };

    const frame = requestAnimationFrame(sync);
    const observer = new ResizeObserver(sync);
    observer.observe(el);
    if (el.firstElementChild) observer.observe(el.firstElementChild);
    window.addEventListener('resize', sync);

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener('resize', sync);
    };
  }, [update, measure]);

  const scrollY = Boolean(maxHeight);

  return (
    <div className={`table-scroll-shell ${className ?? ''}`} style={style}>
      <div
        ref={containerRef}
        className={`table-container${scrollY ? ' scroll-y' : ''}`}
        onScroll={update}
        tabIndex={scrollY ? 0 : undefined}
        style={scrollY ? { maxHeight } : undefined}
      >
        {children}
      </div>
      <div className={`table-fade table-fade-left ${canScrollLeft ? 'visible' : ''}`} aria-hidden="true" />
      <div className={`table-fade table-fade-right ${canScrollRight ? 'visible' : ''}`} aria-hidden="true" />
      {scrollY && (
        <p className="table-scroll-note">
          Menampilkan {maxRows} dari {totalRows} data. Scroll di dalam tabel untuk melihat sisanya.
        </p>
      )}
      {hint && (canScrollLeft || canScrollRight) && (
        <p className="table-scroll-hint">{hint}</p>
      )}
    </div>
  );
}
