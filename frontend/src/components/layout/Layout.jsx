import { usePageData } from './usePageData';
import React, { useEffect, useRef, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { X } from 'lucide-react';
import Sidebar from './Sidebar';
import Header from './Header';

export default function Layout() {
  const [menuOpen, setMenuOpen] = useState(false);
  const drawer = useRef(null);
  const location = useLocation();
  const page = usePageData(location.pathname);
  useEffect(() => { setMenuOpen(false); }, [location.pathname]);
  useEffect(() => {
    if (!menuOpen) return;
    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    drawer.current?.querySelector('button')?.focus();
    const media = window.matchMedia('(min-width: 1024px)');
    const closeOnDesktop = () => { if (media.matches) setMenuOpen(false); };
    media.addEventListener('change', closeOnDesktop);
    function handleKey(event) {
      if (event.key === 'Escape') setMenuOpen(false);
      if (event.key !== 'Tab') return;
      const controls = [...drawer.current.querySelectorAll('a[href], button, input, select, textarea, [tabindex="0"]')].filter(el => !el.disabled && el.getClientRects().length);
      const first = controls[0], last = controls[controls.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    }
    document.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKey);
      media.removeEventListener('change', closeOnDesktop);
      previousFocus?.focus();
    };
  }, [menuOpen]);
  return (
    <div className="flex min-h-screen bg-canvas">
      <div className="hidden lg:block"><Sidebar preload={page.preload} /></div>
      {menuOpen && <div className="fixed inset-0 z-[60] lg:hidden">
        <div className="absolute inset-0 bg-ink-950/60" onClick={() => setMenuOpen(false)} />
        <div ref={drawer} id="mobile-navigation" role="dialog" aria-modal="true" aria-label="Navigation" className="relative h-[100dvh] w-72 max-w-[85vw]">
          <button type="button" className="absolute right-2 top-2 z-10 rounded-lg p-3 text-white bg-ink-800" aria-label="Close navigation" onClick={() => setMenuOpen(false)}><X size={20} /></button>
          <Sidebar preload={page.preload} mobile onNavigate={() => setMenuOpen(false)} />
        </div>
      </div>}
      <div className="flex-1 flex flex-col min-w-0" {...(menuOpen ? { inert: '' } : {})}>
        <Header prepareSearch={page.search} menuOpen={menuOpen} onOpenMenu={() => setMenuOpen(true)} />
        <main className="flex-1 min-w-0 p-3 sm:p-5 lg:p-6 max-w-[1400px] w-full mx-auto">
          {page.error ? (
            <div role="alert" className="card p-4">Could not load this page.
              <button className="underline ml-3" onClick={page.retry}>Retry</button>
            </div>
          ) : page.ready ? <React.Suspense fallback={<div role="status" className="card p-5">Loading…</div>}><Outlet context={{ preload: page.preload, history: page.history }} /></React.Suspense> : (
            <div role="status" className="card p-5 motion-safe:animate-pulse">Loading records…</div>
          )}
        </main>
      </div>
    </div>
  );
}
