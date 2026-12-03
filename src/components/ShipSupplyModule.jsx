import React, { useEffect, useRef, useState } from 'react';
import { PackageCheck, Plus, PenTool, AlertTriangle, CheckCircle2, Trash2, Sparkles } from 'lucide-react';
import { api, fcfa } from '../api';

export default function ShipSupplyModule({ onNotify }) {
  const [catalog, setCatalog] = useState([]);
  const [quotes, setQuotes] = useState([]);
  const [vesselName, setVesselName] = useState('MV Mare Nostrum');
  const [port, setPort] = useState('Dakar (Môle 10)');
  const [draftLines, setDraftLines] = useState([
    { impa_code: '001105', qty: 80 },
    { impa_code: '174101', qty: 3 },
  ]);

  // e-BDN signature state
  const [signingQuote, setSigningQuote] = useState(null);
  const [captainName, setCaptainName] = useState('');
  const canvasRef = useRef(null);
  const isDrawing = useRef(false);

  const load = async () => {
    const [cat, qts] = await Promise.all([
      api('/api/shipsupply/catalog'),
      api('/api/shipsupply/quotes'),
    ]);
    setCatalog(cat);
    setQuotes(qts);
  };

  useEffect(() => {
    load();
  }, []);

  const adjustStock = async (id, delta) => {
    await api(`/api/shipsupply/catalog/${id}/adjust`, { method: 'POST', body: JSON.stringify({ delta }) });
    await load();
  };

  const addDraftLine = () => {
    if (catalog.length === 0) return;
    setDraftLines([...draftLines, { impa_code: catalog[0].impa_code, qty: 10 }]);
  };

  const computePreview = () => {
    let cost = 0;
    let sale = 0;
    for (const l of draftLines) {
      const it = catalog.find((c) => c.impa_code === l.impa_code);
      if (it) {
        cost += it.unit_cost_fcfa * (Number(l.qty) || 0);
        sale += it.unit_price_fcfa * (Number(l.qty) || 0);
      }
    }
    const margin = sale > 0 ? (((sale - cost) / sale) * 100).toFixed(1) : '0.0';
    return { cost, sale, margin };
  };

  const createQuote = async (e) => {
    e.preventDefault();
    try {
      const res = await api('/api/shipsupply/quotes', {
        method: 'POST',
        body: JSON.stringify({ vessel_name: vesselName, port, lines: draftLines }),
      });
      onNotify?.(`Devis IMPA ${res.quote_ref} généré (${fcfa(res.total_sale_fcfa)} — Marge ${res.margin_pct}%)`);
      await load();
    } catch (err) {
      onNotify?.(err.message, 'error');
    }
  };

  // Signature pad handlers
  const startDraw = (e) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    isDrawing.current = true;
    const ctx = canvas.getContext('2d');
    const rect = canvas.getBoundingClientRect();
    const x = (e.touches ? e.touches[0].clientX : e.clientX) - rect.left;
    const y = (e.touches ? e.touches[0].clientY : e.clientY) - rect.top;
    ctx.beginPath();
    ctx.moveTo(x, y);
  };

  const moveDraw = (e) => {
    if (!isDrawing.current || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const rect = canvas.getBoundingClientRect();
    const x = (e.touches ? e.touches[0].clientX : e.clientX) - rect.left;
    const y = (e.touches ? e.touches[0].clientY : e.clientY) - rect.top;
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#0B1F3A';
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const endDraw = () => {
    isDrawing.current = false;
  };

  const submitSignature = async (e) => {
    e.preventDefault();
    if (!signingQuote || !captainName.trim()) return;
    const dataUrl = canvasRef.current ? canvasRef.current.toDataURL() : 'SIGNED';
    await api(`/api/shipsupply/quotes/${signingQuote.id}/sign-ebdn`, {
      method: 'POST',
      body: JSON.stringify({ captain_signed_by: captainName, signature_data: dataUrl }),
    });
    onNotify?.(`e-BDN signé à bord par ${captainName} ! Stocks Môle 10 mis à jour.`);
    setSigningQuote(null);
    setCaptainName('');
    await load();
  };

  const preview = computePreview();

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-wrap justify-between items-center gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#0B1F3A] flex items-center gap-2">
            <PackageCheck className="w-5 h-5 text-sky-600" /> Module 03 — Maritalia ShipSupply (IMPA / ISSA, Stocks & e-BDN)
          </h2>
          <p className="text-xs text-slate-500">
            Chiffrage RFQ ultra-rapide sur codes IMPA, surveillance chaîne du froid / Bonded Stores et signature électronique à bord.
          </p>
        </div>
        <span className="rounded-full bg-sky-50 border border-sky-200 px-3 py-1 text-xs font-semibold text-sky-800">
          Membre ISSA SN 0003 • Entrepôts Môle 10
        </span>
      </div>

      {/* Top Grid: Chiffrage RFQ IMPA + Devis & e-BDN */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Générateur RFQ IMPA */}
        <form onSubmit={createQuote} className="lg:col-span-6 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#0B1F3A] flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-500" /> Chiffrage Rapide RFQ (Référentiel IMPA)
            </h3>
            <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full">
              Marge estimée : {preview.margin}%
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <input required placeholder="Nom du navire" value={vesselName} onChange={(e) => setVesselName(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2" />
            <select value={port} onChange={(e) => setPort(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2">
              <option>Dakar (Môle 10)</option>
              <option>Dakar (Rade)</option>
              <option>Sendou</option>
              <option>Ziguinchor</option>
            </select>
          </div>

          <div className="space-y-2">
            {draftLines.map((line, idx) => (
              <div key={idx} className="flex gap-2 items-center text-xs">
                <select
                  value={line.impa_code}
                  onChange={(e) => {
                    const copy = [...draftLines];
                    copy[idx].impa_code = e.target.value;
                    setDraftLines(copy);
                  }}
                  className="flex-1 rounded-lg border border-slate-300 px-2.5 py-2"
                >
                  {catalog.map((c) => (
                    <option key={c.impa_code} value={c.impa_code}>
                      [{c.impa_code}] {c.name} ({fcfa(c.unit_price_fcfa)}/{c.unit})
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min="1"
                  value={line.qty}
                  onChange={(e) => {
                    const copy = [...draftLines];
                    copy[idx].qty = Number(e.target.value);
                    setDraftLines(copy);
                  }}
                  className="w-20 rounded-lg border border-slate-300 px-2.5 py-2 text-center"
                />
                <button
                  type="button"
                  onClick={() => setDraftLines(draftLines.filter((_, i) => i !== idx))}
                  className="p-2 text-slate-400 hover:text-rose-600"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>

          <div className="flex justify-between items-center pt-2">
            <button type="button" onClick={addDraftLine} className="text-xs font-semibold text-sky-600 hover:text-sky-800 flex items-center gap-1">
              <Plus className="w-4 h-4" /> Ajouter une ligne IMPA
            </button>
            <div className="text-right">
              <div className="text-[11px] text-slate-500">Total Vente Devis</div>
              <div className="text-base font-bold text-[#0B1F3A]">{fcfa(preview.sale)}</div>
            </div>
          </div>

          <button type="submit" className="w-full rounded-xl bg-[#0B1F3A] hover:bg-[#16355E] text-white py-2.5 text-sm font-semibold">
            Générer & Envoyer le Devis IMPA
          </button>
        </form>

        {/* Devis & Preuve de livraison e-BDN */}
        <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
          <h3 className="text-sm font-bold text-[#0B1F3A] flex items-center gap-2">
            <PenTool className="w-4 h-4 text-sky-600" /> Commandes & Bons de Livraison Électroniques (e-BDN)
          </h3>

          <div className="space-y-2.5">
            {quotes.map((q) => (
              <div key={q.id} className="rounded-xl border border-slate-200 p-3.5 hover:bg-slate-50 transition">
                <div className="flex flex-wrap justify-between items-start gap-2">
                  <div>
                    <div className="text-xs font-bold text-sky-700">{q.quote_ref} • {q.port}</div>
                    <div className="text-sm font-bold text-slate-900">{q.vessel_name} ({q.items_count} lignes IMPA)</div>
                    <div className="text-xs text-slate-600 mt-0.5">
                      Montant : <b>{fcfa(q.total_sale_fcfa)}</b> • Marge : <b>{q.margin_pct}%</b>
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-1.5">
                    <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                      q.status === 'Livré e-BDN' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                    }`}>
                      {q.status}
                    </span>
                    {q.status !== 'Livré e-BDN' ? (
                      <button
                        onClick={() => setSigningQuote(q)}
                        className="text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 px-3 py-1 rounded-lg flex items-center gap-1"
                      >
                        <PenTool className="w-3 h-3" /> Signer e-BDN à bord
                      </button>
                    ) : (
                      <div className="text-[11px] text-emerald-700 flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Signé par {q.captain_signed_by}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Signature Pad Modal-inline */}
          {signingQuote && (
            <form onSubmit={submitSignature} className="mt-4 rounded-xl border-2 border-emerald-500 bg-emerald-50/50 p-4 space-y-3">
              <div className="text-xs font-bold text-emerald-900">
                Validation Livraison à Bord — {signingQuote.quote_ref} ({signingQuote.vessel_name})
              </div>
              <input
                required
                placeholder="Nom & Grade (ex: Capt. Marco Rossi / Chief Engineer)"
                value={captainName}
                onChange={(e) => setCaptainName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
              />
              <div>
                <div className="text-[11px] text-slate-600 mb-1">Signature tactile Commandant / Chef Mécanicien :</div>
                <canvas
                  ref={canvasRef}
                  width={420}
                  height={110}
                  onMouseDown={startDraw}
                  onMouseMove={moveDraw}
                  onMouseUp={endDraw}
                  onMouseLeave={endDraw}
                  onTouchStart={startDraw}
                  onTouchMove={moveDraw}
                  onTouchEnd={endDraw}
                  className="w-full h-28 bg-white rounded-lg border border-slate-300 cursor-crosshair touch-none"
                />
              </div>
              <div className="flex gap-2 justify-end">
                <button type="button" onClick={() => setSigningQuote(null)} className="px-3 py-1.5 text-xs rounded-lg border border-slate-300 bg-white">
                  Annuler
                </button>
                <button type="submit" className="px-4 py-1.5 text-xs rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold">
                  Valider & Déclencher Facturation
                </button>
              </div>
            </form>
          )}
        </div>
      </div>

      {/* Catalogue & Stocks Môle 10 */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
        <h3 className="text-sm font-bold text-[#0B1F3A] mb-3">
          Stocks Entrepôts Môle 10 (Chaîne du Froid, DLC & Bonded Stores)
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-600 uppercase">
              <tr>
                <th className="px-3 py-2">Code IMPA</th>
                <th className="px-3 py-2">Désignation</th>
                <th className="px-3 py-2">Catégorie / Zone</th>
                <th className="px-3 py-2">DLC / Statut</th>
                <th className="px-3 py-2 text-right">Prix Vente</th>
                <th className="px-3 py-2 text-center">Stock</th>
                <th className="px-3 py-2 text-center">Ajustement</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {catalog.map((item) => {
                const low = item.stock_qty <= item.min_stock;
                return (
                  <tr key={item.id} className="hover:bg-slate-50">
                    <td className="px-3 py-2.5 font-mono font-bold text-[#0B1F3A]">{item.impa_code}</td>
                    <td className="px-3 py-2.5 font-medium text-slate-900">
                      {item.name}
                      {item.is_bonded === 1 && (
                        <span className="ml-2 px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-semibold">
                          BONDED
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-slate-600">{item.category} • {item.storage_zone}</td>
                    <td className="px-3 py-2.5 text-slate-600">{item.expiry_date || 'Non périssable'}</td>
                    <td className="px-3 py-2.5 text-right font-semibold">{fcfa(item.unit_price_fcfa)}</td>
                    <td className="px-3 py-2.5 text-center">
                      <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-bold ${
                        low ? 'bg-rose-100 text-rose-800' : 'bg-emerald-100 text-emerald-800'
                      }`}>
                        {low && <AlertTriangle className="w-3 h-3" />}
                        {item.stock_qty} {item.unit}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-center space-x-1">
                      <button onClick={() => adjustStock(item.id, -5)} className="px-2 py-0.5 rounded border border-slate-300 hover:bg-slate-100">-5</button>
                      <button onClick={() => adjustStock(item.id, 10)} className="px-2 py-0.5 rounded border border-slate-300 hover:bg-slate-100">+10</button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
