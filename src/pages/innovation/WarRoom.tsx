import { Radio, Printer, AlertTriangle, Anchor, ShieldAlert } from 'lucide-react'
import { useStore } from '../../store'
import { Page, Card, Kpi, Badge } from '../../components/ui'

export default function WarRoom() {
  const s = useStore()
  const activeCalls = s.portCalls.filter((c) => c.status !== 'clos')
  const lowStocks = s.impaCatalog.filter((i) => i.stockQty <= i.minStock)
  const demurrageAlerts = s.transitDossiers.filter((d) => d.demurrageDaysLeft <= 2)
  const qhseOpen = s.qhseRecords.filter((q) => q.status !== 'clos')

  return (
    <div className="theme-dark">
      <Page
        title={<><Radio size={22} /> War Room — Opérations Môle 10 &amp; Rade Dakar</>}
        subtitle="Poste de commandement temps réel 24/7 : navires à quai, alertes froid/stock IMPA, surestaries critiques et SITREP imprimable."
        actions={<button className="btn btn-sm btn-secondary no-print" onClick={() => window.print()}><Printer size={14} /> Imprimer SITREP</button>}
      >
        <div className="grid grid-4 mb">
          <Kpi label="Escales actives" value={activeCalls.length} color="#20BF9F" icon={<Anchor size={18} />} />
          <Kpi label="Alertes stock IMPA" value={lowStocks.length} color="#f4b942" icon={<AlertTriangle size={18} />} />
          <Kpi label="Surestaries J-1/J-2" value={demurrageAlerts.length} color="#e5533d" />
          <Kpi label="Actions QHSE ouvertes" value={qhseOpen.length} color="#38bdf8" icon={<ShieldAlert size={18} />} />
        </div>

        <div className="grid grid-2">
          <Card title="Navires sous consignation active">
            <div style={{ display: 'grid', gap: 10 }}>
              {activeCalls.map((c) => (
                <div key={c.id} style={{ padding: 12, borderRadius: 10, border: '1px solid var(--border)', background: 'var(--surface-2)' }}>
                  <div className="row between">
                    <b>{c.vesselName} ({c.id})</b>
                    <Badge s={c.status} />
                  </div>
                  <div className="small muted">{c.port} · {c.berth} · Clerk : {c.clerk}</div>
                  <div className="small mt" style={{ marginTop: 6 }}>Dernier SOF : {c.sof[0]?.label || 'En attente'}</div>
                </div>
              ))}
            </div>
          </Card>

          <Card title="Alertes Critiques (Stocks, Surestaries & Froid)">
            <div style={{ display: 'grid', gap: 10 }}>
              {lowStocks.map((i) => (
                <div key={i.id} className="notice notice-warn">
                  <AlertTriangle size={16} />
                  <div><b>Stock critique [{i.impaCode}]</b> {i.name} — {i.stockQty} {i.unit} (seuil {i.minStock})</div>
                </div>
              ))}
              {demurrageAlerts.map((d) => (
                <div key={d.id} className="notice notice-danger">
                  <AlertTriangle size={16} />
                  <div><b>Surestaries J-{d.demurrageDaysLeft}</b> : {d.clientName} ({d.id} · {d.orbusRef})</div>
                </div>
              ))}
              {qhseOpen.map((q) => (
                <div key={q.id} className="notice notice-info">
                  <ShieldAlert size={16} />
                  <div><b>{q.isoStandard}</b> : {q.title} ({q.site})</div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </Page>
    </div>
  )
}
