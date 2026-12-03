import React, { useEffect, useState } from 'react';
import { ShieldCheck, Lock, Check, X, Plus, History } from 'lucide-react';
import { api, fcfa } from '../api';

export default function QhseModule({ onNotify }) {
  const [data, setData] = useState({ records: [], approvals: [], auditLogs: [] });
  const [newApp, setNewApp] = useState({ department: 'Consignation', title: '', requester: 'Moustapha Mbodj', amount_fcfa: '', justification: '' });
  const [newQhse, setNewQhse] = useState({ iso_standard: 'ISO 45001:2018', record_type: 'Audit Terrain', site: 'Môle 10', title: '', severity: 'Conforme', reported_by: 'Fatou Gueye' });

  const load = async () => {
    setData(await api('/api/qhse'));
  };

  useEffect(() => {
    load();
  }, []);

  const submitApproval = async (e) => {
    e.preventDefault();
    const res = await api('/api/qhse/approvals', { method: 'POST', body: JSON.stringify(newApp) });
    setNewApp({ department: 'Consignation', title: '', requester: 'Moustapha Mbodj', amount_fcfa: '', justification: '' });
    await load();
    onNotify?.(`Demande ${res.req_ref} soumise au circuit DG.`);
  };

  const decideApproval = async (id, decision) => {
    const note = decision === 'Approuvé DG' ? 'Validé électroniquement par DG' : 'Rejeté — justificatif complémentaire requis';
    await api(`/api/qhse/approvals/${id}/decide`, { method: 'PATCH', body: JSON.stringify({ decision, note }) });
    await load();
    onNotify?.(`Décision enregistrée : ${decision} (inscrite au journal d’audit)`);
  };

  const submitQhse = async (e) => {
    e.preventDefault();
    const res = await api('/api/qhse/records', { method: 'POST', body: JSON.stringify(newQhse) });
    setNewQhse({ iso_standard: 'ISO 45001:2018', record_type: 'Audit Terrain', site: 'Môle 10', title: '', severity: 'Conforme', reported_by: 'Fatou Gueye' });
    await load();
    onNotify?.(`Fiche ${res.record_ref} enregistrée.`);
  };

  const closeQhse = async (id) => {
    await api(`/api/qhse/records/${id}/close`, { method: 'PATCH' });
    await load();
    onNotify?.('Action corrective QHSE clôturée.');
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-wrap justify-between items-center gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#0B1F3A] flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-emerald-600" /> Module 05 — Portail QHSE « Triple ISO » & Contrôle Interne DG
          </h2>
          <p className="text-xs text-slate-500">
            Conformité ISO 9001 / 14001 / 45001 pour les marchés Offshore/Mines, validations financières tracées et piste d’audit immuable.
          </p>
        </div>
        <span className="rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-semibold text-emerald-800">
          Offshore & Oil/Gas Ready
        </span>
      </div>

      {/* Top: Circuit Validation Financière DG + Registre Triple ISO */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Workflow Validation Financière DG */}
        <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
          <h3 className="text-sm font-bold text-[#0B1F3A] flex items-center gap-2">
            <Lock className="w-4 h-4 text-amber-600" /> Circuit d’Approbation Financière Direction Générale
          </h3>

          <div className="space-y-2.5">
            {data.approvals.map((a) => (
              <div key={a.id} className="rounded-xl border border-slate-200 p-3.5 bg-slate-50/50">
                <div className="flex justify-between items-start gap-2">
                  <div>
                    <div className="text-[11px] font-bold text-sky-700">{a.req_ref} • {a.department} • Demandeur : {a.requester}</div>
                    <div className="text-sm font-bold text-slate-900">{a.title}</div>
                    <div className="text-xs text-slate-600 mt-0.5">{a.justification}</div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-sm font-bold text-[#0B1F3A]">{fcfa(a.amount_fcfa)}</div>
                    <span className={`inline-block mt-1 px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                      a.status === 'Approuvé DG'
                        ? 'bg-emerald-100 text-emerald-800'
                        : a.status === 'Rejeté'
                        ? 'bg-rose-100 text-rose-800'
                        : 'bg-amber-100 text-amber-800'
                    }`}>
                      {a.status}
                    </span>
                  </div>
                </div>
                {a.status === 'En attente DG' ? (
                  <div className="mt-3 pt-2.5 border-t border-slate-200 flex justify-end gap-2">
                    <button
                      onClick={() => decideApproval(a.id, 'Rejeté')}
                      className="px-3 py-1 rounded-lg border border-rose-300 text-rose-700 hover:bg-rose-50 text-xs font-semibold inline-flex items-center gap-1"
                    >
                      <X className="w-3.5 h-3.5" /> Rejeter
                    </button>
                    <button
                      onClick={() => decideApproval(a.id, 'Approuvé DG')}
                      className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1"
                    >
                      <Check className="w-3.5 h-3.5" /> Approuver (Signature DG)
                    </button>
                  </div>
                ) : (
                  <div className="mt-2 text-[11px] text-slate-500">
                    Décidé par {a.decided_by} le {a.decided_at} — {a.decision_note}
                  </div>
                )}
              </div>
            ))}
          </div>

          <form onSubmit={submitApproval} className="pt-3 border-t border-slate-200 space-y-2 text-xs">
            <div className="font-bold text-slate-700">Soumettre un engagement au visa DG :</div>
            <div className="grid grid-cols-2 gap-2">
              <select value={newApp.department} onChange={(e) => setNewApp({ ...newApp, department: e.target.value })} className="rounded-lg border border-slate-300 px-2.5 py-1.5">
                <option>Consignation</option>
                <option>Shipchandling (Môle 10)</option>
                <option>Transit / ORBUS</option>
                <option>Direction Technique</option>
              </select>
              <input required type="number" placeholder="Montant FCFA *" value={newApp.amount_fcfa} onChange={(e) => setNewApp({ ...newApp, amount_fcfa: e.target.value })} className="rounded-lg border border-slate-300 px-2.5 py-1.5" />
            </div>
            <input required placeholder="Objet de la dépense / engagement *" value={newApp.title} onChange={(e) => setNewApp({ ...newApp, title: e.target.value })} className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5" />
            <input placeholder="Justification métier" value={newApp.justification} onChange={(e) => setNewApp({ ...newApp, justification: e.target.value })} className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5" />
            <button type="submit" className="w-full rounded-xl bg-[#0B1F3A] text-white py-2 font-semibold inline-flex items-center justify-center gap-1">
              <Plus className="w-4 h-4" /> Soumettre au Workflow DG
            </button>
          </form>
        </div>

        {/* Registre Triple ISO */}
        <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
          <h3 className="text-sm font-bold text-[#0B1F3A] flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-600" /> Registre QHSE (ISO 9001 • ISO 14001 • ISO 45001)
          </h3>

          <div className="space-y-2.5">
            {data.records.map((r) => (
              <div key={r.id} className="rounded-xl border border-slate-200 p-3 flex justify-between items-start gap-2">
                <div>
                  <div className="text-[11px] font-bold text-emerald-700">{r.record_ref} • {r.iso_standard} • {r.site}</div>
                  <div className="text-xs font-bold text-slate-900 mt-0.5">{r.title}</div>
                  <div className="text-[11px] text-slate-500">{r.record_type} • Déclaré par {r.reported_by}</div>
                </div>
                <div className="text-right shrink-0 space-y-1">
                  <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                    r.status === 'Clôturé' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                  }`}>
                    {r.status} ({r.severity})
                  </span>
                  {r.status !== 'Clôturé' && (
                    <div>
                      <button onClick={() => closeQhse(r.id)} className="text-[11px] text-sky-700 font-semibold hover:underline">
                        Clôturer action
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>

          <form onSubmit={submitQhse} className="pt-3 border-t border-slate-200 space-y-2 text-xs">
            <div className="font-bold text-slate-700">Nouvelle fiche Audit / HSE :</div>
            <div className="grid grid-cols-3 gap-2">
              <select value={newQhse.iso_standard} onChange={(e) => setNewQhse({ ...newQhse, iso_standard: e.target.value })} className="rounded-lg border border-slate-300 px-2 py-1.5">
                <option>ISO 9001:2015</option>
                <option>ISO 14001:2015</option>
                <option>ISO 45001:2018</option>
              </select>
              <select value={newQhse.record_type} onChange={(e) => setNewQhse({ ...newQhse, record_type: e.target.value })} className="rounded-lg border border-slate-300 px-2 py-1.5">
                <option>Audit Terrain</option>
                <option>Non-conformité</option>
                <option>Habilitation</option>
                <option>Incident</option>
              </select>
              <select value={newQhse.severity} onChange={(e) => setNewQhse({ ...newQhse, severity: e.target.value })} className="rounded-lg border border-slate-300 px-2 py-1.5">
                <option>Conforme</option>
                <option>Mineure</option>
                <option>Majeure</option>
              </select>
            </div>
            <input required placeholder="Description du contrôle ou écart (ex: Inspection élingues grue Môle 10)" value={newQhse.title} onChange={(e) => setNewQhse({ ...newQhse, title: e.target.value })} className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5" />
            <button type="submit" className="w-full rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white py-2 font-semibold">
              Enregistrer au Registre ISO
            </button>
          </form>
        </div>
      </div>

      {/* Piste d'audit infalsifiable */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
        <h3 className="text-sm font-bold text-[#0B1F3A] flex items-center gap-2 mb-3">
          <History className="w-4 h-4 text-sky-600" /> Piste d’Audit Infalsifiable (Audit Trail Temps Réel)
        </h3>
        <div className="max-h-60 overflow-y-auto divide-y divide-slate-100 text-xs">
          {data.auditLogs.map((log) => (
            <div key={log.id} className="py-2 flex flex-wrap justify-between gap-2">
              <div>
                <span className="font-mono text-[11px] text-slate-400 mr-2">#{log.id}</span>
                <span className="font-bold text-[#0B1F3A]">{log.actor}</span>
                <span className="mx-1.5 px-2 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-semibold">{log.module}</span>
                <span className="font-semibold text-sky-800">{log.action}</span> — <span className="text-slate-600">{log.details}</span>
              </div>
              <span className="font-mono text-[11px] text-slate-400">{log.created_at}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
