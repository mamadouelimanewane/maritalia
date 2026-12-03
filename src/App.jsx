import React, { useState } from 'react';
import { Globe, Anchor, PackageCheck, Ship, ShieldCheck, BarChart3, CheckCircle2, AlertCircle } from 'lucide-react';
import PortalModule from './components/PortalModule';
import EscaleModule from './components/EscaleModule';
import ShipSupplyModule from './components/ShipSupplyModule';
import TransitModule from './components/TransitModule';
import QhseModule from './components/QhseModule';
import CommandCenterModule from './components/CommandCenterModule';

const TABS = [
  { id: 'portal', label: '01 • MyMaritalia Portal', icon: Globe },
  { id: 'escale', label: '02 • E-Escale (PDA/FDA)', icon: Anchor },
  { id: 'shipsupply', label: '03 • ShipSupply IMPA', icon: PackageCheck },
  { id: 'transit', label: '04 • Transit & LCL ECU', icon: Ship },
  { id: 'qhse', label: '05 • QHSE & Contrôle DG', icon: ShieldCheck },
  { id: 'command', label: '06 • Command Center BI/IA', icon: BarChart3 },
];

export default function App() {
  const [activeTab, setActiveTab] = useState('portal');
  const [toast, setToast] = useState(null);

  const notify = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Top Executive Navigation */}
      <header className="sticky top-0 z-30 bg-[#0B1F3A] text-white shadow-md border-b border-sky-900/60">
        <div className="max-w-7xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-sky-400 to-amber-400 flex items-center justify-center text-[#0B1F3A] font-black text-base shadow">
              M
            </div>
            <div>
              <div className="font-bold text-sm tracking-wide flex items-center gap-2">
                MARITALIA DIGITAL 360
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-sky-500/20 text-sky-300 border border-sky-400/30">
                  Môle 10 • Port de Dakar
                </span>
              </div>
              <div className="text-[11px] text-slate-300">
                Suite Intégrée : Consignation • Shipchandling • Transit ORBUS/ECU • QHSE ISO • BI/IA
              </div>
            </div>
          </div>

          <div className="text-xs text-amber-300 font-medium hidden md:block">
            SN-DKR-1984-B-37 • AGR-1999-099
          </div>
        </div>

        {/* Module Switcher */}
        <div className="bg-[#08172C] border-t border-white/10">
          <div className="max-w-7xl mx-auto px-4 py-1.5 flex overflow-x-auto gap-1.5">
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition ${
                    isActive
                      ? 'bg-sky-600 text-white shadow-sm'
                      : 'text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* Toast Feedback */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50">
          <div className={`flex items-center gap-2 rounded-xl px-4 py-3 text-xs font-semibold shadow-xl border ${
            toast.type === 'error'
              ? 'bg-rose-900 text-white border-rose-700'
              : 'bg-emerald-900 text-white border-emerald-700'
          }`}>
            {toast.type === 'error' ? <AlertCircle className="w-4 h-4 text-rose-300" /> : <CheckCircle2 className="w-4 h-4 text-emerald-300" />}
            {toast.message}
          </div>
        </div>
      )}

      {/* Active Module Viewport */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 py-6">
        {activeTab === 'portal' && <PortalModule onNotify={notify} />}
        {activeTab === 'escale' && <EscaleModule onNotify={notify} />}
        {activeTab === 'shipsupply' && <ShipSupplyModule onNotify={notify} />}
        {activeTab === 'transit' && <TransitModule onNotify={notify} />}
        {activeTab === 'qhse' && <QhseModule onNotify={notify} />}
        {activeTab === 'command' && <CommandCenterModule onNotify={notify} />}
      </main>

      <footer className="border-t border-slate-200 bg-white py-3 text-center text-[11px] text-slate-500">
        Maritalia Digital 360 — Architecture Modulaire Complète (Portail B2B, E-Escale, ShipSupply IMPA, Transit ORBUS/ECU, QHSE Triple ISO & Command Center BI/IA)
      </footer>
    </div>
  );
}
