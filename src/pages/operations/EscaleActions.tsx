import { useState, type FormEvent, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Card } from '../../components/ui'
import type { PortCall } from '../../data/seed'
import { dossierEscale, devisPourEscale, resumeEscale, type ClaimAttachment, type EscaleAction } from '../../lib/escalePilote'
import { dateTimeFr, fcfa, uid } from '../../lib/format'
import { parseMaritimeMessage } from '../../lib/innovations'
import { useStore } from '../../store'

type Act = (action: EscaleAction) => boolean

function Form({ submit, children }: { submit: (data: FormData) => boolean | Promise<boolean>; children: ReactNode }) {
  const [pending, setPending] = useState(false)
  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    setPending(true)
    try {
      if (await submit(data)) form.reset()
    } finally {
      setPending(false)
    }
  }

  return <form onSubmit={onSubmit}><fieldset className="grid" disabled={pending} style={{ border: 0, padding: 0 }}>{children}</fieldset></form>
}

function text(data: FormData, name: string) {
  return String(data.get(name) ?? '')
}

export function Reconciliation({ call, act, finance, operations }: {
  call: PortCall; act: Act; finance: boolean; operations: boolean
}) {
  const { shipQuotes, portCalls } = useStore()
  const { delivered, unbilled } = resumeEscale(call)
  const dossier = dossierEscale(call)
  const available = shipQuotes.filter((quote) => devisPourEscale(quote, call) && !portCalls.some((item) =>
    item.pilote?.services.some((service) => service.quoteId === quote.id)))

  return <Card title="À facturer et à justifier" sub="Rapprochement du devis approuvé, de la livraison, du justificatif fournisseur et de la ligne du compte final.">
    {unbilled.length > 0 && <p><strong>{fcfa(unbilled.reduce((total, service) => total + Math.max(0, service.amount - (service.billedAmount ?? 0)), 0))}</strong> restant à inscrire · {unbilled.length} ligne(s) à rapprocher</p>}
    {delivered.length === 0 && <p>Aucune livraison à rapprocher.</p>}
    {delivered.map((service) => (
      <details key={service.id} style={{ marginBottom: 12 }}>
        <summary>{service.label} · {fcfa(service.amount)} · {unbilled.includes(service) ? 'À rapprocher' : 'Rapprochée'}</summary>
        <p>Bon de livraison {service.proof} · Pièce fournisseur {service.supplierRef || 'à saisir'} · Compte final {service.billedAmount === undefined ? 'ligne absente' : fcfa(service.billedAmount)}</p>
        {service.billedAmount !== undefined && service.billedAmount !== service.amount &&
          <p>Écart entre le devis et le compte final {fcfa(service.billedAmount - service.amount)}</p>}
        {finance && !dossier.closing && <Form submit={(data) => {
          act({ type: 'rapprocher', id: service.id, amount: Number(data.get('amount')), supplierRef: text(data, 'reference') })
          return false
        }}>
          <label>Montant inscrit au compte final en FCFA <input name="amount" type="number" min="0" step="1" required defaultValue={service.billedAmount} /></label>
          <label>Référence fournisseur <input name="reference" required maxLength={140} defaultValue={service.supplierRef} /></label>
          <div><button className="btn btn-primary">Enregistrer le rapprochement</button></div>
        </Form>}
      </details>
    ))}
    {operations && !dossier.closing && dossier.clientId && available.length > 0 && (
      <Form submit={(data) => act({ type: 'soumettre', id: uid('SRV'), label: 'Avitaillement', amount: 0, quoteId: text(data, 'devis') })}>
        <label>Devis ShipSupply à soumettre <select name="devis" required>
          <option value="">Choisir un devis</option>
          {available.map((quote) => <option key={quote.id} value={quote.id}>{quote.id} · {fcfa(quote.totalSale)}</option>)}
        </select></label>
        <div><button className="btn btn-secondary">Soumettre le devis ShipSupply</button></div>
      </Form>
    )}
  </Card>
}

const dakarTime = (value: string) => new Date(value).toLocaleString('fr-FR', { timeZone: 'UTC', dateStyle: 'short', timeStyle: 'short' })

export function Schedule({ call, act, editable }: { call: PortCall; act: Act; editable: boolean }) {
  const { schedule } = dossierEscale(call)
  return <Card title="Horaire et reconfirmations">
    {schedule ? <>
      <p><strong>{dakarTime(schedule.at)} à Dakar</strong> · Source {schedule.source}</p>
      <ul>{schedule.services.map((service) => <li key={service.id}>
        {service.label} · {service.confirmedAt ? `Confirmé le ${dakarTime(service.confirmedAt)}` : 'À reconfirmer'}{' '}
        {editable && !service.confirmedAt && <button className="btn btn-sm btn-secondary" onClick={() => act({ type: 'confirmerHoraire', id: service.id })}>Confirmer {service.label}</button>}
      </li>)}</ul>
    </> : <p>Aucune révision de l’horaire enregistrée.</p>}
    {editable && <Form submit={(data) => act({ type: 'horaire', time: `${text(data, 'time')}:00Z`, source: text(data, 'source') })}>
      <label>Nouvel horaire d’accostage à Dakar <input type="datetime-local" name="time" required /></label>
      <label>Source de l’horaire <input name="source" required maxLength={160} placeholder="Avis du terminal, référence ou interlocuteur" /></label>
      <div><button className="btn btn-primary">Publier et demander la reconfirmation</button></div>
    </Form>}
  </Card>
}

export function InboxTasks({ call, act, editable }: { call: PortCall; act: Act; editable: boolean }) {
  const { inboxMessages, users } = useStore()
  const [messageId, setMessageId] = useState('')
  const tasks = dossierEscale(call).tasks ?? []
  const message = inboxMessages.find((item) => item.id === messageId)
  const extraction = message && parseMaritimeMessage(message.rawBody)
  return <Card title="Actions issues des messages">
    {tasks.length ? <ul>{tasks.map((task) => <li key={task.id}>
      <strong>{task.label}</strong> · {task.assignee} · échéance {dakarTime(task.due)} à Dakar · {task.done ? 'Terminée' : new Date(task.due).getTime() < Date.now() ? 'En retard' : 'À traiter'}
      <div>Message {task.source}{' '}{editable && !task.done &&
        <button className="btn btn-sm btn-secondary" onClick={() => act({ type: 'terminerTache', id: task.id })}>Terminer l’action</button>}</div>
    </li>)}</ul> : <p>Aucune action attribuée sur cette escale.</p>}
    {editable && <Form submit={(data) => {
      if (!message) return false
      const saved = act({ type: 'creerTache', task: {
        id: uid('ACT'), source: message.id, label: text(data, 'label').trim(),
        assignee: text(data, 'assignee'), due: `${text(data, 'due')}:00Z`
      } })
      if (saved) setMessageId('')
      return saved
    }}>
      <label>Message à examiner <select value={messageId} onChange={(event) => setMessageId(event.target.value)} required>
        <option value="">Sélectionner un message</option>
        {inboxMessages.filter((item) => !tasks.some((task) => task.source === item.id)).map((item) =>
          <option key={item.id} value={item.id}>{item.subject}</option>)}
      </select></label>
      {message && extraction && <>
        <p>{extraction.summary}</p>
        <details><summary>Voir le message source</summary><p style={{ whiteSpace: 'pre-wrap' }}>{message.rawBody}</p></details>
        <label>Action à réaliser <input key={message.id} name="label" defaultValue={message.subject} required maxLength={180} /></label>
        <label>Responsable <select name="assignee" required>
          <option value="">Choisir un responsable</option>
          {users.filter((user) => user.role === 'consignation' || user.role === 'admin').map((user) => <option key={user.id}>{user.name}</option>)}
        </select></label>
        <label>Échéance à Dakar <input type="datetime-local" name="due" required /></label>
        <div><button className="btn btn-primary">Attribuer l’action à cette escale</button></div>
      </>}
    </Form>}
  </Card>
}

export function Claims({ call, act }: { call: PortCall; act: Act }) {
  const [error, setError] = useState('')
  const claims = dossierEscale(call).claims ?? []
  const receipts = [...new Set([
    ...call.items.flatMap((item) => item.receiptRef ? [item.receiptRef] : []),
    ...dossierEscale(call).services.flatMap((service) => [service.proof, service.supplierRef].filter((value): value is string => !!value))
  ])]
  return <Card title="Dossiers de contestation">
    {claims.length > 0 && <ul>{claims.map((claim) => <li key={claim.id}>
      <Link to={`/escale-pilote/${encodeURIComponent(call.id)}/contestation/${encodeURIComponent(claim.id)}`}>{claim.subject} · Ouvrir le dossier FR / EN</Link>
    </li>)}</ul>}
    {call.sof.length ? <Form submit={async (data) => {
      setError('')
      const files = data.getAll('attachment').filter((file): file is File => file instanceof File && !!file.name)
      const eventIds = data.getAll('event').map(String)
      if (!eventIds.length || files.length > 3 || files.reduce((total, file) => total + file.size, 0) > 500000 ||
        files.some((file) => !['application/pdf', 'image/png', 'image/jpeg'].includes(file.type))) {
        setError('Sélectionnez un événement. Les pièces PDF, PNG et JPEG sont limitées à trois fichiers et 500 ko au total.')
        return false
      }
      try {
        const attachments = await Promise.all(files.map(readAttachment))
        return act({
          type: 'contestation', id: uid('CLM'), subject: text(data, 'subject'), eventIds,
          references: [...data.getAll('reference').map(String), ...text(data, 'additional').split('\n')], attachments
        })
      } catch {
        setError('Les pièces n’ont pas pu être enregistrées dans le navigateur.')
        return false
      }
    }}>
      <label>Objet de la contestation <input name="subject" required maxLength={180} /></label>
      <fieldset><legend>Événements du Statement of Facts</legend>
        {call.sof.map((event) => <div key={event.id}><label><input type="checkbox" name="event" value={event.id} /> {dateTimeFr(event.time)} · {event.label}</label></div>)}
      </fieldset>
      {receipts.length > 0 && <fieldset><legend>Justificatifs à référencer</legend>
        {receipts.map((receipt) => <div key={receipt}><label><input type="checkbox" name="reference" value={receipt} /> {receipt}</label></div>)}
      </fieldset>}
      <label>Autres références de pièces, une par ligne <textarea name="additional" rows={2} maxLength={800} /></label>
      <label>Joindre des pièces (PDF, PNG ou JPEG, 500 ko au total) <input name="attachment" type="file" accept="application/pdf,image/png,image/jpeg" multiple /></label>
      {error && <p role="alert">{error}</p>}
      <div><button className="btn btn-primary">Préparer le dossier</button></div>
    </Form> : <p>Ajoutez un événement dans le SOF pour préparer un dossier.</p>}
  </Card>
}

function readAttachment(file: File): Promise<ClaimAttachment> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve({ name: file.name, url: String(reader.result) })
    reader.onerror = reject
    reader.readAsDataURL(file)
  })
}
