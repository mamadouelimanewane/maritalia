import React, { useEffect, useState } from 'react';
import {
  Anchor, Globe, Search, Send, ShieldCheck, Ship, Plane, PackageCheck,
  CheckCircle2, MapPin, Phone, Mail, Clock, FileText
} from 'lucide-react';
import { api, fcfa } from '../api';

const COPY = {
  fr: {
    badge: 'Depuis 1984 • 100 % Capitaux Sénégalais • Triple Certification ISO',
    heroTitle: 'Votre Partenaire Logistique Maritime, Portuaire & Aéroportuaire au Sénégal',
    heroSub:
      'Consignation de navires, Shipchandling (ISSA SN 0003), Commissionnaire en Douane Agréé (AGR-1999-099) et Représentant Exclusif ECU Worldwide au Port Autonome de Dakar (Môle 10) & AIBD.',
    trackTitle: 'Suivi Temps Réel (BL / LTA / Escale / ORBUS)',
    trackPlaceholder: 'Ex: ECU-DKR-2026-8841, ESC-DKR-26-041, MSCU4918273...',
    trackBtn: 'Rechercher',
    rfqTitle: 'Demande de Cotation Rapide (Smart RFQ)',
    rfqBtn: 'Envoyer la demande de cotation',
    servicesTitle: 'Nos 4 Pôles d’Excellence Opérationnelle',
    portsTitle: 'Présence Portuaire & Aéroportuaire',
  },
  en: {
    badge: 'Since 1984 • 100% Senegalese-Owned • Triple ISO Certified',
    heroTitle: 'Your Integrated Maritime, Port & Air Logistics Partner in Senegal',
    heroSub:
      'Ship Agency & Husbandry, General Ship Supply (ISSA SN 0003), Licensed Customs Broker (AGR-1999-099) & Exclusive ECU Worldwide Agent at Port of Dakar (Mole 10) & AIBD Airport.',
    trackTitle: 'Live Shipment & Vessel Tracking (BL / AWB / Port Call / ORBUS)',
    trackPlaceholder: 'E.g.: ECU-DKR-2026-8841, ESC-DKR-26-041, MSCU4918273...',
    trackBtn: 'Track Now',
    rfqTitle: 'Instant Quote Request (Smart RFQ)',
    rfqBtn: 'Submit Quote Request',
    servicesTitle: 'Our 4 Core Logistics Pillars',
    portsTitle: 'Ports & Hub Coverage',
  },
};

export default function PortalModule({ onNotify }) {
  const [lang, setLang] = useState('fr');
  const t = COPY[lang];

  const [trackRef, setTrackRef] = useState('ECU-DKR-2026-8841');
  const [trackResult, setTrackResult] = useState(null);
  const [rfqs, setRfqs] = useState([]);
  const [form, setForm] = useState({
    service_type: 'Shipchandling',
    company_name: '',
    contact_name: '',
    email: '',
    phone: '',
    port: 'Dakar (Môle 10)',
    details: '',
    estimated_value_fcfa: '',
  });

  const loadRfqs = async () => {
    try {
      setRfqs(await api('/api/portal/rfqs'));
    } catch (e) {
      onNotify?.(e.message, 'error');
    }
  };

  const handleTrack = async (e) => {
    if (e) e.preventDefault();
    try {
      const data = await api(`/api/portal/track?ref=${encodeURIComponent(trackRef)}`);
      setTrackResult(data);
    } catch (err) {
      onNotify?.(err.message, 'error');
    }
  };

  useEffect(() => {
    loadRfqs();
    handleTrack();
  }, []);

  const submitRfq = async (e) => {
    e.preventDefault();
    try {
      const created = await api('/api/portal/rfqs', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      onNotify?.(`Cotations ${created.ref_code} enregistrée et transmise aux équipes !`);
      setForm({
        service_type: 'Shipchandling', company_name: '', contact_name: '',
        email: '', phone: '', port: 'Dakar (Môle 10)', details: '', estimated_value_fcfa: '',
      });
      loadRfqs();
    } catch (err) {
      onNotify?.(err.message, 'error');
    }
  };

  const updateRfqStatus = async (id, status) => {
    await api(`/api/portal/rfqs/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) });
    loadRfqs();
    onNotify?.(`Statut RFQ mis à jour : ${status}`);
  };

  return (
    <div className="space-y-6">
      {/* Hero Vitrine Corporate (remplace maritaliagroup.com hors ligne) */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#0B1F3A] via-[#13325B] to-[#0E4D7B] p-6 md:p-8 text-white shadow-lg">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3.5 py-1 text-xs font-medium text-amber-300 border border-amber-400/30">
            <ShieldCheck className="w-3.5 h-3.5" /> {t.badge}
          </span>
          <div className="inline-flex rounded-lg bg-white/10 p-1">
            {['fr', 'en'].map((l) => (
              <button
                key={l}
                onClick={() => setLang(l)}
                className={`px-3 py-1 rounded-md text-xs font-semibold uppercase transition ${
                  lang === l ? 'bg-sky-500 text-white' : 'text-slate-200 hover:text-white'
                }`}
              >
                <Globe className="w-3 h-3 inline mr-1" />{l}
              </button>
            ))}
          </div>
        </div>

        <h1 className="text-2xl md:text-3xl font-bold tracking-tight max-w-3xl">{t.heroTitle}</h1>
        <p className="mt-3 text-sm md:text-base text-sky-100/90 max-w-3xl leading-relaxed">{t.heroSub}</p>

        <div className="mt-6 grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
          {[
            { label: 'RCCM', val: 'SN-DKR-1984-B-37' },
            { label: 'Douane', val: 'AGR-1999-099 (ORBUS)' },
            { label: 'Réseau NVOCC', val: 'ECU Worldwide Exclusive' },
            { label: 'Normes ISO', val: '9001 • 14001 • 45001' },
          ].map((b) => (
            <div key={b.label} className="rounded-xl bg-white/10 backdrop-blur-sm px-3.5 py-2.5 border border-white/15">
              <div className="text-sky-300 font-medium">{b.label}</div>
              <div className="font-bold text-white mt-0.5">{b.val}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Tracking + Smart RFQ Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Tracking client */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-3">
              <h2 className="text-base font-bold text-[#0B1F3A] flex items-center gap-2">
                <Search className="w-4 h-4 text-sky-600" /> {t.trackTitle}
              </h2>
              <span className="text-[11px] text-slate-500">Testez : ECU-DKR-2026-8841 ou ESC-DKR-26-041</span>
            </div>

            <form onSubmit={handleTrack} className="flex gap-2">
              <input
                value={trackRef}
                onChange={(e) => setTrackRef(e.target.value)}
                placeholder={t.trackPlaceholder}
                className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
              <button
                type="submit"
                className="rounded-xl bg-[#0B1F3A] hover:bg-[#16355E] text-white px-4 py-2 text-sm font-semibold transition"
              >
                {t.trackBtn}
              </button>
            </form>

            {/* Quick sample chips */}
            <div className="flex flex-wrap gap-1.5 mt-2.5">
              {['ECU-DKR-2026-8841', 'MAR-AIR-2026-3109', 'MAR-SEN-2026-1120', 'ESC-DKR-26-041'].map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => {
                    setTrackRef(chip);
                    api(`/api/portal/track?ref=${encodeURIComponent(chip)}`).then(setTrackResult);
                  }}
                  className="text-[11px] px-2.5 py-1 rounded-full bg-slate-100 hover:bg-sky-50 text-slate-700 hover:text-sky-700 border border-slate-200 transition"
                >
                  {chip}
                </button>
              ))}
            </div>

            {/* Résultats Tracking */}
            <div className="mt-4 space-y-3">
              {trackResult?.dossiers?.map((d) => {
                const stages = ['Manifesté', 'En douane ORBUS', 'BAD Émis', 'En livraison', 'Livré'];
                const currIdx = stages.indexOf(d.current_stage);
                return (
                  <div key={d.id} className="rounded-xl border border-sky-200 bg-sky-50/50 p-4">
                    <div className="flex flex-wrap justify-between gap-2 items-start">
                      <div>
                        <div className="text-xs font-semibold text-sky-700">{d.mode} • {d.orbus_ref}</div>
                        <div className="text-base font-bold text-slate-900">{d.tracking_ref} — {d.client_name}</div>
                        <div className="text-xs text-slate-600">{d.origin} → {d.destination} • {d.container_or_lta}</div>
                      </div>
                      <span className="rounded-full bg-emerald-100 text-emerald-800 px-3 py-1 text-xs font-semibold">
                        {d.bad_status}
                      </span>
                    </div>
                    <div className="mt-4 grid grid-cols-5 gap-1.5">
                      {stages.map((st, idx) => (
                        <div key={st} className="text-center">
                          <div className={`h-2 rounded-full ${idx <= currIdx ? 'bg-sky-600' : 'bg-slate-200'}`} />
                          <div className={`mt-1 text-[10px] font-medium ${idx <= currIdx ? 'text-sky-900' : 'text-slate-400'}`}>
                            {st}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}

              {trackResult?.portCalls?.map((c) => (
                <div key={c.id} className="rounded-xl border border-amber-200 bg-amber-50/50 p-4">
                  <div className="flex justify-between items-start">
                    <div>
                      <div className="text-xs font-semibold text-amber-800">Escale Navire • {c.port} ({c.berth})</div>
                      <div className="text-base font-bold text-slate-900">{c.vessel_name} ({c.call_ref})</div>
                      <div className="text-xs text-slate-600">ETA {c.eta} • ETD {c.etd} • Agent: {c.boarding_clerk}</div>
                    </div>
                    <span className="rounded-full bg-amber-200 text-amber-900 px-3 py-1 text-xs font-semibold">{c.status}</span>
                  </div>
                </div>
              ))}

              {trackResult && !trackResult.dossiers?.length && !trackResult.portCalls?.length && (
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 text-sm text-slate-500">
                  Aucune référence trouvée pour « {trackRef} ».
                </div>
              )}
            </div>
          </div>

          {/* 4 Services & Ports */}
          <div className="mt-6 pt-5 border-t border-slate-100 grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { icon: Anchor, title: 'Consignation', desc: 'Agence & Husbandry' },
              { icon: PackageCheck, title: 'Shipchandling', desc: 'Vivres, IMPA, Bonded' },
              { icon: Ship, title: 'Transit & LCL', desc: 'ORBUS & ECU Worldwide' },
              { icon: Plane, title: 'Fret Aérien', desc: 'Bureau AIBD & Express' },
            ].map((srv) => (
              <div key={srv.title} className="rounded-xl bg-slate-50 p-3 border border-slate-100">
                <srv.icon className="w-4 h-4 text-sky-600 mb-1" />
                <div className="text-xs font-bold text-slate-900">{srv.title}</div>
                <div className="text-[11px] text-slate-500">{srv.desc}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Smart RFQ Form */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <h2 className="text-base font-bold text-[#0B1F3A] flex items-center gap-2 mb-3">
            <Send className="w-4 h-4 text-sky-600" /> {t.rfqTitle}
          </h2>
          <form onSubmit={submitRfq} className="space-y-3">
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Service</label>
                <select
                  value={form.service_type}
                  onChange={(e) => setForm({ ...form, service_type: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
                >
                  <option>Shipchandling</option>
                  <option>Consignation</option>
                  <option>Transit LCL</option>
                  <option>Fret Aérien</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Port / Site</label>
                <select
                  value={form.port}
                  onChange={(e) => setForm({ ...form, port: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
                >
                  <option>Dakar (Môle 10)</option>
                  <option>Dakar (PAD)</option>
                  <option>AIBD (Aéroport)</option>
                  <option>Sendou</option>
                  <option>Ziguinchor</option>
                  <option>Saint-Louis</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <input
                required
                placeholder="Société / Armateur *"
                value={form.company_name}
                onChange={(e) => setForm({ ...form, company_name: e.target.value })}
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
              <input
                required
                placeholder="Nom du contact *"
                value={form.contact_name}
                onChange={(e) => setForm({ ...form, contact_name: e.target.value })}
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <input
                required
                type="email"
                placeholder="Email professionnel *"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
              <input
                placeholder="Téléphone / WhatsApp"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
            </div>

            <textarea
              required
              rows={3}
              placeholder="Décrivez votre besoin (ex: liste IMPA, tonnage escale, cubage LCL ECU Worldwide)..."
              value={form.details}
              onChange={(e) => setForm({ ...form, details: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />

            <button
              type="submit"
              className="w-full rounded-xl bg-sky-600 hover:bg-sky-700 text-white py-2.5 text-sm font-semibold transition shadow-sm"
            >
              {t.rfqBtn}
            </button>
          </form>

          {/* Contact footer */}
          <div className="mt-4 pt-3 border-t border-slate-100 grid grid-cols-2 gap-2 text-[11px] text-slate-500">
            <div className="flex items-center gap-1.5"><MapPin className="w-3.5 h-3.5 text-sky-600" /> 2 Av. Hassan II / Môle 10</div>
            <div className="flex items-center gap-1.5"><Phone className="w-3.5 h-3.5 text-sky-600" /> +221 33 849 48 48</div>
            <div className="flex items-center gap-1.5"><Mail className="w-3.5 h-3.5 text-sky-600" /> maritalia@maritaliagroup.com</div>
            <div className="flex items-center gap-1.5"><Clock className="w-3.5 h-3.5 text-amber-600" /> Urgence 24/7 : +221 77 637 04 82</div>
          </div>
        </div>
      </div>

      {/* Back-office RFQ reçues */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
        <h3 className="text-sm font-bold text-[#0B1F3A] flex items-center gap-2 mb-3">
          <FileText className="w-4 h-4 text-sky-600" /> Demandes de Cotation Reçues (Flux Portail)
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-600 uppercase">
              <tr>
                <th className="px-3 py-2">Réf.</th>
                <th className="px-3 py-2">Service</th>
                <th className="px-3 py-2">Client / Contact</th>
                <th className="px-3 py-2">Port</th>
                <th className="px-3 py-2">Besoin</th>
                <th className="px-3 py-2">Statut</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rfqs.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50">
                  <td className="px-3 py-2.5 font-bold text-[#0B1F3A]">{r.ref_code}</td>
                  <td className="px-3 py-2.5"><span className="px-2 py-0.5 rounded-full bg-sky-50 text-sky-700 font-medium">{r.service_type}</span></td>
                  <td className="px-3 py-2.5">
                    <div className="font-semibold text-slate-900">{r.company_name}</div>
                    <div className="text-slate-500">{r.contact_name} • {r.email}</div>
                  </td>
                  <td className="px-3 py-2.5">{r.port}</td>
                  <td className="px-3 py-2.5 max-w-xs truncate" title={r.details}>{r.details}</td>
                  <td className="px-3 py-2.5">
                    <select
                      value={r.status}
                      onChange={(e) => updateRfqStatus(r.id, e.target.value)}
                      className="rounded-md border border-slate-300 px-2 py-1 text-xs bg-white"
                    >
                      <option>Nouveau</option>
                      <option>En cours</option>
                      <option>Devis envoyé</option>
                      <option>Converti</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
