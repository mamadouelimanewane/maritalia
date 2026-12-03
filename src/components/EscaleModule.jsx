import React, { useEffect, useState } from 'react';
import { Anchor, Plus, CheckCircle2, FileCheck2, Clock, Receipt, ArrowRight } from 'lucide-react';
import { api, fcfa } from '../api';

export default function EscaleModule({ onNotify }) {
  const [calls, setCalls] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [showNewModal, setShowNewModal] = useState(false);

  const [newCall, setNewCall] = useState({
    vessel_name: '', flag: 'Italie', imo_number: '', vessel_type: 'Thonier Congélateur',
    grt: 2500, port: 'Dakar', berth: 'Môle 10', eta: '2026-12-05 08:00',
    etd: '2026-12-07 18:00', owner_name: '', boarding_clerk: 'Moustapha Mbodj',
  });

  const [newItem, setNewItem] = useState({
    category: 'Droits PAD', description: '', pda_amount_fcfa: '', actual_amount_fcfa: '', receipt_ref: '',
  });
  const [newSof, setNewSof] = useState('');

  const load = async () => {
    const data = await api('/api/escales');
    setCalls(data);
    if (!selectedId && data.length > 0) setSelectedId(data[0].id);
  };

  useEffect(() => {
    load();
  }, []);

  const active = calls.find((c) => c.id === selectedId) || calls[0];

  const createCall = async (e) => {
    e.preventDefault();
    try {
      const created = await api('/api/escales', { method: 'POST', body: JSON.stringify(newCall) });
      setShowNewModal(false);
      setSelectedId(created.id);
      await load();
      onNotify?.(`PDA ${created.call_ref} généré automatiquement !`);
    } catch (err) {
      onNotify?.(err.message, 'error');
    }
  };

  const addItem = async (e) => {
    e.preventDefault();
    if (!active) return;
    await api(`/api/escales/${active.id}/items`, { method: 'POST', body: JSON.stringify(newItem) });
    setNewItem({ category: 'Droits PAD', description: '', pda_amount_fcfa: '', actual_amount_fcfa: '', receipt_ref: '' });
    await load();
    onNotify?.('Débours ajouté au compte d’escale.');
  };

  const toggleVerify = async (item) => {
    await api(`/api/escales/items/${item.id}`, {
      method: 'PATCH',
      body: JSON.stringify({
        actual_amount_fcfa: item.actual_amount_fcfa,
        receipt_ref: item.receipt_ref || `DOC-${item.id}`,
        verified: !item.verified,
      }),
    });
    await load();
  };

  const addSof = async (e) => {
    e.preventDefault();
    if (!active || !newSof.trim()) return;
    await api(`/api/escales/${active.id}/sof`, {
      method: 'POST',
      body: JSON.stringify({ event_label: newSof, recorded_by: active.boarding_clerk }),
    });
    setNewSof('');
    await load();
    onNotify?.('Événement SOF enregistré.');
  };

  const closeFda = async () => {
    if (!active) return;
    const res = await api(`/api/escales/${active.id}/close-fda`, { method: 'PATCH' });
    await load();
    onNotify?.(`FDA clôturé pour ${active.vessel_name} : ${fcfa(res.fda_total_fcfa)}`);
  };

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
        <div>
          <h2 className="text-lg font-bold text-[#0B1F3A] flex items-center gap-2">
            <Anchor className="w-5 h-5 text-sky-600" /> Module 02 — Maritalia E-Escale (PDA / FDA & SOF Mobile)
          </h2>
          <p className="text-xs text-slate-500">
            Consignation maritime : générez un Proforma (PDA) en 5 minutes et clôturez le compte final (FDA) sous 48–72h.
          </p>
        </div>
        <button
          onClick={() => setShowNewModal(!showNewModal)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#0B1F3A] hover:bg-[#16355E] text-white px-4 py-2 text-xs font-semibold transition"
        >
          <Plus className="w-4 h-4" /> Nouveau Calcul PDA
        </button>
      </div>

      {/* Modal / Panel création PDA */}
      {showNewModal && (
        <form onSubmit={createCall} className="bg-sky-50 border border-sky-200 rounded-2xl p-5 space-y-3">
          <div className="text-sm font-bold text-[#0B1F3A]">Générateur Automatique de PDA (Calcul barème portuaire selon GRT)</div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
            <input required placeholder="Nom du navire *" value={newCall.vessel_name} onChange={(e) => setNewCall({ ...newCall, vessel_name: e.target.value })} className="rounded-lg border border-slate-300 bg-white px-3 py-2" />
            <input required placeholder="Armateur / Owner *" value={newCall.owner_name} onChange={(e) => setNewCall({ ...newCall, owner_name: e.target.value })} className="rounded-lg border border-slate-300 bg-white px-3 py-2" />
            <input required type="number" placeholder="Jauge Brute (GRT) *" value={newCall.grt} onChange={(e) => setNewCall({ ...newCall, grt: e.target.value })} className="rounded-lg border border-slate-300 bg-white px-3 py-2" />
            <select value={newCall.port} onChange={(e) => setNewCall({ ...newCall, port: e.target.value })} className="rounded-lg border border-slate-300 bg-white px-3 py-2">
              <option>Dakar</option>
              <option>Sendou</option>
              <option>Ziguinchor</option>
              <option>Saint-Louis</option>
            </select>
            <input placeholder="Pavillon" value={newCall.flag} onChange={(e) => setNewCall({ ...newCall, flag: e.target.value })} className="rounded-lg border border-slate-300 bg-white px-3 py-2" />
            <input placeholder="Quai / Poste (ex: Môle 10)" value={newCall.berth} onChange={(e) => setNewCall({ ...newCall, berth: e.target.value })} className="rounded-lg border border-slate-300 bg-white px-3 py-2" />
            <input placeholder="Boarding Clerk" value={newCall.boarding_clerk} onChange={(e) => setNewCall({ ...newCall, boarding_clerk: e.target.value })} className="rounded-lg border border-slate-300 bg-white px-3 py-2" />
            <button type="submit" className="rounded-lg bg-sky-600 hover:bg-sky-700 text-white font-semibold px-3 py-2">
              Calculer & Créer PDA
            </button>
          </div>
        </form>
      )}

      {/* Main Split View */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Liste des escales */}
        <div className="lg:col-span-4 space-y-3">
          {calls.map((c) => (
            <button
              key={c.id}
              onClick={() => setSelectedId(c.id)}
              className={`w-full text-left rounded-2xl border p-4 transition ${
                active?.id === c.id
                  ? 'border-sky-600 bg-sky-50/70 shadow-sm'
                  : 'border-slate-200 bg-white hover:bg-slate-50'
              }`}
            >
              <div className="flex justify-between items-start gap-2">
                <div>
                  <div className="text-[11px] font-bold text-sky-700">{c.call_ref} • {c.port}</div>
                  <div className="text-sm font-bold text-slate-900">{c.vessel_name}</div>
                  <div className="text-xs text-slate-500">{c.owner_name} • {c.grt} GRT</div>
                </div>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                  c.status === 'FDA Clôturé'
                    ? 'bg-emerald-100 text-emerald-800'
                    : c.status === 'En escale'
                    ? 'bg-sky-100 text-sky-800'
                    : 'bg-amber-100 text-amber-800'
                }`}>
                  {c.status}
                </span>
              </div>
              <div className="mt-3 pt-2 border-t border-slate-100 flex justify-between text-xs">
                <span className="text-slate-500">PDA: <b>{fcfa(c.pda_total_fcfa)}</b></span>
                <span className="text-slate-800">Réel/FDA: <b>{fcfa(c.fda_total_fcfa)}</b></span>
              </div>
            </button>
          ))}
        </div>

        {/* Détail PDA/FDA & SOF */}
        {active && (
          <div className="lg:col-span-8 space-y-5">
            {/* Financial KPI strip */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
              <div className="flex flex-wrap justify-between items-start gap-3 mb-4">
                <div>
                  <div className="text-xs font-semibold text-sky-700">{active.call_ref} • IMO {active.imo_number} • Pavillon {active.flag}</div>
                  <h3 className="text-lg font-bold text-[#0B1F3A]">{active.vessel_name} — {active.berth}</h3>
                  <div className="text-xs text-slate-500">Boarding Clerk : {active.boarding_clerk} | ETA {active.eta} → ETD {active.etd}</div>
                </div>
                {active.status !== 'FDA Clôturé' && (
                  <button
                    onClick={closeFda}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 text-xs font-semibold shadow-sm"
                  >
                    <FileCheck2 className="w-4 h-4" /> Clôturer & Émettre FDA
                  </button>
                )}
              </div>

              <div className="grid grid-cols-3 gap-3 mb-5">
                <div className="rounded-xl bg-slate-50 p-3 border border-slate-100">
                  <div className="text-[11px] text-slate-500">Proforma (PDA)</div>
                  <div className="text-base font-bold text-slate-900">{fcfa(active.pda_total_fcfa)}</div>
                </div>
                <div className="rounded-xl bg-sky-50 p-3 border border-sky-100">
                  <div className="text-[11px] text-sky-700">Total Réel / FDA</div>
                  <div className="text-base font-bold text-[#0B1F3A]">{fcfa(active.fda_total_fcfa)}</div>
                </div>
                <div className="rounded-xl bg-amber-50 p-3 border border-amber-100">
                  <div className="text-[11px] text-amber-800">Solde à recouvrer (FDA - Avance)</div>
                  <div className="text-base font-bold text-amber-900">
                    {fcfa(active.fda_total_fcfa - active.advance_received_fcfa)}
                  </div>
                </div>
              </div>

              {/* Disbursement Lines Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-600 uppercase">
                    <tr>
                      <th className="px-3 py-2">Rubrique</th>
                      <th className="px-3 py-2">Libellé</th>
                      <th className="px-3 py-2 text-right">PDA</th>
                      <th className="px-3 py-2 text-right">Réel</th>
                      <th className="px-3 py-2">Pièce / Reçu</th>
                      <th className="px-3 py-2 text-center">Vérifié</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {active.items.map((it) => (
                      <tr key={it.id} className="hover:bg-slate-50">
                        <td className="px-3 py-2 font-semibold text-slate-700">{it.category}</td>
                        <td className="px-3 py-2">{it.description}</td>
                        <td className="px-3 py-2 text-right text-slate-500">{fcfa(it.pda_amount_fcfa)}</td>
                        <td className="px-3 py-2 text-right font-bold text-slate-900">{fcfa(it.actual_amount_fcfa)}</td>
                        <td className="px-3 py-2 font-mono text-[11px] text-slate-600">{it.receipt_ref || '—'}</td>
                        <td className="px-3 py-2 text-center">
                          <button
                            onClick={() => toggleVerify(it)}
                            className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                              it.verified ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-500 hover:bg-amber-100'
                            }`}
                          >
                            {it.verified ? 'Validé' : 'À vérifier'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Add disbursement */}
              <form onSubmit={addItem} className="mt-4 pt-4 border-t border-slate-100 grid grid-cols-2 md:grid-cols-6 gap-2 text-xs">
                <select value={newItem.category} onChange={(e) => setNewItem({ ...newItem, category: e.target.value })} className="rounded-lg border border-slate-300 px-2 py-1.5">
                  <option>Droits PAD</option>
                  <option>Pilotage</option>
                  <option>Remorquage</option>
                  <option>Lamanage</option>
                  <option>Crew Change</option>
                  <option>Frais Divers</option>
                </select>
                <input required placeholder="Description débours" value={newItem.description} onChange={(e) => setNewItem({ ...newItem, description: e.target.value })} className="md:col-span-2 rounded-lg border border-slate-300 px-2.5 py-1.5" />
                <input required type="number" placeholder="Montant réel FCFA" value={newItem.actual_amount_fcfa} onChange={(e) => setNewItem({ ...newItem, actual_amount_fcfa: e.target.value, pda_amount_fcfa: e.target.value })} className="rounded-lg border border-slate-300 px-2.5 py-1.5" />
                <input placeholder="N° Reçu PAD/Fourn." value={newItem.receipt_ref} onChange={(e) => setNewItem({ ...newItem, receipt_ref: e.target.value })} className="rounded-lg border border-slate-300 px-2.5 py-1.5" />
                <button type="submit" className="rounded-lg bg-sky-600 hover:bg-sky-700 text-white font-semibold px-3 py-1.5 flex items-center justify-center gap-1">
                  <Receipt className="w-3.5 h-3.5" /> Ajouter
                </button>
              </form>
            </div>

            {/* SOF Mobile Boarding Clerk */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
              <h4 className="text-sm font-bold text-[#0B1F3A] flex items-center gap-2 mb-3">
                <Clock className="w-4 h-4 text-sky-600" /> Statement of Facts (SOF) — Journal Terrain Boarding Clerk
              </h4>
              <form onSubmit={addSof} className="flex gap-2 mb-4">
                <input
                  value={newSof}
                  onChange={(e) => setNewSof(e.target.value)}
                  placeholder="Ex: Fin avitaillement vivres & signature manifeste sortie..."
                  className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-xs"
                />
                <button type="submit" className="rounded-xl bg-[#0B1F3A] text-white px-4 py-2 text-xs font-semibold flex items-center gap-1">
                  Enregistrer <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </form>
              <div className="space-y-2">
                {active.sof.map((ev) => (
                  <div key={ev.id} className="flex items-start gap-3 text-xs border-l-2 border-sky-500 pl-3 py-1">
                    <span className="font-mono text-[11px] text-slate-500 shrink-0">{ev.event_time}</span>
                    <span className="font-medium text-slate-900 flex-1">{ev.event_label}</span>
                    <span className="text-[11px] text-slate-400">{ev.recorded_by}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
