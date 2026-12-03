import React, { useEffect, useState } from 'react';
import { Ship, Plus, MessageSquare, CreditCard, AlertCircle, ArrowRightCircle, CheckCircle2 } from 'lucide-react';
import { api, fcfa } from '../api';

export default function TransitModule({ onNotify }) {
  const [dossiers, setDossiers] = useState([]);
  const [waPreview, setWaPreview] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [form, setForm] = useState({
    mode: 'Maritime LCL (ECU)',
    container_or_lta: 'MSCU4918273',
    client_name: '',
    client_phone: '+221 77 ',
    origin: 'Anvers (BE)',
    destination: 'Dakar (PAD)',
    amount_due_fcfa: 450000,
  });

  const load = async () => {
    setDossiers(await api('/api/transit'));
  };

  useEffect(() => {
    load();
  }, []);

  const createDossier = async (e) => {
    e.preventDefault();
    const res = await api('/api/transit', { method: 'POST', body: JSON.stringify(form) });
    setShowNew(false);
    setForm({
      mode: 'Maritime LCL (ECU)', container_or_lta: 'MSCU4918273',
      client_name: '', client_phone: '+221 77 ', origin: 'Anvers (BE)', destination: 'Dakar (PAD)', amount_due_fcfa: 450000,
    });
    await load();
    onNotify?.(`Dossier ${res.tracking_ref} créé (${res.orbus_ref})`);
  };

  const advanceStage = async (id) => {
    const res = await api(`/api/transit/${id}/advance`, { method: 'PATCH' });
    await load();
    onNotify?.(`${res.tracking_ref} -> ${res.current_stage}`);
  };

  const sendWhatsApp = async (id) => {
    const res = await api(`/api/transit/${id}/notify-whatsapp`, { method: 'POST' });
    setWaPreview(res.preview);
    await load();
    onNotify?.('Avis d’arrivée WhatsApp envoyé au client !');
  };

  const payDossier = async (id, method) => {
    const res = await api(`/api/transit/${id}/pay`, { method: 'POST', body: JSON.stringify({ method }) });
    await load();
    onNotify?.(`Paiement ${method} validé -> BAD Électronique émis pour ${res.tracking_ref} !`);
  };

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-wrap justify-between items-center gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#0B1F3A] flex items-center gap-2">
            <Ship className="w-5 h-5 text-sky-600" /> Module 04 — Cockpit Transit, ORBUS & Dégroupage LCL (ECU Worldwide)
          </h2>
          <p className="text-xs text-slate-500">
            Suivi douanier ORBUS / BAD électronique, avis d’arrivée WhatsApp Business, alertes surestaries et encaissement Wave / Orange Money.
          </p>
        </div>
        <button
          onClick={() => setShowNew(!showNew)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#0B1F3A] hover:bg-[#16355E] text-white px-4 py-2 text-xs font-semibold"
        >
          <Plus className="w-4 h-4" /> Nouveau Dossier / Lot LCL
        </button>
      </div>

      {showNew && (
        <form onSubmit={createDossier} className="bg-sky-50 border border-sky-200 rounded-2xl p-5 grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
          <select value={form.mode} onChange={(e) => setForm({ ...form, mode: e.target.value })} className="rounded-lg border border-slate-300 bg-white px-3 py-2">
            <option>Maritime LCL (ECU)</option>
            <option>Maritime FCL</option>
            <option>Fret Aérien (AIBD)</option>
            <option>Corridor Mali</option>
          </select>
          <input required placeholder="Conteneur ou LTA *" value={form.container_or_lta} onChange={(e) => setForm({ ...form, container_or_lta: e.target.value })} className="rounded-lg border border-slate-300 bg-white px-3 py-2" />
          <input required placeholder="Client destinataire *" value={form.client_name} onChange={(e) => setForm({ ...form, client_name: e.target.value })} className="rounded-lg border border-slate-300 bg-white px-3 py-2" />
          <input placeholder="Téléphone WhatsApp" value={form.client_phone} onChange={(e) => setForm({ ...form, client_phone: e.target.value })} className="rounded-lg border border-slate-300 bg-white px-3 py-2" />
          <input placeholder="Origine" value={form.origin} onChange={(e) => setForm({ ...form, origin: e.target.value })} className="rounded-lg border border-slate-300 bg-white px-3 py-2" />
          <input placeholder="Destination" value={form.destination} onChange={(e) => setForm({ ...form, destination: e.target.value })} className="rounded-lg border border-slate-300 bg-white px-3 py-2" />
          <input type="number" placeholder="Frais à recouvrer FCFA" value={form.amount_due_fcfa} onChange={(e) => setForm({ ...form, amount_due_fcfa: e.target.value })} className="rounded-lg border border-slate-300 bg-white px-3 py-2" />
          <button type="submit" className="rounded-lg bg-sky-600 hover:bg-sky-700 text-white font-semibold px-3 py-2">
            Créer & Ouvrir ORBUS
          </button>
        </form>
      )}

      {waPreview && (
        <div className="rounded-2xl border border-emerald-300 bg-emerald-50 p-4 text-xs text-emerald-950 flex justify-between items-start gap-3">
          <div>
            <div className="font-bold flex items-center gap-1.5 mb-1">
              <MessageSquare className="w-4 h-4 text-emerald-600" /> Aperçu message WhatsApp Business envoyé au client :
            </div>
            <p className="font-mono bg-white/80 rounded-lg p-2.5 border border-emerald-200">{waPreview}</p>
          </div>
          <button onClick={() => setWaPreview('')} className="text-emerald-700 font-bold">✕</button>
        </div>
      )}

      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="bg-slate-50 text-slate-600 uppercase">
            <tr>
              <th className="px-3 py-2">Réf. / Mode</th>
              <th className="px-3 py-2">Client / Conteneur</th>
              <th className="px-3 py-2">ORBUS & Étape</th>
              <th className="px-3 py-2 text-center">Surestaries</th>
              <th className="px-3 py-2 text-right">Montant</th>
              <th className="px-3 py-2">Paiement & BAD</th>
              <th className="px-3 py-2 text-right">Actions rapides</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {dossiers.map((d) => (
              <tr key={d.id} className="hover:bg-slate-50">
                <td className="px-3 py-3">
                  <div className="font-bold text-[#0B1F3A]">{d.tracking_ref}</div>
                  <div className="text-[11px] text-sky-700 font-medium">{d.mode}</div>
                </td>
                <td className="px-3 py-3">
                  <div className="font-semibold text-slate-900">{d.client_name}</div>
                  <div className="text-[11px] text-slate-500">{d.container_or_lta} • {d.origin} → {d.destination}</div>
                </td>
                <td className="px-3 py-3">
                  <div className="font-mono text-[11px] text-slate-500">{d.orbus_ref}</div>
                  <span className="inline-block mt-0.5 px-2 py-0.5 rounded-full bg-sky-100 text-sky-800 font-semibold text-[10px]">
                    {d.current_stage}
                  </span>
                </td>
                <td className="px-3 py-3 text-center">
                  <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-bold text-[10px] ${
                    d.demurrage_days_left <= 2 ? 'bg-rose-100 text-rose-800' : 'bg-slate-100 text-slate-700'
                  }`}>
                    {d.demurrage_days_left <= 2 && <AlertCircle className="w-3 h-3" />}
                    J-{d.demurrage_days_left}
                  </span>
                </td>
                <td className="px-3 py-3 text-right font-bold text-slate-900">{fcfa(d.amount_due_fcfa)}</td>
                <td className="px-3 py-3">
                  <div className={`text-[11px] font-semibold ${
                    d.payment_status.startsWith('Payé') ? 'text-emerald-700' : 'text-amber-700'
                  }`}>
                    {d.payment_status}
                  </div>
                  <div className="text-[10px] text-slate-500">{d.bad_status}</div>
                </td>
                <td className="px-3 py-3 text-right">
                  <div className="inline-flex flex-wrap justify-end gap-1.5">
                    <button
                      onClick={() => advanceStage(d.id)}
                      title="Avancer étape douanière"
                      className="px-2 py-1 rounded-lg border border-slate-300 hover:bg-slate-100 text-[11px] font-medium inline-flex items-center gap-1"
                    >
                      <ArrowRightCircle className="w-3 h-3 text-sky-600" /> Étape+
                    </button>
                    <button
                      onClick={() => sendWhatsApp(d.id)}
                      className={`px-2 py-1 rounded-lg text-[11px] font-medium inline-flex items-center gap-1 ${
                        d.whatsapp_notified ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-emerald-600 text-white hover:bg-emerald-700'
                      }`}
                    >
                      <MessageSquare className="w-3 h-3" /> {d.whatsapp_notified ? 'Relancer WA' : 'Avis WA'}
                    </button>
                    {d.payment_status === 'En attente' && (
                      <>
                        <button
                          onClick={() => payDossier(d.id, 'Wave')}
                          className="px-2 py-1 rounded-lg bg-sky-500 hover:bg-sky-600 text-white text-[11px] font-semibold inline-flex items-center gap-1"
                        >
                          <CreditCard className="w-3 h-3" /> Wave
                        </button>
                        <button
                          onClick={() => payDossier(d.id, 'Orange Money')}
                          className="px-2 py-1 rounded-lg bg-orange-500 hover:bg-orange-600 text-white text-[11px] font-semibold"
                        >
                          OM
                        </button>
                      </>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
