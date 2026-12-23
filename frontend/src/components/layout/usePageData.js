import { useEffect, useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';

// Dashboard has its own compact summary API.
const pages = {
  '/products': ['products'],
  '/rolls': ['products', 'rolls'],
  '/inward': ['products', 'rolls', 'suppliers'],
  '/outward': ['products', 'rolls', 'customers'],
  '/returns': ['products', 'rolls'],
  '/adjustments': ['products', 'rolls', 'adjustments'],
  '/customers': ['customers'],
  '/suppliers': ['suppliers', 'products', 'rolls', 'customers', 'invoices', 'transactions'],
  '/analytics': ['products', 'rolls', 'transactions', 'adjustments', 'orders'],
  '/ledger': ['transactions', 'adjustments'],
  '/settings': ['products', 'users'],
};

export function usePageData(pathname) {
  const { currentUser, loadProducts, loadRolls, loadCustomers, loadSuppliers,
    loadTransactions, loadUsers, loadPurchaseOrders, loadAdjustments, loadProformaInvoices } = useApp();
  const path = pathname.toLowerCase().replace(/\/$/, '');
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState({});
  const session = useMemo(() => {
    const loaders = {
      products: loadProducts, rolls: loadRolls, customers: loadCustomers, suppliers: loadSuppliers,
      transactions: loadTransactions, users: currentUser.role === 'ADMIN' ? loadUsers : null,
      orders: loadPurchaseOrders, adjustments: loadAdjustments, invoices: loadProformaInvoices,
    };
    // Data lives in AppContext and mutations refresh it. Share both in-flight
    // and recently completed requests, without persisting data across logins.
    const requests = new Map();
    function ensure(keys) {
      return Promise.all(keys.map(key => {
        if (!loaders[key]) return;
        const previous = requests.get(key);
        if (previous && Date.now() < previous.expires) return previous.promise;
        const entry = { expires: Infinity };
        entry.promise = loaders[key]().then(() => {
          entry.expires = Date.now() + 30000;
        }).catch(error => {
          requests.delete(key);
          throw error;
        });
        requests.set(key, entry);
        return entry.promise;
      }));
    }
    function preload(route) {
      if (pages[route] && !navigator.connection?.saveData) ensure(pages[route]).catch(() => {});
    }
    return { ensure, preload, history: () => ensure(['products', 'transactions']), search: () => ensure(['products', 'rolls', 'customers']) };
  }, [currentUser.id, currentUser.role, loadProducts, loadRolls, loadCustomers, loadSuppliers,
    loadTransactions, loadUsers, loadPurchaseOrders, loadAdjustments, loadProformaInvoices]);

  useEffect(() => {
    if (!pages[path]) return;
    let active = true;
    session.ensure(pages[path]).then(
      () => { if (active) setResult({ path, session, attempt }); },
      () => { if (active) setResult({ path, session, attempt, error: true }); },
    );
    return () => { active = false; };
  }, [path, session, attempt]);
  const ready = !pages[path] || (result.path === path && result.session === session && result.attempt === attempt);
  return { ready, preload: session.preload, history: session.history, error: !!pages[path] && ready && result.error, retry: () => setAttempt(n => n + 1), search: session.search };
}
