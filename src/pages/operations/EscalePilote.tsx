import { useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Card, Kpi, Page } from '../../components/ui'
import type { PortCall } from '../../data/seed'
import { dossierEscale, resumeEscale, type EscaleAction, type EscaleService } from '../../lib/escalePilote'
import { dateTimeFr, downloadCsv, fcfa, uid } from '../../lib/format'
import { APP_CONFIG } from '../../lib/config'
import { useStore } from '../../store'
import { Claims, InboxTasks, Reconciliation, Schedule } from './EscaleActions'
import EscaleOptions from './EscaleOptions'

const STATUS = {
  soumis: 'En attente de l’armateur',
  accepte: 'Approuvé · à livrer',
  refuse: 'Refusé',
  livre: 'Livré · justificatif saisi'
}

export default function EscalePilote() {
  const { portCalls, session, agirEscale } = useStore()
  const [params] = useSearchParams()
  const [selected, setSelected] = useState(params.get('escale') ?? '')
  const calls = portCalls.filter((call) => session?.role !== 'client' || dossierEscale(call).clientId === session.userId)
  const call = calls.find((item) => item.id === selected) ?? calls[0]
  const open = calls.filter((item) => !dossierEscale(item).closing)
  const awaiting = open.reduce((summary, item) => {
    const { pending, unbilled, requestedOptions } = resumeEscale(item)
    return {
      pending: summary.pending + pending.length + requestedOptions.length,
      amount: summary.amount + unbilled.reduce((total, service) => total + Math.max(0, service.amount - (service.billedAmount ?? 0)), 0)
    }
  }, { pending: 0, amount: 0 })

  function act(action: EscaleAction) {
    return agirEscale(call.id, action)
  }

  return (
    <Page title="Maritalia Escale" subtitle="Devis complémentaires, accord armateur, preuve de livraison et compte final dans un même dossier."
      actions={<Link className="btn btn-secondary" to="/offres-escale">Offres d’escale et flotte</Link>} hero>
      <p className="small muted">{APP_CONFIG.isDemo ? 'Scénario de démonstration. Les profils partagent les données dans ce navigateur.' : 'Dossiers d’escale synchronisés entre la Consignation, la Direction Générale et l’Armateur.'}</p>
      {session?.role !== 'client' && (
        <div className="grid grid-3 mb">
          <Kpi label="Comptes finaux à valider" value={open.length} />
          <Kpi label="Prestations en attente d’accord ou de livraison" value={awaiting.pending} />
          <Kpi label="Prestations livrées à inclure au compte final" value={fcfa(awaiting.amount)} />
        </div>
      )}
      {calls.length > 0 ? (
        <>
          <div className="field" style={{ maxWidth: 520, marginTop: 12 }}>
            <label htmlFor="escale-pilote">Dossier d’escale</label>
            <select id="escale-pilote" value={call.id} onChange={(event) => setSelected(event.target.value)}>
              {calls.map((item) => {
                const resume = resumeEscale(item)
                const blockers = resume.pending.length + resume.missing.length + resume.unbilled.length + resume.requestedOptions.length
                const status = dossierEscale(item).closing ? 'Compte validé' : blockers ? `${blockers} point(s) à traiter` : 'Compte ouvert'
                return <option key={item.id} value={item.id}>{item.vesselName} · {item.id} · {status}</option>
              })}
            </select>
          </div>
          <EscaleDossier key={call.id} call={call} role={session?.role} act={act} />
        </>
      ) : <Card title="Aucune escale attribuée"><p>Les escales associées à votre compte apparaîtront ici.</p></Card>}
    </Page>
  )
}

function EscaleDossier({ call, role, act }: {
  call: PortCall
  role: string | undefined
  act: (action: EscaleAction) => boolean
}) {
  const dossier = dossierEscale(call)
  const resume = resumeEscale(call)
  const totals = dossier.closing ?? resume
  const operations = role === 'consignation' || role === 'admin'
  const finance = role === 'dg' || role === 'admin'
  const closed = !!dossier.closing
  const posted = call.items.filter((item) => item.actualAmount > 0)
  const lagHours = dossier.departedAt && dossier.closing?.sentAt
    ? (Date.parse(dossier.closing.sentAt) - Date.parse(dossier.departedAt)) / 3600000 : undefined

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    if (act({ type: 'soumettre', id: uid('SRV'), label: String(data.get('label')), amount: Number(data.get('amount')) })) form.reset()
  }

  function exportAccount() {
    if (!dossier.closing) return
    downloadCsv(`${call.id}-compte-final.csv`, [
      { Escale: call.id, Poste: 'Budget initial', FCFA: totals.budget },
      { Escale: call.id, Poste: 'Total des dépenses', FCFA: totals.actual },
      { Escale: call.id, Poste: 'Avance reçue', FCFA: totals.advance },
      { Escale: call.id, Poste: 'Solde', FCFA: totals.actual - totals.advance },
      ...resume.delivered.map((item) => ({ Escale: call.id, Poste: `Prestation ${item.id}`, FCFA: item.billedAmount ?? item.amount }))
    ])
  }

  return (
    <div className="grid" style={{ marginTop: 16 }}>
      <Card title={`${call.vesselName} · ${call.port}`} sub={call.owner}>
        <p>Arrivée prévue {dateTimeFr(call.eta)} · Départ prévu {dateTimeFr(call.etd)}</p>
        <ul>{call.sof.map((event) => <li key={event.id}>{dateTimeFr(event.time)} · {event.label}</li>)}</ul>
      </Card>
      <Schedule call={call} act={act} editable={operations && !closed} />
      <EscaleOptions call={call} act={act} operations={operations} client={role === 'client'} />
      <div className="grid grid-3">
        <Kpi label="Budget initial (PDA)" value={fcfa(totals.budget)} />
        <Kpi label={closed ? 'Compte final validé' : 'Dépenses enregistrées'} value={fcfa(totals.actual)} />
        <Kpi label="Solde après avance" value={fcfa(totals.actual - totals.advance)} />
      </div>
      <Card title="Prestations d’escale">
        {dossier.services.length === 0 && <p>Aucune prestation complémentaire. Pour jouer le scénario, proposez un devis de livraison urgente depuis le profil Consignation.</p>}
        {dossier.services.map((service) => <Service key={service.id} service={service} operations={operations && !closed} client={role === 'client' && !closed} act={act} />)}
        {operations && !closed && dossier.clientId && (
          <form className="grid" onSubmit={submit} style={{ marginTop: 16 }}>
            <label>Prestation à proposer <input name="label" required maxLength={160} placeholder="Livraison urgente d’une pièce à bord" /></label>
            <label>Montant du devis en FCFA <input name="amount" type="number" required min="1" step="1" /></label>
            <div><button className="btn btn-primary">Soumettre à l’armateur</button></div>
          </form>
        )}
        {operations && !dossier.clientId && <p>Le scénario avec accord armateur est activé pour le dossier MV Atlantic Tuna.</p>}
      </Card>
      {role !== 'client' && <>
        <Reconciliation call={call} act={act} finance={finance} operations={operations} />
        <InboxTasks call={call} act={act} editable={operations && !closed} />
        <Claims call={call} act={act} />
      </>}
      <Card title="Compte final">
        {role !== 'client' && posted.length > 0 && <p>Dépenses justifiées {posted.length - resume.missing.length} sur {posted.length}.</p>}
        {dossier.departedAt && <p>Départ réel {dateTimeFr(dossier.departedAt)}.</p>}
        {operations && !dossier.departedAt && <form className="actions" onSubmit={(event) => {
          event.preventDefault()
          const data = new FormData(event.currentTarget)
          act({ type: 'depart', time: `${data.get('depart')}:00Z` })
        }}>
          <label>Départ réel à Dakar <input name="depart" type="datetime-local" required /></label>
          <button className="btn btn-secondary">Enregistrer le départ</button>
        </form>}
        {dossier.closing ? (
          <>
            <p>Validé le {dateTimeFr(dossier.closing.at)}.</p>
            <button className="btn btn-secondary" onClick={exportAccount}>Exporter le récapitulatif CSV</button>
            {dossier.closing.sentAt && <p>Remis à l’armateur le {dateTimeFr(dossier.closing.sentAt)}.</p>}
            {lagHours !== undefined && <p>Délai départ → remise du compte {lagHours.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} h.</p>}
            {finance && !dossier.closing.sentAt && <button className="btn btn-secondary" onClick={() => act({ type: 'remiseCompte', time: new Date().toISOString() })}>
              Enregistrer la remise effectuée
            </button>}
          </>
        ) : (
          <>
            <p>{resume.pending.length} prestation(s) à décider ou à livrer · {resume.requestedOptions.length} option(s) en attente · {resume.missing.length} justificatif(s) à vérifier · {resume.unbilled.length} ligne(s) à rapprocher</p>
            {role !== 'client' && resume.missing.length > 0 && (
              <ul>{resume.missing.map((item) => <li key={item.id}>{item.description} · {item.receiptRef || 'Pièce manquante'}</li>)}</ul>
            )}
            {call.status !== 'clos' && <p>Le compte final peut être validé après la clôture opérationnelle dans E-Escale.</p>}
            {role !== 'client' && call.status !== 'clos' && <Link className="btn btn-secondary" to={`/escales?escale=${encodeURIComponent(call.id)}`}>Ouvrir E-Escale</Link>}
            {finance && (
              <button className="btn btn-primary" disabled={call.status !== 'clos' || !!(resume.pending.length || resume.missing.length || resume.unbilled.length || resume.requestedOptions.length)} onClick={() => act({ type: 'cloturer' })}>
                Valider le compte final
              </button>
            )}
          </>
        )}
      </Card>
      {dossier.history.length > 0 && <Card title="Historique du dossier">
        <ul>{dossier.history.map((event, index) => <li key={index}>{dateTimeFr(event.at)} · {event.actor} · {event.action}</li>)}</ul>
      </Card>}
    </div>
  )
}

function Service({ service, operations, client, act }: {
  service: EscaleService
  operations: boolean
  client: boolean
  act: (action: EscaleAction) => boolean
}) {
  return (
    <div style={{ marginBottom: 16 }}>
      <strong>{service.label} · {fcfa(service.amount)}</strong>
      <p>{STATUS[service.status]}{service.proof && ` · Référence ${service.proof}`}</p>
      {client && service.status === 'soumis' && (
        <div className="actions">
          <button className="btn btn-primary" onClick={() => act({ type: 'accepter', id: service.id })}>Approuver le devis</button>
          <button className="btn btn-secondary" onClick={() => act({ type: 'refuser', id: service.id })}>Refuser le devis</button>
        </div>
      )}
      {operations && service.status === 'accepte' && (
        <form className="actions" onSubmit={(event) => {
          event.preventDefault()
          const data = new FormData(event.currentTarget)
          act({ type: 'livrer', id: service.id, proof: String(data.get('proof') ?? '') })
        }}>
          {service.quoteId ? <Link to="/shipsupply">Ouvrir ShipSupply · {service.quoteId}</Link> :
            <label>Référence du bon de livraison <input name="proof" required maxLength={120} /></label>}
          <button className="btn btn-secondary">{service.quoteId ? 'Reprendre la livraison ShipSupply' : 'Enregistrer la livraison'}</button>
        </form>
      )}
    </div>
  )
}
