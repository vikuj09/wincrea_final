import React, { useEffect, useRef, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { X } from 'lucide-react';
import Sidebar from './Sidebar';
import Header from './Header';

export default function Layout() {
  const [menuOpen, setMenuOpen] = useState(false);
  const drawer = useRef(null);
  const location = useLocation();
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
      <div className="hidden lg:block"><Sidebar /></div>
      {menuOpen && <div className="fixed inset-0 z-[60] lg:hidden">
        <div className="absolute inset-0 bg-ink-950/60" onClick={() => setMenuOpen(false)} />
        <div ref={drawer} id="mobile-navigation" role="dialog" aria-modal="true" aria-label="Navigation" className="relative h-[100dvh] w-72 max-w-[85vw]">
          <button type="button" className="absolute right-2 top-2 z-10 rounded-lg p-3 text-white bg-ink-800" aria-label="Close navigation" onClick={() => setMenuOpen(false)}><X size={20} /></button>
          <Sidebar mobile onNavigate={() => setMenuOpen(false)} />
        </div>
      </div>}
      <div className="flex-1 flex flex-col min-w-0" {...(menuOpen ? { inert: '' } : {})}>
        <Header menuOpen={menuOpen} onOpenMenu={() => setMenuOpen(true)} />
        <main className="flex-1 min-w-0 p-3 sm:p-5 lg:p-6 max-w-[1400px] w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
