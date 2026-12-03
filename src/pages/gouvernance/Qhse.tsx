import React from 'react'
import { ShieldCheck, Lock, Check, X } from 'lucide-react'
import { useStore } from '../../store'
import { Page, Card, Badge, Field, useForm } from '../../components/ui'
import { fcfa, today } from '../../lib/format'

export default function Qhse() {
  const s = useStore()
  const { v: fApp, bind: bApp, reset: rApp } = useForm({ department: 'Consignation', title: '', requester: 'Moustapha Mbodj', amount: 0, justification: '' })
  const { v: fQhse, bind: bQhse, reset: rQhse } = useForm({ isoStandard: 'ISO 45001:2018', recordType: 'Audit Terrain', site: 'Môle 10', title: '', severity: 'conforme', reportedBy: 'Fatou Gueye' })

  const submitApproval = (e: React.FormEvent) => {
    e.preventDefault()
    const id = `VAL-DG-2026-0${81 + s.dgApprovals.length}`
    s.add('dgApprovals', {
      id,
      department: fApp.department,
      title: fApp.title,
      requester: fApp.requester,
      amount: Number(fApp.amount) || 0,
      justification: fApp.justification,
      status: 'en_attente',
      date: today()
    }, `Demande visa DG ${id}`)
    rApp()
    s.setToast(`Demande ${id} transmise au circuit DG`)
  }

  const decide = (id: string, status: 'approuve' | 'rejete') => {
    s.update('dgApprovals', id, {
      status,
      decidedBy: s.session?.name || 'Direction Générale',
      decisionNote: status === 'approuve' ? 'Approuvé au contrôle interne' : 'Rejeté — complément requis',
      decidedAt: today()
    }, `${status === 'approuve' ? 'Approbation' : 'Rejet'} ${id}`)
    s.setToast(`Décision ${id} enregistrée au journal SHA-256`)
  }

  const submitQhse = (e: React.FormEvent) => {
    e.preventDefault()
    const id = `QHSE-2026-0${14 + s.qhseRecords.length}`
    s.add('qhseRecords', {
      id,
      isoStandard: fQhse.isoStandard as any,
      recordType: fQhse.recordType as any,
      site: fQhse.site,
      title: fQhse.title,
      severity: fQhse.severity as any,
      status: fQhse.severity === 'conforme' ? 'clos' : 'ouvert',
      reportedBy: fQhse.reportedBy,
      date: today()
    }, `Fiche QHSE ${id}`)
    rQhse()
    s.setToast(`Fiche ${id} enregistrée`)
  }

  return (
    <Page
      title="Portail QHSE « Triple ISO » & Contrôle Interne DG"
      subtitle="ISO 9001:2015, ISO 14001:2015 & ISO 45001:2018 Offshore-Ready, circuit d’approbation financière Direction Générale et piste d’audit."
    >
      <div className="grid grid-2" style={{ alignItems: 'start' }}>
        <Card title={<><Lock size={16} /> Circuit de Validation Financière DG</>} sub="Traçabilité complète des engagements">
          <div style={{ display: 'grid', gap: 10 }}>
            {s.dgApprovals.map((a) => (
              <div key={a.id} className="card" style={{ padding: 14 }}>
                <div className="row between">
                  <div>
                    <div className="small bold" style={{ color: 'var(--ocean)' }}>{a.id} · {a.department}</div>
                    <b>{a.title}</b>
                    <div className="small muted">{a.justification}</div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div className="bold">{fcfa(a.amount)}</div>
                    <Badge s={a.status} />
                  </div>
                </div>
                {a.status === 'en_attente' ? (
                  <div className="row mt" style={{ justifyContent: 'flex-end', gap: 6 }}>
                    <button className="btn btn-xs btn-danger" onClick={() => decide(a.id, 'rejete')}><X size={13} /> Rejeter</button>
                    <button className="btn btn-xs btn-lagoon" onClick={() => decide(a.id, 'approuve')}><Check size={13} /> Approuver DG</button>
                  </div>
                ) : (
                  <div className="small muted mt">Décidé par {a.decidedBy} ({a.decidedAt}) — {a.decisionNote}</div>
                )}
              </div>
            ))}
          </div>

          <form onSubmit={submitApproval} className="form-grid mt" style={{ paddingTop: 14, borderTop: '1px solid var(--border)' }}>
            <Field label="Direction">
              <select {...bApp('department')}>
                <option>Consignation</option>
                <option>Shipchandling (Môle 10)</option>
                <option>Transit / ORBUS</option>
                <option>Direction Technique</option>
              </select>
            </Field>
            <Field label="Montant (FCFA) *"><input required type="number" {...bApp('amount')} /></Field>
            <Field label="Objet de l'engagement *" full><input required {...bApp('title')} /></Field>
            <Field label="Justification" full><input {...bApp('justification')} /></Field>
            <div className="field full"><button className="btn btn-sm" type="submit">Soumettre au visa DG</button></div>
          </form>
        </Card>

        <Card title={<><ShieldCheck size={16} /> Registre QHSE Triple ISO</>} sub="Audits terrain, non-conformités & habilitations Offshore">
          <div style={{ display: 'grid', gap: 10 }}>
            {s.qhseRecords.map((r) => (
              <div key={r.id} className="card" style={{ padding: 14 }}>
                <div className="row between">
                  <div>
                    <div className="small bold" style={{ color: 'var(--lagoon-dark)' }}>{r.id} · {r.isoStandard} · {r.site}</div>
                    <b>{r.title}</b>
                    <div className="small muted">{r.recordType} · {r.reportedBy} ({r.date})</div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <Badge s={r.status} />
                    {r.status !== 'clos' && (
                      <div className="mt"><button className="btn btn-xs btn-secondary" onClick={() => s.update('qhseRecords', r.id, { status: 'clos' }, `Clôture ${r.id}`)}>Clôturer</button></div>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>

          <form onSubmit={submitQhse} className="form-grid mt" style={{ paddingTop: 14, borderTop: '1px solid var(--border)' }}>
            <Field label="Norme ISO">
              <select {...bQhse('isoStandard')}>
                <option>ISO 9001:2015</option>
                <option>ISO 14001:2015</option>
                <option>ISO 45001:2018</option>
              </select>
            </Field>
            <Field label="Type">
              <select {...bQhse('recordType')}>
                <option>Audit Terrain</option>
                <option>Non-conformité</option>
                <option>Habilitation</option>
                <option>Incident</option>
              </select>
            </Field>
            <Field label="Gravité">
              <select {...bQhse('severity')}>
                <option value="conforme">Conforme</option>
                <option value="mineure">Mineure</option>
                <option value="majeure">Majeure</option>
              </select>
            </Field>
            <Field label="Site"><input {...bQhse('site')} /></Field>
            <Field label="Constat / Description *" full><input required {...bQhse('title')} /></Field>
            <div className="field full"><button className="btn btn-sm btn-lagoon" type="submit">Enregistrer au registre ISO</button></div>
          </form>
        </Card>
      </div>
    </Page>
  )
}
