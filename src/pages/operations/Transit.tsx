import React, { useState } from 'react'
import { Ship, MessageCircle, CreditCard, AlertTriangle, ArrowRightCircle, Plus } from 'lucide-react'
import { useStore } from '../../store'
import { Page, Card, Kpi, Badge, Modal, Field, Tabs, useForm } from '../../components/ui'
import { fcfa, hash } from '../../lib/format'

export default function Transit({ initialTab = 'dossiers' }: { initialTab?: string }) {
  const s = useStore()
  const [tab, setTab] = useState(initialTab)
  const [waPreview, setWaPreview] = useState('')
  const [openNew, setOpenNew] = useState(false)
  const { v: form, bind, reset } = useForm({
    mode: 'Maritime LCL (ECU)',
    containerOrLta: 'MSCU4918273',
    clientName: '',
    clientPhone: '+221 77 ',
    origin: 'Anvers (BE)',
    destination: 'Dakar (PAD)',
    amountDue: 450000
  })

  const createDossier = (e: React.FormEvent) => {
    e.preventDefault()
    const id = form.mode.includes('Aérien') ? `MAR-AIR-2026-${3110 + s.transitDossiers.length}` : `ECU-DKR-2026-${8845 + s.transitDossiers.length}`
    s.add('transitDossiers', {
      id,
      mode: form.mode as any,
      containerOrLta: form.containerOrLta,
      clientName: form.clientName,
      clientPhone: form.clientPhone,
      origin: form.origin,
      destination: form.destination,
      orbusRef: `ORB-2026-${44200 + s.transitDossiers.length}`,
      badStatus: 'En attente',
      stage: 'En douane ORBUS',
      demurrageDaysLeft: 5,
      amountDue: Number(form.amountDue) || 450000,
      paymentStatus: 'en_attente',
      whatsappNotified: false,
      hash: hash(id + form.clientName)
    }, `Ouverture dossier ${id}`)
    setOpenNew(false)
    reset()
    s.setToast(`Dossier ${id} enregistré & transmis vers ORBUS`)
  }

  const advance = (id: string) => {
    const d = s.transitDossiers.find((x) => x.id === id)
    if (!d) return
    const stages: any[] = ['Manifesté', 'En douane ORBUS', 'BAD Émis', 'En livraison', 'Livré']
    const next = stages[Math.min(stages.indexOf(d.stage) + 1, stages.length - 1)]
    const bad = next === 'BAD Émis' ? 'BAD Électronique Émis' : next === 'Livré' ? 'Enlevé' : d.badStatus
    s.update('transitDossiers', id, { stage: next, badStatus: bad }, `Avancement ${id} -> ${next}`)
    s.setToast(`${id} → ${next}`)
  }

  const sendWa = (id: string) => {
    const d = s.transitDossiers.find((x) => x.id === id)
    if (!d) return
    s.update('transitDossiers', id, { whatsappNotified: true }, `Avis WhatsApp ${id}`)
    setWaPreview(
      `Bonjour ${d.clientName}, votre lot ${d.id} (${d.containerOrLta}) est suivi sous ORBUS ${d.orbusRef} | Étape : ${d.stage}. Montant dégroupage/frais : ${fcfa(d.amountDue)}. Réglez via Wave/Orange Money pour libérer votre BAD électronique.`
    )
    s.setToast(`Avis d'arrivée WhatsApp envoyé à ${d.clientName}`)
  }

  const pay = (id: string, method: string) => {
    s.update('transitDossiers', id, { paymentStatus: 'payee', paymentMethod: method, badStatus: 'BAD Électronique Émis', stage: 'BAD Émis' }, `Paiement ${method} ${id}`)
    s.setToast(`Paiement ${method} validé → BAD Électronique libéré !`)
  }

  const pendingAmount = s.transitDossiers.filter((d) => d.paymentStatus === 'en_attente').reduce((a, b) => a + b.amountDue, 0)
  const alertsCount = s.transitDossiers.filter((d) => d.demurrageDaysLeft <= 2).length

  return (
    <Page
      title="Cockpit Transit, ORBUS & Dégroupage LCL (ECU Worldwide)"
      subtitle="Commissionnaire agréé AGR-1999-099 : suivi ORBUS / BAD électroniques, avis d’arrivée WhatsApp Business, alertes surestaries et paiement Wave / Orange Money."
      actions={<button className="btn btn-sm" onClick={() => setOpenNew(true)}><Plus size={15} /> Nouveau Dossier / Lot LCL</button>}
    >
      <div className="grid grid-4 mb">
        <Kpi label="Dossiers actifs" value={s.transitDossiers.length} hint="ECU Worldwide, AIBD & Mali" color="#0B4F6C" />
        <Kpi label="Alertes surestaries" value={alertsCount} hint="Franchise ≤ 2 jours" color="#dc2626" />
        <Kpi label="Créances à encaisser" value={fcfa(pendingAmount, true)} hint="Paiement Wave / OM" color="#d97706" />
        <Kpi label="Smart RFQ entrantes" value={s.rfqs.length} hint="Depuis le portail public" color="#20BF9F" />
      </div>

      <Tabs
        tabs={[
          { id: 'dossiers', label: 'Dossiers ORBUS & LCL', count: s.transitDossiers.length },
          { id: 'rfqs', label: 'Smart RFQ Entrantes', count: s.rfqs.length }
        ]}
        active={tab}
        onChange={setTab}
      />

      {waPreview && (
        <div className="notice notice-ok mb" style={{ justifyContent: 'space-between' }}>
          <div>
            <b>Aperçu message WhatsApp Business envoyé :</b>
            <div className="mono mt" style={{ marginTop: 4 }}>{waPreview}</div>
          </div>
          <button className="btn btn-xs btn-secondary" onClick={() => setWaPreview('')}>Fermer</button>
        </div>
      )}

      {tab === 'dossiers' ? (
        <Card>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Réf. / Mode</th>
                  <th>Client / Conteneur</th>
                  <th>ORBUS &amp; Étape</th>
                  <th>Surestaries</th>
                  <th className="num">Montant</th>
                  <th>Paiement &amp; BAD</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {s.transitDossiers.map((d) => (
                  <tr key={d.id}>
                    <td>
                      <div className="bold">{d.id}</div>
                      <div className="small muted">{d.mode}</div>
                    </td>
                    <td>
                      <div className="bold">{d.clientName}</div>
                      <div className="small muted">{d.containerOrLta} · {d.origin} → {d.destination}</div>
                    </td>
                    <td>
                      <div className="mono">{d.orbusRef}</div>
                      <span className="badge badge-ocean">{d.stage}</span>
                    </td>
                    <td>
                      <span className={`badge ${d.demurrageDaysLeft <= 2 ? 'badge-red' : 'badge-gray'}`}>
                        {d.demurrageDaysLeft <= 2 && <AlertTriangle size={12} />} J-{d.demurrageDaysLeft}
                      </span>
                    </td>
                    <td className="num bold">{fcfa(d.amountDue)}</td>
                    <td>
                      <Badge s={d.paymentStatus}>{d.paymentMethod ? `Payé (${d.paymentMethod})` : 'En attente'}</Badge>
                      <div className="small muted">{d.badStatus}</div>
                    </td>
                    <td className="actions">
                      <button className="btn btn-xs btn-secondary" onClick={() => advance(d.id)}><ArrowRightCircle size={13} /> Étape+</button>
                      <button className="btn btn-xs btn-lagoon" onClick={() => sendWa(d.id)}><MessageCircle size={13} /> WA</button>
                      {d.paymentStatus === 'en_attente' && (
                        <>
                          <button className="btn btn-xs" onClick={() => pay(d.id, 'Wave')}><CreditCard size={13} /> Wave</button>
                          <button className="btn btn-xs btn-sand" onClick={() => pay(d.id, 'Orange Money')}>OM</button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      ) : (
        <Card title="Demandes de Cotation Reçues (Portail MyMaritalia)">
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr><th>Réf.</th><th>Service</th><th>Client</th><th>Port</th><th>Besoin</th><th>Statut</th></tr>
              </thead>
              <tbody>
                {s.rfqs.map((r) => (
                  <tr key={r.id}>
                    <td className="bold">{r.id}</td>
                    <td><span className="badge badge-ocean">{r.serviceType}</span></td>
                    <td><div><b>{r.companyName}</b></div><div className="small muted">{r.contactName} · {r.email}</div></td>
                    <td>{r.port}</td>
                    <td className="small">{r.details}</td>
                    <td>
                      <select
                        value={r.status}
                        onChange={(e) => s.update('rfqs', r.id, { status: e.target.value as any }, `RFQ ${r.id} -> ${e.target.value}`)}
                      >
                        <option value="nouveau">Nouveau</option>
                        <option value="en_cours">En cours</option>
                        <option value="devis">Devis envoyé</option>
                        <option value="clos">Clôturé</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Modal open={openNew} onClose={() => setOpenNew(false)} title="Nouveau Dossier Transit / Dégroupage LCL">
        <form onSubmit={createDossier} className="form-grid">
          <Field label="Mode">
            <select {...bind('mode')}>
              <option>Maritime LCL (ECU)</option>
              <option>Maritime FCL</option>
              <option>Fret Aérien (AIBD)</option>
              <option>Corridor Mali</option>
            </select>
          </Field>
          <Field label="N° Conteneur ou LTA *"><input required {...bind('containerOrLta')} /></Field>
          <Field label="Client destinataire *"><input required {...bind('clientName')} /></Field>
          <Field label="Téléphone WhatsApp"><input {...bind('clientPhone')} /></Field>
          <Field label="Origine"><input {...bind('origin')} /></Field>
          <Field label="Destination"><input {...bind('destination')} /></Field>
          <Field label="Montant à recouvrer (FCFA)"><input type="number" {...bind('amountDue')} /></Field>
          <div className="field full"><button type="submit" className="btn"><Ship size={15} /> Créer dossier ORBUS</button></div>
        </form>
      </Modal>
    </Page>
  )
}
