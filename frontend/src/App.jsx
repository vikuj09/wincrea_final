import React, { lazy, Suspense } from 'react';
import {
  Routes,
  Route,
  Navigate,
} from 'react-router-dom';

import Layout from './components/layout/Layout';
import { useApp } from './context/AppContext';

import Login from './pages/Login';

const Dashboard = lazy(() => import('./pages/Dashboard'));
const ProductMaster = lazy(() => import('./pages/ProductMaster'));
const RollInventory = lazy(() => import('./pages/RollInventory'));
const Inward = lazy(() => import('./pages/Inward'));
const Outward = lazy(() => import('./pages/Outward'));
const Returns = lazy(() => import('./pages/Returns'));
const Adjustments = lazy(() => import('./pages/Adjustments'));
const Customers = lazy(() => import('./pages/Customers'));
const Suppliers = lazy(() => import('./pages/Suppliers'));
const Analytics = lazy(() => import('./pages/Analytics'));
const Ledger = lazy(() => import('./pages/Ledger'));
const Settings = lazy(() => import('./pages/Settings'));

const SharedProductMaster = lazy(() => import('./pages/SharedProductMaster'));
const SharedRollInventory = lazy(() => import('./pages/SharedRollInventory'));


// ============================================================
// PROTECTED ERP ROUTES
// ============================================================

function ProtectedRoutes() {

  const {
    isAuthenticated,
  } = useApp();


  if (!isAuthenticated) {

    return (
      <Navigate
        to="/login"
        replace
      />
    );

  }


  return (

    <Routes>

      <Route element={<Layout />}>

        <Route
          path="/"
          element={<Dashboard />}
        />

        <Route
          path="/products"
          element={<ProductMaster />}
        />

        <Route
          path="/rolls"
          element={<RollInventory />}
        />

        <Route
          path="/inward"
          element={<Inward />}
        />

        <Route
          path="/outward"
          element={<Outward />}
        />

        <Route
          path="/returns"
          element={<Returns />}
        />

        <Route
          path="/adjustments"
          element={<Adjustments />}
        />

        <Route
          path="/customers"
          element={<Customers />}
        />

        <Route
          path="/suppliers"
          element={<Suppliers />}
        />

        <Route
          path="/analytics"
          element={<Analytics />}
        />

        <Route
          path="/ledger"
          element={<Ledger />}
        />

        <Route
          path="/settings"
          element={<Settings />}
        />

      </Route>

    </Routes>

  );
}


// ============================================================
// APP
// ============================================================

export default function App() {
  return <Suspense fallback={<div role="status" className="p-5">Loading…</div>}>
    <AppRoutes />
  </Suspense>;
}

function AppRoutes() {

  const {
    authLoading,
    isAuthenticated,
  } = useApp();


  // ----------------------------------------------------------
  // CHECKING EXISTING LOGIN SESSION
  // ----------------------------------------------------------

  if (authLoading) {

    return (

      <div className="min-h-screen flex items-center justify-center bg-canvas">

        <div className="text-center">

          <p className="font-display text-lg text-ink-700/60">
            Loading Window Creators ERP…
          </p>

        </div>

      </div>

    );

  }


  return (

    <Routes>

      {/* ======================================================
          LOGIN
      ====================================================== */}

      <Route
        path="/login"
        element={
          isAuthenticated
            ? (
              <Navigate
                to="/"
                replace
              />
            )
            : (
              <Login />
            )
        }
      />


      {/* ======================================================
          PUBLIC SHARED PRODUCT MASTER
      ====================================================== */}

      <Route
        path="/shared/products/:token"
        element={
          <SharedProductMaster />
        }
      />


      {/* ======================================================
          PUBLIC SHARED ROLL INVENTORY
      ====================================================== */}

      <Route
        path="/shared/rolls/:token"
        element={
          <SharedRollInventory />
        }
      />


      {/* ======================================================
          PROTECTED ERP
      ====================================================== */}

      <Route
        path="/*"
        element={
          <ProtectedRoutes />
        }
      />

    </Routes>

  );
}