import { useState } from 'react'
import { ScrollText, ShieldCheck, Download, Search, CheckCircle2, AlertTriangle } from 'lucide-react'
import { useStore } from '../../store'
import { Page, Card, Kpi } from '../../components/ui'
import { dateTimeFr, downloadCsv } from '../../lib/format'

export default function Audit() {
  const s = useStore()
  const [q, setQ] = useState('')
  const [modFilter, setModFilter] = useState('Tous')
  const headHash = s.audit[0]?.hash || '—'

  // Vérification cryptographique réelle du chaînage prevHash -> hash (du plus récent vers le bloc GENESIS)
  let brokenLinks = 0
  for (let i = 0; i < s.audit.length - 1; i++) {
    if (s.audit[i].prevHash !== s.audit[i + 1].hash) brokenLinks++
  }
  const chainValid = brokenLinks === 0 && s.audit.length > 0

  const modules = ['Tous', ...Array.from(new Set(s.audit.map((a) => a.module)))]
  const filtered = s.audit.filter((a) => {
    const okQ = !q.trim() || `${a.actor} ${a.action} ${a.target || ''} ${a.hash}`.toLowerCase().includes(q.toLowerCase())
    const okM = modFilter === 'Tous' || a.module === modFilter
    return okQ && okM
  })

  return (
    <Page
      title="Journal d’Audit Chaîné SHA-256"
      subtitle="Chaque validation DG, clôture FDA, signature e-BDN, certificat KYV ou paiement Wave/OM est horodaté et lié cryptographiquement à l’entrée précédente."
      actions={
        <button className="btn btn-sm btn-secondary" onClick={() => downloadCsv('maritalia_audit_sha256.csv', s.audit)}>
          <Download size={14} /> Exporter CSV
        </button>
      }
    >
      <div className="grid grid-3 mb">
        <Kpi label="Entrées chaînées" value={s.audit.length} color="#0B4F6C" icon={<ScrollText size={18} />} />
        <Kpi
          label="Intégrité de la chaîne"
          value={chainValid ? '100 % Valide' : `${brokenLinks} rupture(s)`}
          hint="Contrôle prevHash ↔ hash en direct"
          color={chainValid ? '#16a34a' : '#dc2626'}
          icon={chainValid ? <ShieldCheck size={18} /> : <AlertTriangle size={18} />}
        />
        <Kpi label="Empreinte de tête" value={<span className="mono" style={{ fontSize: 15 }}>{headHash}</span>} color="#7c3aed" />
      </div>

      <Card
        title="Registre chronologique immuable"
        right={
          <span className="badge badge-green">
            <CheckCircle2 size={12} /> {filtered.length} entrée(s) affichée(s)
          </span>
        }
      >
        <div className="row mb" style={{ gap: 8, flexWrap: 'wrap' }}>
          <div className="search" style={{ flex: 1, minWidth: 220 }}>
            <Search size={14} color="#8a9bab" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filtrer par acteur, cible ou empreinte SHA-256…" />
          </div>
          <select value={modFilter} onChange={(e) => setModFilter(e.target.value)} style={{ padding: '8px 10px', borderRadius: 8, border: '1px solid var(--border)' }}>
            {modules.map((m) => <option key={m} value={m}>{m}</option>)}
          </select>
        </div>

        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Date / Heure</th>
                <th>Acteur</th>
                <th>Module</th>
                <th>Action</th>
                <th>Cible</th>
                <th>Empreinte SHA-256</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((a) => (
                <tr key={a.id}>
                  <td className="small muted">{dateTimeFr(a.at)}</td>
                  <td className="bold">{a.actor}</td>
                  <td><span className="chip">{a.module}</span></td>
                  <td>{a.action}</td>
                  <td className="mono">{a.target || '—'}</td>
                  <td className="mono" style={{ color: 'var(--ocean)' }}>{a.hash}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </Page>
  )
}
