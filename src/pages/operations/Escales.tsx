import React, { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Anchor, Plus, FileCheck2, Receipt, ArrowRight, Sparkles, Compass, MailCheck, Download, Wallet, CheckCheck, Users } from 'lucide-react'
import { useStore } from '../../store'
import { Page, Card, Kpi, Badge, Modal, Field, Tabs, useForm } from '../../components/ui'
import { Qr, verifUrl } from '../../components/Qr'
import { downloadCsv, fcfa, hash, uid } from '../../lib/format'
import { auditPortCall, computeJitArrival } from '../../lib/innovations'

const FORMALITES_DEFAUT = [
  'Libre Pratique Santé Portuaire',
  'Dépôt Manifeste Douane (GAINDE/ORBUS)',
  'Inspection Immigration / PAF & Pass Marins',
  'Bon de Pilotage & Remorquage Capitainerie',
  'Collecte Déchets MARPOL & Avitaillement Eau'
]

export default function Escales() {
  const s = useStore()
  const [params] = useSearchParams()
  const [selectedId, setSelectedId] = useState<string>(params.get('escale') || s.portCalls[0]?.id || '')
  const [openModal, setOpenModal] = useState(false)
  const [openAuditMail, setOpenAuditMail] = useState(false)
  const [openCashModal, setOpenCashModal] = useState(false)
  const [cashAmount, setCashAmount] = useState(1500000)
  const [tab, setTab] = useState<'fda' | 'sof' | 'formalites'>('fda')
  const [sofText, setSofText] = useState('')
  const [formalitesDone, setFormalitesDone] = useState<Record<string, string[]>>({
    'ESC-DKR-26-041': ['Libre Pratique Santé Portuaire', 'Dépôt Manifeste Douane (GAINDE/ORBUS)', 'Bon de Pilotage & Remorquage Capitainerie'],
    'ESC-DKR-26-042': FORMALITES_DEFAUT
  })
  const { v: fCall, bind: bindCall, reset: resetCall } = useForm({
    vesselName: '',
    flag: 'Italie',
    imo: '9450120',
    vesselType: 'Thonier Congélateur',
    grt: 2600,
    port: 'Dakar',
    berth: 'Môle 10',
    owner: '',
    clerk: 'Moustapha Mbodj'
  })
  const { v: fItem, bind: bindItem, reset: resetItem } = useForm({
    category: 'Droits PAD',
    description: '',
    amount: 0,
    receiptRef: ''
  })

  const active = s.portCalls.find((c) => c.id === selectedId) || s.portCalls[0]

  const createPda = (e: React.FormEvent) => {
    e.preventDefault()
    const grt = Number(fCall.grt) || 2500
    const droits = Math.round(grt * 850)
    const pilotage = Math.round(grt * 480)
    const remorquage = grt > 3000 ? 2800000 : 1400000
    const honoraires = grt > 3000 ? 1200000 : 850000
    const id = `ESC-DKR-26-0${41 + s.portCalls.length}`

    s.add('portCalls', {
      id,
      vesselName: fCall.vesselName,
      flag: fCall.flag,
      imo: fCall.imo,
      vesselType: fCall.vesselType,
      grt,
      port: fCall.port,
      berth: fCall.berth,
      eta: '2026-12-05 08:00',
      etd: '2026-12-07 18:00',
      owner: fCall.owner,
      clerk: fCall.clerk,
      status: 'attendu',
      advanceReceived: 0,
      items: [
        { id: uid('IT'), category: 'Droits PAD', description: `Droits de port (${grt} GRT)`, pdaAmount: droits, actualAmount: droits, verified: false },
        { id: uid('IT'), category: 'Pilotage', description: 'Pilotage entrée / sortie rade', pdaAmount: pilotage, actualAmount: pilotage, verified: false },
        { id: uid('IT'), category: 'Remorquage', description: 'Assistance remorqueur portuaire', pdaAmount: remorquage, actualAmount: remorquage, verified: false },
        { id: uid('IT'), category: 'Honoraires Agence', description: 'Forfait consignation Maritalia SA', pdaAmount: honoraires, actualAmount: honoraires, receiptRef: `MAR-${id}`, verified: true }
      ],
      sof: [{ id: uid('S'), time: new Date().toISOString().slice(0, 16).replace('T', ' '), label: 'PDA généré automatiquement', by: fCall.clerk }],
      hash: hash(`${id}|${fCall.vesselName}|${grt}`)
    }, `Nouveau PDA ${id}`)

    setSelectedId(id)
    setOpenModal(false)
    resetCall()
    s.setToast(`PDA ${id} calculé (${fcfa(droits + pilotage + remorquage + honoraires)})`)
  }

  const addItem = (e: React.FormEvent) => {
    e.preventDefault()
    if (!active) return
    const amt = Number(fItem.amount) || 0
    s.update('portCalls', active.id, (c) => ({
      items: [
        ...c.items,
        {
          id: uid('IT'),
          category: fItem.category as any,
          description: fItem.description,
          pdaAmount: amt,
          actualAmount: amt,
          receiptRef: fItem.receiptRef || undefined,
          verified: !!fItem.receiptRef
        }
      ]
    }), `Ajout débours ${active.id}`)
    resetItem()
    s.setToast('Débours ajouté au compte d’escale')
  }

  const toggleVerify = (itemId: string) => {
    if (!active) return
    s.update('portCalls', active.id, (c) => ({
      items: c.items.map((i) => (i.id === itemId ? { ...i, verified: !i.verified, receiptRef: i.receiptRef || `REC-${itemId}` } : i))
    }), `Vérification pièce ${active.id}`)
  }

  const addSof = (e: React.FormEvent) => {
    e.preventDefault()
    if (!active || !sofText.trim()) return
    s.update('portCalls', active.id, (c) => ({
      sof: [{ id: uid('S'), time: new Date().toISOString().slice(0, 16).replace('T', ' '), label: sofText, by: active.clerk }, ...c.sof]
    }), `SOF ${active.id}`)
    setSofText('')
    s.setToast('Événement SOF enregistré')
  }

  const closeFda = () => {
    if (!active) return
    s.update('portCalls', active.id, { status: 'clos' }, `Clôture FDA ${active.id}`)
    s.setToast(`FDA ${active.id} clôturé et scellé SHA-256`)
  }

  const autoApproveSafeLines = () => {
    if (!active || !auditReport) return
    const safeIds = new Set(auditReport.lines.filter((l) => l.status === 'conforme' || l.status === 'ecart_favorable').map((l) => l.itemId))
    s.update('portCalls', active.id, (c) => ({
      items: c.items.map((it) => (safeIds.has(it.id) ? { ...it, verified: true, receiptRef: it.receiptRef || `AUTO-${it.id}` } : it))
    }), `Auto-validation HarborLab ${active.id}`)
    s.setToast(`${safeIds.size} ligne(s) conforme(s) validée(s) automatiquement !`)
  }

  const recordCashAdvance = (e: React.FormEvent) => {
    e.preventDefault()
    if (!active) return
    const addAmt = Number(cashAmount) || 0
    s.update('portCalls', active.id, (c) => ({ advanceReceived: c.advanceReceived + addAmt }), `Avance armateur +${addAmt} sur ${active.id}`)
    s.setToast(`Avance de ${fcfa(addAmt)} enregistrée sur ${active.id} !`)
    setOpenCashModal(false)
  }

  const exportFdaCsv = () => {
    if (!active) return
    downloadCsv(
      `${active.id}_FDA.csv`,
      active.items.map((it) => ({
        Escale: active.id,
        Navire: active.vesselName,
        Rubrique: it.category,
        Description: it.description,
        PDA_FCFA: it.pdaAmount,
        Reel_FCFA: it.actualAmount,
        Piece: it.receiptRef || 'MANQUANTE',
        Statut: it.verified ? 'VALIDE' : 'A_VERIFIER'
      }))
    )
    s.setToast(`Compte d'escale ${active.id} exporté en CSV !`)
  }

  const toggleFormalite = (label: string) => {
    if (!active) return
    const current = formalitesDone[active.id] || []
    const exists = current.includes(label)
    const next = exists ? current.filter((x) => x !== label) : [...current, label]
    setFormalitesDone((prev) => ({ ...prev, [active.id]: next }))
    if (!exists) {
      s.update('portCalls', active.id, (c) => ({
        sof: [{ id: uid('S'), time: new Date().toISOString().slice(0, 16).replace('T', ' '), label: `Formalité validée : ${label}`, by: active.clerk }, ...c.sof]
      }), `Formalité ${label} (${active.id})`)
      s.setToast(`Formalité « ${label} » validée et ajoutée au SOF !`)
    }
  }

  const totalPda = active ? active.items.reduce((a, b) => a + b.pdaAmount, 0) : 0
  const totalFda = active ? active.items.reduce((a, b) => a + b.actualAmount, 0) : 0
  const auditReport = active ? auditPortCall(active) : null
  const jitInsight = active ? computeJitArrival(active) : null

  return (
    <Page
      title="Maritalia E-Escale (PDA / FDA & SOF)"
      subtitle="Consignation maritime : calculez les PDA en 5 minutes selon la jauge brute (GRT), centralisez les justificatifs PAD/pilotage et clôturez le FDA sous 48–72h."
      actions={<button className="btn btn-sm" onClick={() => setOpenModal(true)}><Plus size={15} /> Nouveau Calcul PDA</button>}
    >
      <div className="grid grid-2" style={{ gridTemplateColumns: 'minmax(280px, 0.95fr) 1.55fr', alignItems: 'start' }}>
        <div style={{ display: 'grid', gap: 12 }}>
          {s.portCalls.map((c) => {
            const cPda = c.items.reduce((a, b) => a + b.pdaAmount, 0)
            const cFda = c.items.reduce((a, b) => a + b.actualAmount, 0)
            return (
              <button
                key={c.id}
                onClick={() => setSelectedId(c.id)}
                className="card"
                style={{
                  textAlign: 'left',
                  cursor: 'pointer',
                  borderLeft: `4px solid ${active?.id === c.id ? 'var(--lagoon)' : 'var(--ocean)'}`,
                  background: active?.id === c.id ? '#f0f9ff' : '#fff'
                }}
              >
                <div className="row between">
                  <span className="small bold" style={{ color: 'var(--ocean)' }}>{c.id} · {c.port}</span>
                  <Badge s={c.status} />
                </div>
                <div style={{ fontWeight: 700, fontSize: 15, marginTop: 4 }}>{c.vesselName}</div>
                <div className="small muted">{c.owner} · {c.grt} GRT · {c.berth}</div>
                <div className="row between small mt" style={{ paddingTop: 8, borderTop: '1px solid var(--border)' }}>
                  <span>PDA : <b>{fcfa(cPda, true)}</b></span>
                  <span>Réel : <b>{fcfa(cFda, true)}</b></span>
                </div>
              </button>
            )
          })}
        </div>

        {active && (
          <div style={{ display: 'grid', gap: 16 }}>
            <Card
              title={<><Anchor size={16} /> {active.vesselName} ({active.id})</>}
              sub={`IMO ${active.imo} · Pavillon ${active.flag} · Boarding Clerk : ${active.clerk}`}
              right={
                <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                  <button className="btn btn-xs btn-secondary" onClick={() => setOpenCashModal(true)}><Wallet size={13} /> + Avance</button>
                  <button className="btn btn-xs btn-secondary" onClick={exportFdaCsv}><Download size={13} /> CSV</button>
                  {active.status !== 'clos' ? (
                    <button className="btn btn-sm btn-lagoon" onClick={closeFda}><FileCheck2 size={14} /> Clôturer FDA</button>
                  ) : (
                    <Badge s="clos" />
                  )}
                    <Link className="btn btn-sm btn-secondary" to={`/escale-pilote?escale=${encodeURIComponent(active.id)}`}>Dossier partagé</Link>
                </div>
              }
            >
              <div className="grid grid-3 mb">
                <Kpi label="Proforma (PDA)" value={fcfa(totalPda, true)} color="#0B4F6C" />
                <Kpi label="Total Réel / FDA" value={fcfa(totalFda, true)} hint={`Avance reçue : ${fcfa(active.advanceReceived, true)}`} color="#20BF9F" />
                <Kpi label="Solde à recouvrer" value={fcfa(totalFda - active.advanceReceived, true)} color="#d97706" />
              </div>

              <Tabs
                tabs={[
                  { id: 'fda', label: 'Décompte PDA / FDA & Audit IA', count: active.items.length },
                  { id: 'sof', label: 'SOF Mobile Quai', count: active.sof.length },
                  { id: 'formalites', label: 'Formalités & Crew Change', count: (formalitesDone[active.id] || []).length }
                ]}
                active={tab}
                onChange={(t) => setTab(t as any)}
              />

              {tab === 'fda' && (
                <>
                  <div className="row between mb" style={{ flexWrap: 'wrap', gap: 8 }}>
                    <span className="small muted">Règle HarborLab : validez automatiquement les rubriques alignées sur le barème {active.port}.</span>
                    <button className="btn btn-xs btn-secondary" onClick={autoApproveSafeLines}>
                      <CheckCheck size={13} /> Auto-valider les rubriques conformes
                    </button>
                  </div>

              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Rubrique</th>
                      <th>Libellé</th>
                      <th className="num">PDA</th>
                      <th className="num">Réel</th>
                      <th>Reçu</th>
                      <th>Statut</th>
                    </tr>
                  </thead>
                  <tbody>
                    {active.items.map((it) => {
                      const auditLine = auditReport?.lines.find((l) => l.itemId === it.id)
                      return (
                        <tr key={it.id}>
                          <td className="bold">{it.category}</td>
                          <td>
                            <div>{it.description}</div>
                            {auditLine && (
                              <div className="row" style={{ gap: 6, marginTop: 4 }}>
                                <Badge s={auditLine.status} />
                                <span className="small muted">{auditLine.explanation}</span>
                              </div>
                            )}
                          </td>
                          <td className="num muted">{fcfa(it.pdaAmount)}</td>
                          <td className="num bold">{fcfa(it.actualAmount)}</td>
                          <td className="mono">{it.receiptRef || '—'}</td>
                          <td>
                            <button className={`btn btn-xs ${it.verified ? 'btn-lagoon' : 'btn-secondary'}`} onClick={() => toggleVerify(it.id)}>
                              {it.verified ? 'Validé' : 'À vérifier'}
                            </button>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>

              <form onSubmit={addItem} className="form-grid mt">
                <Field label="Rubrique">
                  <select {...bindItem('category')}>
                    <option>Droits PAD</option>
                    <option>Pilotage</option>
                    <option>Remorquage</option>
                    <option>Lamanage</option>
                    <option>Crew Change</option>
                  </select>
                </Field>
                <Field label="Libellé débours"><input required {...bindItem('description')} /></Field>
                <Field label="Montant réel (FCFA)"><input required type="number" {...bindItem('amount')} /></Field>
                <Field label="N° Reçu PAD / Fournisseur"><input {...bindItem('receiptRef')} /></Field>
                <div className="field full">
                  <button className="btn btn-sm" type="submit"><Receipt size={14} /> Ajouter ce débours</button>
                </div>
              </form>

              <div className="row between mt" style={{ paddingTop: 12, borderTop: '1px solid var(--border)' }}>
                <div>
                  <div className="small muted">Empreinte SHA-256 du dossier d’escale</div>
                  <div className="mono">{active.hash}</div>
                </div>
                <Qr value={verifUrl(active.hash)} size={72} label="Vérifier FDA" />
              </div>
                </>
              )}

              {tab === 'sof' && (
                <div style={{ marginTop: 8 }}>
                  <form onSubmit={addSof} className="row mb" style={{ gap: 8 }}>
                    <input className="search" style={{ flex: 1 }} value={sofText} onChange={(e) => setSofText(e.target.value)} placeholder="Ex: Fin débarquement & signature manifeste sortie…" />
                    <button className="btn btn-sm" type="submit">Enregistrer <ArrowRight size={14} /></button>
                  </form>
                  <ul className="timeline">
                    {active.sof.map((ev) => (
                      <li key={ev.id} className="done">
                        <div className="when">{ev.time} · {ev.by}</div>
                        <div>{ev.label}</div>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {tab === 'formalites' && (
                <div style={{ display: 'grid', gap: 10, marginTop: 8 }}>
                  <div className="small muted">
                    <Users size={14} /> Cochez chaque formalité portuaire ou Crew Change : la validation horodate automatiquement le <b>Statement of Facts</b>.
                  </div>
                  {FORMALITES_DEFAUT.map((f) => {
                    const checked = (formalitesDone[active.id] || []).includes(f)
                    return (
                      <label key={f} className="card row between" style={{ padding: '10px 14px', cursor: 'pointer' }}>
                        <span className="row" style={{ gap: 10 }}>
                          <input type="checkbox" checked={checked} onChange={() => toggleFormalite(f)} />
                          <span style={{ fontWeight: checked ? 600 : 400 }}>{f}</span>
                        </span>
                        <Badge s={checked ? 'conforme' : 'en_attente'} />
                      </label>
                    )
                  })}
                </div>
              )}
            </Card>

            {auditReport && jitInsight && (
              <Card
                title={<><Sparkles size={16} /> Audit IA Tarifaire (HarborLab) &amp; Accostage JIT (Portchain)</>}
                sub="Contrôle automatique ligne à ligne contre le barème portuaire PAD/Sendou et optimisation vitesse d'arrivée."
                right={
                  <button className="btn btn-xs btn-secondary" onClick={() => setOpenAuditMail(true)}>
                    <MailCheck size={13} /> Rédiger contestation / Note
                  </button>
                }
              >
                <div className="grid grid-3 mb">
                  <Kpi label="Barème PAD théorique" value={fcfa(auditReport.totalBenchmark, true)} color="#0B4F6C" />
                  <Kpi label="Écart à négocier" value={fcfa(auditReport.potentialRecoveryFcfa, true)} hint={`${auditReport.disputedCount} ligne(s) signalée(s)`} color="#d97706" />
                  <Kpi label="Contrôle 4-Way" value={auditReport.fourWayStatus === 'complet' ? '100 % Complet' : 'Pièces requises'} hint={`${auditReport.missingReceiptsCount} reçu(s) manquant(s)`} color={auditReport.fourWayStatus === 'complet' ? '#16a34a' : '#dc2626'} />
                </div>
                <div className="notice notice-ok" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
                  <div className="row" style={{ gap: 8 }}>
                    <Compass size={16} />
                    <div>
                      <b>Digital Berth Handshake ({jitInsight.congestionLevel}) :</b> {jitInsight.summary}
                    </div>
                  </div>
                  <span className="badge badge-ocean">{jitInsight.berthWindow}</span>
                </div>
              </Card>
            )}

          </div>
        )}
      </div>

      <Modal open={openCashModal} onClose={() => setOpenCashModal(false)} title={`Enregistrer une avance armateur — ${active?.id || ''}`}>
        <form onSubmit={recordCashAdvance} style={{ display: 'grid', gap: 12 }}>
          <Field label="Montant reçu par virement / Swift (FCFA) *">
            <input required type="number" min={50000} value={cashAmount} onChange={(e) => setCashAmount(Number(e.target.value))} />
          </Field>
          <div className="row end" style={{ gap: 8 }}>
            <button type="button" className="btn btn-secondary" onClick={() => setOpenCashModal(false)}>Annuler</button>
            <button type="submit" className="btn">Enregistrer au crédit escale</button>
          </div>
        </form>
      </Modal>

      <Modal open={openModal} onClose={() => setOpenModal(false)} title="Générateur Automatique de PDA">
        <form onSubmit={createPda} className="form-grid">
          <Field label="Nom du navire *"><input required {...bindCall('vesselName')} /></Field>
          <Field label="Armateur / Owner *"><input required {...bindCall('owner')} /></Field>
          <Field label="Jauge Brute (GRT) *"><input required type="number" {...bindCall('grt')} /></Field>
          <Field label="Port">
            <select {...bindCall('port')}>
              <option>Dakar</option>
              <option>Sendou</option>
              <option>Ziguinchor</option>
              <option>Saint-Louis</option>
            </select>
          </Field>
          <Field label="Pavillon"><input {...bindCall('flag')} /></Field>
          <Field label="Quai / Poste"><input {...bindCall('berth')} /></Field>
          <div className="field full">
            <button className="btn" type="submit">Calculer &amp; Créer le dossier PDA</button>
          </div>
        </form>
      </Modal>

      <Modal open={openAuditMail} onClose={() => setOpenAuditMail(false)} title={`Note d'Audit IA HarborLab — ${active?.id || ''}`}>
        {auditReport && (
          <div style={{ display: 'grid', gap: 12 }}>
            <div className="small muted">Message généré automatiquement à partir des écarts de barème et pièces manquantes :</div>
            <pre className="mono" style={{ whiteSpace: 'pre-wrap', background: 'var(--surface-2)', padding: 12, borderRadius: 8, border: '1px solid var(--border)' }}>
              {auditReport.draftQueryText}
            </pre>
            <div className="row end">
              <button
                className="btn btn-sm"
                onClick={() => {
                  s.log('Audit IA PDA/FDA', `Export note d'audit ${auditReport.callId}`, auditReport.callId)
                  s.setToast('Note de contestation / vérification journalisée au registre !')
                  setOpenAuditMail(false)
                }}
              >
                <MailCheck size={14} /> Envoyer &amp; Journaliser
              </button>
            </div>
          </div>
        )}
      </Modal>
    </Page>
  )
}
