import React, { useEffect, useState } from 'react'
import { Radio, Printer, AlertTriangle, Anchor, ShieldAlert, ThermometerSnowflake, Send } from 'lucide-react'
import { useStore } from '../../store'
import { Page, Card, Kpi, Badge } from '../../components/ui'
import { today } from '../../lib/format'

export default function WarRoom() {
  const s = useStore()
  const [clock, setClock] = useState(new Date().toUTCString().slice(17, 25))
  const [coldTemp, setColdTemp] = useState(1.8)
  const [tunnelTemp, setTunnelTemp] = useState(-20.4)
  const [logText, setLogText] = useState('')
  const [watchLog, setWatchLog] = useState<{ at: string; text: string; by: string }[]>([
    { at: '06:45 UTC', text: 'Relève quart Môle 10 : préparation avitaillement MV Atlantic Tuna (quai 2).', by: 'Chef Quart Môle 10' },
    { at: '07:20 UTC', text: 'Véhicule frigorifique contrôlé (+1.9°C) avant chargement Bonded.', by: 'Abdoulaye Mbodj' }
  ])

  useEffect(() => {
    const id = setInterval(() => setClock(new Date().toUTCString().slice(17, 25)), 1000)
    return () => clearInterval(id)
  }, [])

  const activeCalls = s.portCalls.filter((c) => c.status !== 'clos')
  const lowStocks = s.impaCatalog.filter((i) => i.stockQty <= i.minStock)
  const demurrageAlerts = s.transitDossiers.filter((d) => d.demurrageDaysLeft <= 2)
  const qhseOpen = s.qhseRecords.filter((q) => q.status !== 'clos')

  const simulateThermalDrift = () => {
    const nextT = 5.4
    setColdTemp(nextT)
    const id = `QHSE-2026-0${14 + s.qhseRecords.length}`
    s.add(
      'qhseRecords',
      {
        id,
        isoStandard: 'ISO 9001:2015',
        recordType: 'Non-conformité',
        site: 'Chambre Froide A (Môle 10)',
        title: `Dérive sonde chaîne du froid détectée en War Room (+${nextT}°C > seuil +4.0°C)`,
        severity: 'mineure',
        status: 'ouvert',
        reportedBy: s.session?.name || 'War Room 24/7',
        date: today()
      },
      `Alerte thermique War Room → ${id}`
    )
    s.notify('qhse', `Alerte Froid Môle 10 (+${nextT}°C) ouverte dans le registre QHSE (${id})`, '/qhse')
    setWatchLog((prev) => [{ at: `${clock} UTC`, text: `ALERTE THERMIQUE Chambre Froide A (+${nextT}°C) → fiche ${id} créée.`, by: 'Capteur IoT Môle 10' }, ...prev])
    s.setToast(`Alerte froid (+${nextT}°C) transmise automatiquement au module QHSE !`)
  }

  const restoreThermal = () => {
    setColdTemp(1.8)
    setTunnelTemp(-20.6)
    s.setToast('Consignes froid rétablies (+1.8°C / -20.6°C)')
  }

  const addWatch = (e: React.FormEvent) => {
    e.preventDefault()
    if (!logText.trim()) return
    setWatchLog((prev) => [{ at: `${clock} UTC`, text: logText.trim(), by: s.session?.name || 'Officier de quart' }, ...prev])
    s.log('War Room', `Main courante quart : ${logText.trim()}`)
    setLogText('')
    s.setToast('Consigne ajoutée au journal de quart 24/7')
  }

  return (
    <div className="theme-dark">
      <Page
        title={<><Radio size={22} /> War Room — Opérations Môle 10 &amp; Rade Dakar ({clock} UTC)</>}
        subtitle="Poste de commandement temps réel 24/7 : navires à quai, télémétrie sondes froid, surestaries critiques, main courante et SITREP imprimable."
        actions={<button className="btn btn-sm btn-secondary no-print" onClick={() => window.print()}><Printer size={14} /> Imprimer SITREP</button>}
      >
        <div className="grid grid-4 mb">
          <Kpi label="Escales actives" value={activeCalls.length} color="#20BF9F" icon={<Anchor size={18} />} />
          <Kpi label="Alertes stock IMPA" value={lowStocks.length} color="#f4b942" icon={<AlertTriangle size={18} />} />
          <Kpi label="Surestaries J-1/J-2" value={demurrageAlerts.length} color="#e5533d" />
          <Kpi label="Actions QHSE ouvertes" value={qhseOpen.length} color="#38bdf8" icon={<ShieldAlert size={18} />} />
        </div>

        <Card
          title={<><ThermometerSnowflake size={16} /> Télémétrie Chaîne du Froid &amp; Bonded Stores (Môle 10)</>}
          className="mb"
          right={
            <div className="row" style={{ gap: 8 }}>
              <button className="btn btn-xs btn-danger" onClick={simulateThermalDrift}>Simuler dérive +5.4°C</button>
              <button className="btn btn-xs btn-lagoon" onClick={restoreThermal}>Stabiliser sondes</button>
            </div>
          }
        >
          <div className="grid grid-3">
            <div style={{ padding: 12, borderRadius: 10, border: '1px solid var(--border)', background: 'var(--surface-2)' }}>
              <div className="small muted">Chambre Froide A (Vivres frais)</div>
              <div style={{ fontSize: 22, fontWeight: 800, color: coldTemp > 4 ? '#ef4444' : '#20BF9F' }}>+{coldTemp.toFixed(1)} °C</div>
              <div className="small muted">Seuil ISO 9001 : +0°C à +4.0°C</div>
            </div>
            <div style={{ padding: 12, borderRadius: 10, border: '1px solid var(--border)', background: 'var(--surface-2)' }}>
              <div className="small muted">Tunnel Congélation IQF</div>
              <div style={{ fontSize: 22, fontWeight: 800, color: '#38bdf8' }}>{tunnelTemp.toFixed(1)} °C</div>
              <div className="small muted">Consigne : ≤ -18.0°C</div>
            </div>
            <div style={{ padding: 12, borderRadius: 10, border: '1px solid var(--border)', background: 'var(--surface-2)' }}>
              <div className="small muted">Magasin Sous Douane (Bonded)</div>
              <div style={{ fontSize: 22, fontWeight: 800, color: '#20BF9F' }}>44 % HR · Scellé OK</div>
              <div className="small muted">Contrôle douane Môle 10</div>
            </div>
          </div>
        </Card>

        <div className="grid grid-2 mb">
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

          <Card title="Alertes Critiques (Stocks, Surestaries & QHSE)">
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

        <Card title="Main Courante & Consignes de Quart 24/7">
          <form onSubmit={addWatch} className="row mb" style={{ gap: 8 }}>
            <input className="search" style={{ flex: 1 }} value={logText} onChange={(e) => setLogText(e.target.value)} placeholder="Consigner un mouvement rade, vedette, relève équipage ou incident quai…" />
            <button type="submit" className="btn btn-sm btn-lagoon"><Send size={13} /> Consigner</button>
          </form>
          <div style={{ display: 'grid', gap: 8 }}>
            {watchLog.map((w, idx) => (
              <div key={idx} className="row between small" style={{ padding: '8px 12px', borderRadius: 8, background: 'var(--surface-2)', border: '1px solid var(--border)' }}>
                <span><b>{w.at}</b> — {w.text}</span>
                <span className="muted">{w.by}</span>
              </div>
            ))}
          </div>
        </Card>
      </Page>
    </div>
  )
}
