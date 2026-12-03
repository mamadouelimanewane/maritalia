import React, { useEffect, useState } from 'react';
import { BarChart3, Radar, Bot, Send, AlertTriangle, TrendingUp, Wallet, Anchor, ShieldAlert } from 'lucide-react';
import { api, fcfa } from '../api';

export default function CommandCenterModule({ onNotify }) {
  const [overview, setOverview] = useState(null);
  const [chatInput, setChatInput] = useState('');
  const [messages, setMessages] = useState([
    {
      role: 'bot',
      text: 'Bonjour Monsieur le Directeur Général. Je suis connecté en temps réel aux données de Maritalia Digital 360. Demandez-moi le statut d’un dossier (ex: ECU-DKR-2026-8841), des escales, des validations DG ou des opportunités AIS.',
    },
  ]);

  const load = async () => {
    setOverview(await api('/api/command/overview'));
  };

  useEffect(() => {
    load();
  }, []);

  const outreachVessel = async (v) => {
    await api(`/api/command/ais/${v.id}/outreach`, { method: 'POST' });
    await load();
    onNotify?.(`Offre commerciale proactive envoyée à ${v.vessel_name} (${v.flag}) !`);
  };

  const askAi = async (e) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    const q = chatInput;
    setMessages((prev) => [...prev, { role: 'user', text: q }]);
    setChatInput('');
    const res = await api('/api/command/ai-assistant', { method: 'POST', body: JSON.stringify({ message: q }) });
    setMessages((prev) => [...prev, { role: 'bot', text: res.reply }]);
  };

  if (!overview) {
    return <div className="p-8 text-center text-sm text-slate-500">Chargement du Command Center DG...</div>;
  }

  const { kpis, aisVessels, stockAlerts, revenueByBranch } = overview;
  const maxBranch = Math.max(...revenueByBranch.map((b) => b.amount), 1);

  return (
    <div className="space-y-6">
      <div className="bg-gradient-to-r from-[#0B1F3A] to-[#16355E] rounded-2xl p-5 text-white shadow-md flex flex-wrap justify-between items-center gap-3">
        <div>
          <h2 className="text-lg font-bold flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-amber-400" /> Module 06 — Maritalia Command Center (BI Direction, Radar AIS & IA)
          </h2>
          <p className="text-xs text-sky-200 mt-0.5">
            Tour de contrôle temps réel de la rentabilité par pôle, veille commerciale sur les navires approchant Dakar et assistant IA.
          </p>
        </div>
        <span className="rounded-full bg-amber-400/20 border border-amber-400/40 px-3 py-1 text-xs font-semibold text-amber-200">
          Vue Direction Générale
        </span>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Volume d’Affaires Actif</span>
            <TrendingUp className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-xl font-bold text-[#0B1F3A] mt-1">{fcfa(kpis.total_revenue_fcfa)}</div>
          <div className="text-[11px] text-emerald-700 mt-1">Consignation + ShipSupply + Transit</div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Trésorerie à Recouvrer</span>
            <Wallet className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-xl font-bold text-amber-700 mt-1">{fcfa(kpis.cash_to_collect_fcfa)}</div>
          <div className="text-[11px] text-slate-500 mt-1">Débours FDA + créances LCL en attente</div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Escales Portuaires Actives</span>
            <Anchor className="w-4 h-4 text-sky-600" />
          </div>
          <div className="text-xl font-bold text-slate-900 mt-1">{kpis.active_port_calls} navires</div>
          <div className="text-[11px] text-slate-500 mt-1">Dakar Môle 10 / SSB / Ziguinchor</div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Alertes DG & Stocks</span>
            <ShieldAlert className="w-4 h-4 text-rose-600" />
          </div>
          <div className="text-xl font-bold text-rose-700 mt-1">{kpis.pending_dg_approvals} visas DG</div>
          <div className="text-[11px] text-slate-500 mt-1">{kpis.low_stock_alerts} alerte(s) stock critique Môle 10</div>
        </div>
      </div>

      {/* Middle: Revenue Chart + AI Assistant */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Revenue & Margin breakdown */}
        <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
          <h3 className="text-sm font-bold text-[#0B1F3A]">Performance & Marge par Branche d’Activité</h3>
          <div className="space-y-4">
            {revenueByBranch.map((b) => {
              const pct = Math.round((b.amount / maxBranch) * 100);
              return (
                <div key={b.branch}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="font-semibold text-slate-800">{b.branch}</span>
                    <span className="font-bold text-[#0B1F3A]">{fcfa(b.amount)} <span className="text-emerald-700">({b.marginPct}% marge)</span></span>
                  </div>
                  <div className="h-3 rounded-full bg-slate-100 overflow-hidden">
                    <div className="h-full rounded-full bg-gradient-to-r from-[#0B1F3A] to-sky-500" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>

          {stockAlerts.length > 0 && (
            <div className="mt-4 rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs">
              <div className="font-bold text-amber-900 flex items-center gap-1.5 mb-1">
                <AlertTriangle className="w-4 h-4" /> Alertes Stock Critique (Môle 10)
              </div>
              {stockAlerts.map((s) => (
                <div key={s.id} className="text-amber-800">• [{s.impa_code}] {s.name} : {s.stock_qty} {s.unit} restants</div>
              ))}
            </div>
          )}
        </div>

        {/* AI Assistant */}
        <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-bold text-[#0B1F3A] flex items-center gap-2 mb-3">
              <Bot className="w-4 h-4 text-sky-600" /> Assistant IA Portuaire & Direction (FR / EN)
            </h3>
            <div className="h-56 overflow-y-auto space-y-2.5 bg-slate-50 rounded-xl p-3 border border-slate-100">
              {messages.map((m, idx) => (
                <div key={idx} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-[85%] rounded-xl px-3 py-2 text-xs whitespace-pre-line ${
                    m.role === 'user'
                      ? 'bg-[#0B1F3A] text-white'
                      : 'bg-white border border-slate-200 text-slate-800 shadow-xs'
                  }`}>
                    {m.text}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-3 space-y-2">
            <div className="flex flex-wrap gap-1.5">
              {['État des escales / FDA ?', 'Validations DG en attente ?', 'Opportunités AIS Dakar ?', 'Statut ECU-DKR-2026-8841'].map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => setChatInput(q)}
                  className="text-[11px] px-2.5 py-1 rounded-full bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200"
                >
                  {q}
                </button>
              ))}
            </div>
            <form onSubmit={askAi} className="flex gap-2">
              <input
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Interrogez l'assistant IA sur les opérations Maritalia..."
                className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-xs"
              />
              <button type="submit" className="rounded-xl bg-sky-600 hover:bg-sky-700 text-white px-4 py-2 text-xs font-semibold inline-flex items-center gap-1">
                <Send className="w-3.5 h-3.5" /> Envoyer
              </button>
            </form>
          </div>
        </div>
      </div>

      {/* Radar AIS Commercial Dakar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
        <div className="flex flex-wrap justify-between items-center gap-2 mb-3">
          <h3 className="text-sm font-bold text-[#0B1F3A] flex items-center gap-2">
            <Radar className="w-4 h-4 text-emerald-600" /> Radar Commercial AIS — Navires en Approche de Dakar (Prospection Proactive)
          </h3>
          <span className="text-xs text-slate-500">Détection des navires sans consignataire attribué avant leur entrée en rade</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-slate-600 uppercase">
              <tr>
                <th className="px-3 py-2">Navire / MMSI</th>
                <th className="px-3 py-2">Pavillon & Type</th>
                <th className="px-3 py-2">Distance / Vitesse</th>
                <th className="px-3 py-2">ETA Dakar</th>
                <th className="px-3 py-2">Agent actuel</th>
                <th className="px-3 py-2 text-right">Potentiel estimé</th>
                <th className="px-3 py-2 text-right">Action commerciale</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {aisVessels.map((v) => (
                <tr key={v.id} className="hover:bg-slate-50">
                  <td className="px-3 py-2.5">
                    <div className="font-bold text-[#0B1F3A]">{v.vessel_name}</div>
                    <div className="font-mono text-[10px] text-slate-400">MMSI {v.mmsi} • Score {v.opportunity_score}/100</div>
                  </td>
                  <td className="px-3 py-2.5">{v.flag} • {v.vessel_type}</td>
                  <td className="px-3 py-2.5">{v.distance_nm} NM • {v.speed_kn} nds</td>
                  <td className="px-3 py-2.5 font-medium">{v.eta_dakar}</td>
                  <td className="px-3 py-2.5">
                    {v.assigned_agent ? (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-semibold">{v.assigned_agent}</span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-semibold">Aucun agent détecté</span>
                    )}
                  </td>
                  <td className="px-3 py-2.5 text-right font-bold text-slate-900">{fcfa(v.estimated_potential_fcfa)}</td>
                  <td className="px-3 py-2.5 text-right">
                    {v.outreach_status === 'À prospecter' ? (
                      <button
                        onClick={() => outreachVessel(v)}
                        className="px-3 py-1 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-[11px] font-semibold"
                      >
                        Envoyer Offre Escales/Vivres
                      </button>
                    ) : (
                      <span className="text-[11px] font-semibold text-emerald-700">{v.outreach_status}</span>
                    )}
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
