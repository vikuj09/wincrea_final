import React, { useEffect, useMemo, useState } from 'react';
import {
  Layers,
  ArrowDownToLine,
  ArrowUpFromLine,
  AlertTriangle,
} from 'lucide-react';

import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  BarChart,
  Bar,
} from 'recharts';

import { apiFetch } from '../api/apiFetch';
import StatCard from '../components/common/StatCard';
import Badge, { stockTone } from '../components/common/Badge';
import { stockStatus } from '../utils/calculations';
import {
  lastNDays,
  formatDate,
  isSameDay,
} from '../utils/dateUtils';
import { Link, useOutletContext } from 'react-router-dom';

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const end = new Date(start);
    end.setDate(end.getDate() + 1);
    const api = import.meta.env.VITE_API_URL || '/api';
    // StrictMode immediately cleans up its first effect during development.
    queueMicrotask(async () => {
      if (controller.signal.aborted) return;
      try {
        const response = await apiFetch(
          `${api}/dashboard?start=${+start}&end=${+end}`,
          { signal: controller.signal }
        );
        if (!response.ok) throw new Error('Dashboard unavailable');
        const summary = await response.json();
        if (!controller.signal.aborted) setData(summary);
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      }
    });
    return () => controller.abort();
  }, [attempt]);

  if (failed) return (
    <div className="card p-5" role="alert">
      Could not load the dashboard.
      <button className="ml-3 underline" onClick={() => {
        setFailed(false);
        setAttempt(n => n + 1);
      }}>Retry</button>
    </div>
  );
  if (!data) return (
    <div role="status" className="space-y-4">
      <h1 className="font-display text-2xl">Dashboard</h1>
      <span className="sr-only">Loading dashboard…</span>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 motion-safe:animate-pulse">
        {Array.from({ length: 8 }, (_, i) => <div key={i} className="card h-28 bg-ink-900/5" />)}
      </div>
    </div>
  );
  return <DashboardContent {...data} />;
}

function DashboardContent({ stock, todayIn, products, transactions, topSellers }) {
  // Warm the most frequently used inventory data only after the cards render.
  const { preload } = useOutletContext();
  useEffect(() => {
    if (navigator.connection?.saveData || /2g/.test(navigator.connection?.effectiveType || '')) return;
    const timer = setTimeout(() => {
      if (!document.hidden) preload('/rolls');
    }, 350);
    return () => clearTimeout(timer);
  }, [preload]);

  const todayOut = useMemo(() => {
    return transactions
      .filter((t) => {
        const type = String(t.transaction_type || '').toUpperCase();
        if (type !== 'OUTWARD') return false;

        const createdAt = t.created_at ?? t.createdAt ?? null;
        return createdAt && isSameDay(createdAt);
      })
      .reduce(
        (total, t) => ({
          rolls: total.rolls + Number(t.total_rolls ?? t.items?.length ?? 0),
          meters: total.meters + Number(t.total_quantity ?? 0),
        }),
        { rolls: 0, meters: 0 }
      );
  }, [transactions]);

  const last30DaysOut = useMemo(() => {
    const now = Date.now();
    const cutoff = now - 30 * 24 * 60 * 60 * 1000;

    return transactions.reduce((total, transaction) => {
      const timestamp = new Date(transaction.created_at ?? transaction.createdAt).getTime();
      if (
        String(transaction.transaction_type || '').toUpperCase() !== 'OUTWARD' ||
        !Number.isFinite(timestamp) || timestamp < cutoff || timestamp > now
      ) return total;

      return {
        meters: total.meters + Number(transaction.total_quantity || 0),
        rolls: total.rolls + Number(transaction.total_rolls ?? transaction.items?.length ?? 0),
      };
    }, { meters: 0, rolls: 0 });
  }, [transactions]);

  const reorderAlerts = useMemo(() => products
    .filter(p => stockStatus(p.meters, p.reorderLevel) !== 'ok')
    .map(product => ({ product, meters: Number(product.meters.toFixed(2)) }))
    .sort((a, b) => a.meters - b.meters), [products]);

  const trend = useMemo(() => {
    const days = lastNDays(14);

    return days.map((day) => {
      const inward = transactions
        .filter(
          (t) =>
            t.transaction_type === 'INWARD' &&
            isSameDay(
              t.created_at,
              day
            )
        )
        .reduce(
          (total, t) =>
            total +
            Number(t.total_quantity || 0),
          0
        );

      const outward = transactions
        .filter(
          (t) =>
            t.transaction_type === 'OUTWARD' &&
            isSameDay(
              t.created_at,
              day
            )
        )
        .reduce(
          (total, t) =>
            total +
            Number(t.total_quantity || 0),
          0
        );

      return {
        date: formatDate(day, {
          day: '2-digit',
          month: 'short',
          year: undefined,
        }),
        Inward: inward,
        Outward: outward,
      };
    });
  }, [transactions]);

  // ============================================================
  // STOCK BY PRODUCT
  // ============================================================

  const stockByProduct = useMemo(() => products
    .filter(p => p.meters > 0)
    .map(p => ({ name: p.sku, meters: p.meters }))
    .sort((a, b) => b.meters - a.meters)
    .slice(0, 10), [products]);

  // UI
  // ============================================================

  return (
    <div className="space-y-6">

      {/* HEADER */}

      <div>
        <h1 className="font-display text-2xl">
          Dashboard
        </h1>

        <p className="text-sm text-ink-700/60 mt-1">
          Live overview of stock, movement, and reorder health.
        </p>
      </div>

      {/* ======================================================
          STAT CARDS
      ====================================================== */}

      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4">

        <StatCard
          label="Rolls on hand"
          value={stock.rolls.toLocaleString('en-IN')}
          icon={Layers}
        />

        <StatCard
          label="Meters on hand"
          value={`${stock.meters.toLocaleString('en-IN')} m`}
          icon={Layers}
          tone="loom"
        />

        <StatCard
          label="Today's inward (metres)"
          value={`${todayIn.meters.toLocaleString('en-IN')} m`}
          icon={ArrowDownToLine}
          tone="good"
        />

        <StatCard
          label="Today's inward rolls"
          value={todayIn.rolls.toLocaleString('en-IN')}
          icon={ArrowDownToLine}
          tone="good"
        />

        <StatCard
          label="Today's outward (metres)"
          value={`${todayOut.meters.toLocaleString('en-IN')} m`}
          icon={ArrowUpFromLine}
          tone="warn"
        />

        <StatCard
          label="Today's outward rolls"
          value={todayOut.rolls.toLocaleString('en-IN')}
          icon={ArrowUpFromLine}
          tone="warn"
        />

        <StatCard
          label="Outward · last 30 days"
          value={`${last30DaysOut.meters.toLocaleString('en-IN', { maximumFractionDigits: 2 })} m`}
          sub={`${last30DaysOut.rolls.toLocaleString('en-IN')} rolls dispatched`}
          icon={ArrowUpFromLine}
          tone="loom"
        />

      </div>

      {/* ======================================================
          MOVEMENT + REORDER
      ====================================================== */}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">

        {/* MOVEMENT */}

        <div className="card p-4 lg:col-span-2">

          <h2 className="font-display text-base mb-3">
            14-day movement trend
          </h2>

          <ResponsiveContainer
            width="100%"
            height={260}
          >

            <LineChart data={trend}>

              <CartesianGrid
                strokeDasharray="3 3"
                stroke="#E9E4D8"
              />

              <XAxis
                dataKey="date"
                tick={{ fontSize: 11 }}
                stroke="#8A8578"
              />

              <YAxis
                tick={{ fontSize: 11 }}
                stroke="#8A8578"
              />

              <Tooltip
                contentStyle={{
                  fontSize: 12,
                  borderRadius: 6,
                }}
              />

              <Line
                type="monotone"
                dataKey="Inward"
                stroke="#3E7D5A"
                strokeWidth={2}
                dot={false}
              />

              <Line
                type="monotone"
                dataKey="Outward"
                stroke="#B34D3C"
                strokeWidth={2}
                dot={false}
              />

            </LineChart>

          </ResponsiveContainer>

        </div>

        {/* REORDER */}

        <div className="card p-4">

          <div className="flex items-center gap-2 mb-3">

            <AlertTriangle
              size={16}
              className="text-signal-warn"
            />

            <h2 className="font-display text-base">
              Reorder alerts
            </h2>

          </div>

          <div className="space-y-2 max-h-64 overflow-y-auto pr-1">

            {reorderAlerts.length === 0 && (
              <p className="text-sm text-ink-700/50">
                All products above reorder level.
              </p>
            )}

            {reorderAlerts.map(
              ({ product, meters }) => (

                <div
                  key={product.id}
                  className="flex flex-wrap items-center justify-between text-sm"
                >

                  <div>

                    <p className="font-medium">
                      {product.sku}
                    </p>

                    <p className="text-xs text-ink-700/50">

                      {meters} m / reorder{' '}

                      {product.reorderLevel} m

                    </p>

                  </div>

                  <Badge
                    tone={stockTone(
                      stockStatus(
                        meters,
                        product.reorderLevel
                      )
                    )}
                  >
                    {stockStatus(
                      meters,
                      product.reorderLevel
                    )}
                  </Badge>

                </div>

              )
            )}

          </div>

          <Link
            to="/suppliers"
            className="text-xs text-loom-600 hover:underline mt-3 inline-block"
          >
            Go to purchase recommendations →
          </Link>

        </div>

      </div>

      {/* ======================================================
          STOCK + TOP SELLERS
      ====================================================== */}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">

        {/* STOCK BY PRODUCT */}

        <div className="card p-4 lg:col-span-2">

          <h2 className="font-display text-base mb-3">
            Stock by product (top 10)
          </h2>

          <ResponsiveContainer
            width="100%"
            height={260}
          >

            <BarChart data={stockByProduct}>

              <CartesianGrid
                strokeDasharray="3 3"
                stroke="#E9E4D8"
              />

              <XAxis
                dataKey="name"
                tick={{ fontSize: 11 }}
                stroke="#8A8578"
              />

              <YAxis
                tick={{ fontSize: 11 }}
                stroke="#8A8578"
              />

              <Tooltip
                contentStyle={{
                  fontSize: 12,
                  borderRadius: 6,
                }}
              />

              <Bar
                dataKey="meters"
                fill="#B9812F"
                radius={[
                  3,
                  3,
                  0,
                  0,
                ]}
              />

            </BarChart>

          </ResponsiveContainer>

        </div>

        {/* TOP SELLERS */}

        <div className="card p-4">

          <h2 className="font-display text-base mb-3">
            Top sellers (30 days)
          </h2>

          <div className="space-y-3">

            {topSellers.length === 0 && (
              <p className="text-sm text-ink-700/50">
                No outward movement yet.
              </p>
            )}

            {topSellers.map(
              ({ product, meters }, index) => (

                <div
                  key={product.id}
                  className="flex flex-wrap items-center justify-between text-sm"
                >

                  <div className="flex items-center gap-2">

                    <span className="w-5 h-5 rounded-full bg-loom-100 text-loom-700 text-xs flex items-center justify-center font-medium">
                      {index + 1}
                    </span>

                    <span>
                      {product.sku}
                    </span>

                  </div>

                  <span className="text-ink-700/60">

                    {meters.toLocaleString(
                      'en-IN'
                    )}{' '}
                    m

                  </span>

                </div>

              )
            )}

          </div>

        </div>

      </div>

    </div>
  );
}
