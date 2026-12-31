function escapeHtml(value: string | number | undefined | null): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function buildFreshOpsManifestHtml(params: {
  manifestDate: string;
  picklists: Array<{ picklistRef?: string | null; status?: string | null; totalOrders?: number | null; totalItems?: number | null }>;
  routes: Array<{ routeRef?: string | null; status?: string | null; slotLabel?: string | null; totalStops?: number | null; codCashToCollect?: number | null; runnerName?: string | null }>;
}): string {
  const pickRows = params.picklists
    .map(
      (p, i) =>
        `<tr><td>${i + 1}</td><td style="font-family:monospace">${escapeHtml(p.picklistRef)}</td><td>${escapeHtml(p.status)}</td><td style="text-align:right">${escapeHtml(p.totalOrders ?? 0)}</td><td style="text-align:right">${escapeHtml(p.totalItems ?? 0)}</td></tr>`,
    )
    .join('');
  const routeRows = params.routes
    .map(
      (r, i) =>
        `<tr><td>${i + 1}</td><td style="font-family:monospace">${escapeHtml(r.routeRef)}</td><td>${escapeHtml(r.slotLabel || '—')}</td><td>${escapeHtml(r.runnerName || 'Unassigned')}</td><td>${escapeHtml(r.status)}</td><td style="text-align:right">${escapeHtml(r.totalStops ?? 0)}</td><td style="text-align:right">${r.codCashToCollect != null && r.codCashToCollect > 0 ? `₹${r.codCashToCollect}` : '—'}</td></tr>`,
    )
    .join('');

  return `<!doctype html><html><head><meta charset="utf-8"><title>Fresh Dispatch Manifest ${escapeHtml(params.manifestDate)}</title><style>
    @page { size: A4 portrait; margin: 12mm; }
    body { font-family: Arial, sans-serif; color: #131B2E; font-size: 12px; }
    h1 { font-size: 18px; margin: 0 0 4px; }
    h2 { font-size: 14px; margin: 18px 0 6px; }
    table { width: 100%; border-collapse: collapse; margin-top: 6px; }
    th, td { border: 1px solid #CBD5E1; padding: 6px; text-align: left; }
    .sign { margin-top: 28px; display: flex; justify-content: space-between; }
  </style></head><body>
    <h1>Mana Fresh Operations Manifest · ${escapeHtml(params.manifestDate)}</h1>
    <div>Printed: ${escapeHtml(new Date().toLocaleString())} · Picklists: ${params.picklists.length} · Routes: ${params.routes.length}</div>
    <h2>Vendor Picklists</h2>
    ${params.picklists.length ? `<table><thead><tr><th>#</th><th>Picklist Ref</th><th>Status</th><th style="text-align:right">Orders</th><th style="text-align:right">Items</th></tr></thead><tbody>${pickRows}</tbody></table>` : '<p>No picklists generated for this date.</p>'}
    <h2>Delivery Routes</h2>
    ${params.routes.length ? `<table><thead><tr><th>#</th><th>Route Ref</th><th>Slot</th><th>Runner</th><th>Status</th><th style="text-align:right">Stops</th><th style="text-align:right">COD</th></tr></thead><tbody>${routeRows}</tbody></table>` : '<p>No delivery routes generated for this date.</p>'}
    <div class="sign"><div>Hub Dispatcher: ___________________</div><div>Security / Gate Copy: ___________________</div></div>
  </body></html>`;
}

export function openPrintWindow(html: string): { ok: boolean; message: string } {
  const win = window.open('', '_blank', 'width=900,height=700');
  if (!win) {
    return {
      ok: false,
      message: 'Print popup was blocked by your browser. Allow popups for this portal and try again.',
    };
  }
  win.document.open();
  win.document.write(html);
  win.document.close();
  win.focus();
  window.setTimeout(() => {
    try {
      win.print();
    } catch {
      // Leave window open for manual print.
    }
  }, 200);
  return { ok: true, message: 'Printable manifest opened in browser print dialog.' };
}
