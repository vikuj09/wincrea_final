import React, { useState } from 'react';

// Slice only after filtering and sorting. Selection, exports and totals use all rows.
export function usePagination(rows, resetKey, size = 50) {
  const [cursor, setCursor] = useState({ key: resetKey, page: 0 });
  const count = rows.length;
  const pages = Math.ceil(count / size);
  const page = Math.max(0, Math.min(cursor.page, pages - 1));
  if (cursor.key !== resetKey) setCursor({ key: resetKey, page: 0 });
  else if (cursor.page !== page) setCursor({ key: resetKey, page });
  const offset = page * size;
  return {
    visible: rows.slice(offset, offset + size),
    controls: pages > 1 ? (
      <nav aria-label="Results pages" className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs text-ink-700">
        <span aria-live="polite">{offset + 1}–{Math.min(count, offset + size)} of {count}</span>
        <div className="flex items-center gap-2">
          <button type="button" disabled={!page} onClick={() => setCursor({ key: resetKey, page: page - 1 })}
            className="btn-ghost disabled:opacity-40">Previous</button>
          <select aria-label="Page" className="rounded border border-ink-900/10 bg-panel p-2"
            value={page} onChange={event => setCursor({ key: resetKey, page: Number(event.target.value) })}>
            {Array.from({ length: pages }, (_, i) => <option key={i} value={i}>{i + 1} / {pages}</option>)}
          </select>
          <button type="button" disabled={page + 1 >= pages} onClick={() => setCursor({ key: resetKey, page: page + 1 })}
            className="btn-ghost disabled:opacity-40">Next</button>
        </div>
      </nav>
    ) : null,
  };
}
