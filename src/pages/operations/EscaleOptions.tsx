import { useState, type FormEvent } from 'react'
import { Card } from '../../components/ui'
import type { PortCall } from '../../data/seed'
import { decisionActive, dossierEscale, type EscaleAction } from '../../lib/escalePilote'
import { fcfa, uid } from '../../lib/format'

const read = (data: FormData, field: string) => String(data.get(field) ?? '').trim()
const date = (value: string) => new Date(value).toLocaleString('fr-FR', { timeZone: 'UTC', dateStyle: 'short', timeStyle: 'short' })

export default function EscaleOptions({ call, act, operations, client }: {
  call: PortCall
  act: (action: EscaleAction) => boolean
  operations: boolean
  client: boolean
}) {
  const dossier = dossierEscale(call)
  const [kind, setKind] = useState<'replanification' | 'urgence'>('urgence')
  const [requestId, setRequestId] = useState('')
  const urgent = dossier.urgentRequests ?? []
  const decisions = dossier.decisions ?? []
  const request = urgent.find((item) => item.id === requestId)
  const closed = !!dossier.closing

  function submitOptions(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    if (act({ type: 'proposerOptions', decision: {
      id: uid('OPT'), kind, subject: read(data, 'subject'), reference: read(data, 'reference'),
      confirmation: read(data, 'confirmation'), requestId: kind === 'urgence' ? request?.id : undefined,
      alternatives: [0, 1].map((index) => ({
        label: read(data, `label-${index}`), supplier: read(data, `supplier-${index}`),
        amount: Number(read(data, `amount-${index}`)), eta: `${read(data, `eta-${index}`)}:00Z`
      }))
    } })) {
      form.reset()
      setRequestId('')
    }
  }

  return <Card title="Imprévus et pièces urgentes" sub="Comparez deux solutions confirmées et transmettez l’option retenue au dossier d’escale.">
    {urgent.length > 0 && <ul>{urgent.map((item) => <li key={item.id}>
      <strong>{item.part}</strong> · {item.reference} · attendu avant le {date(item.deadline)} à Dakar
      {decisions.some((decision) => decision.requestId === item.id && decision.selected !== undefined)
        ? ' · Solution retenue' : decisions.some((decision) => decision.requestId === item.id)
          ? ' · Proposition enregistrée' : ' · Demande à traiter'}
    </li>)}</ul>}
    {client && !closed && <details>
      <summary>Demander une pièce urgente</summary>
      <form className="grid" onSubmit={(event) => {
        event.preventDefault()
        const form = event.currentTarget
        const data = new FormData(form)
        if (act({ type: 'demanderPiece', request: {
          id: uid('URG'), part: read(data, 'part'), reference: read(data, 'partRef'), deadline: `${read(data, 'deadline')}:00Z`
        } })) form.reset()
      }}>
        <label>Pièce recherchée <input name="part" required maxLength={120} /></label>
        <label>Référence constructeur <input name="partRef" required maxLength={120} /></label>
        <label>Livraison requise au plus tard à Dakar <input name="deadline" type="datetime-local" required /></label>
        <div><button className="btn btn-primary">Envoyer la demande de pièce</button></div>
      </form>
    </details>}
    {decisions.map((item) => {
      const available = decisionActive(item, dossier.schedule)
      const originalRequest = urgent.find((part) => part.id === item.requestId)
      return <article key={item.id} className="card" style={{ marginTop: 12 }}>
        <h4>{item.subject}</h4>
        <p>{item.kind === 'urgence' ? 'Pièce urgente' : 'Replanification'} · {item.reference} · {item.confirmation}</p>
        {item.kind === 'replanification' && item.scheduleAt && <p>Révision du créneau {date(item.scheduleAt)} à Dakar.</p>}
        <div className="grid grid-2">
          {item.alternatives.map((option, index) => {
            const expired = Date.parse(option.eta) < Date.now()
            return <div key={index}>
              <strong>{option.label}</strong>
              <p>{item.kind === 'replanification' ? 'Surcoût' : 'Prix livré à bord'} {fcfa(option.amount)} · disponibilité le {date(option.eta)} à Dakar.</p>
              {!client && <p>Fournisseur ou équipe {option.supplier}.</p>}
              {expired && available && <p>Créneau dépassé.</p>}
              {originalRequest && Date.parse(option.eta) > Date.parse(originalRequest.deadline) && <p>Après l’échéance demandée.</p>}
              {item.selected === index && <p><strong>Option retenue et ajoutée aux prestations à exécuter.</strong></p>}
              {client && !closed && available && !expired && <button className="btn btn-primary" onClick={() => act({ type: 'deciderOption', id: item.id, index })}>Choisir {option.label}</button>}
            </div>
          })}
        </div>
        {item.declined && <p>Options refusées par l’armateur.</p>}
        {!available && !item.declined && item.selected === undefined && <p>Options remplacées par une révision du créneau.</p>}
        {client && !closed && available && <button className="btn btn-secondary" onClick={() => act({ type: 'deciderOption', id: item.id })}>Refuser les options</button>}
      </article>
    })}
    {operations && !closed && dossier.clientId && <details>
      <summary>Proposer deux options chiffrées</summary>
      <form className="grid" onSubmit={submitOptions}>
        <label>Type de proposition <select value={kind} onChange={(event) => setKind(event.target.value === 'replanification' ? 'replanification' : 'urgence')}>
          <option value="urgence">Pièce urgente</option>
          <option value="replanification" disabled={!dossier.schedule}>Replanification après changement d’horaire</option>
        </select></label>
        {kind === 'urgence' && urgent.length > 0 && <label>Demande de pièce <select value={requestId} onChange={(event) => setRequestId(event.target.value)}>
          <option value="">Saisie directe</option>
          {urgent.map((item) => <option key={item.id} value={item.id}>{item.part} · {item.reference}</option>)}
        </select></label>}
        <div key={`${kind}-${requestId}`} className="grid">
          <label>{kind === 'urgence' ? 'Pièce ou intervention' : 'Réservation ou service touché'} <input name="subject" required maxLength={140} defaultValue={kind === 'urgence' ? request?.part : ''} /></label>
          <label>{kind === 'urgence' ? 'Référence constructeur' : 'Référence de réservation'} <input name="reference" required maxLength={120} defaultValue={kind === 'urgence' ? request?.reference : ''} /></label>
          <label>{kind === 'urgence' ? 'Confirmation de compatibilité et de disponibilité' : 'Frais d’annulation et hypothèses de replanification'} <textarea name="confirmation" required maxLength={450} rows={2} /></label>
        </div>
        <div className="grid grid-2">{[0, 1].map((index) => <fieldset key={index}>
          <legend>Option {index + 1}</legend>
          <label>Solution {index + 1} <input name={`label-${index}`} required maxLength={100} /></label>
          <label>Fournisseur ou équipe {index + 1} <input name={`supplier-${index}`} required maxLength={100} /></label>
          <label>{kind === 'urgence' ? 'Total livré à bord' : 'Surcoût total'} en FCFA {index + 1} <input name={`amount-${index}`} type="number" min="0" step="1" required /></label>
          <label>Heure confirmée à Dakar {index + 1} <input name={`eta-${index}`} type="datetime-local" required /></label>
        </fieldset>)}</div>
        <div><button className="btn btn-primary">Soumettre les options à l’armateur</button></div>
      </form>
    </details>}
  </Card>
}
