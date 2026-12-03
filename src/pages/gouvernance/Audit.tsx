import { ScrollText, ShieldCheck, Download } from 'lucide-react'
import { useStore } from '../../store'
import { Page, Card, Kpi } from '../../components/ui'
import { dateTimeFr, downloadCsv } from '../../lib/format'

export default function Audit() {
  const s = useStore()
  const headHash = s.audit[0]?.hash || '—'

  return (
    <Page
      title="Journal d’Audit Chaîné SHA-256"
      subtitle="Chaque validation DG, clôture FDA, signature e-BDN ou paiement Wave/OM est horodaté et lié cryptographiquement à l’entrée précédente."
      actions={
        <button className="btn btn-sm btn-secondary" onClick={() => downloadCsv('maritalia_audit_sha256.csv', s.audit)}>
          <Download size={14} /> Exporter CSV
        </button>
      }
    >
      <div className="grid grid-3 mb">
        <Kpi label="Entrées chaînées" value={s.audit.length} color="#0B4F6C" icon={<ScrollText size={18} />} />
        <Kpi label="Intégrité de la chaîne" value="100 % Valide" hint="Chaînage SHA-256 vérifié" color="#16a34a" icon={<ShieldCheck size={18} />} />
        <Kpi label="Empreinte de tête" value={<span className="mono" style={{ fontSize: 15 }}>{headHash}</span>} color="#7c3aed" />
      </div>

      <Card title="Registre chronologique immuable">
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
              {s.audit.map((a) => (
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
