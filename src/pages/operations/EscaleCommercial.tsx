import { useState, type FormEvent, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Card, Page, Tabs } from '../../components/ui'
import { SERVICES_ESCALE, type CallRequest, type FleetContract, type ServiceKind } from '../../lib/escaleCommercial'
import { dossierEscale } from '../../lib/escalePilote'
import { fcfa } from '../../lib/format'
import { APP_CONFIG } from '../../lib/config'
import { useStore } from '../../store'

export const dakarDate = (iso: string) => new Date(iso).toLocaleString('fr-FR', {
  timeZone: 'UTC', dateStyle: 'short', timeStyle: 'short'
})
const field = (data: FormData, name: string) => String(data.get(name) ?? '')
const dakarInput = (data: FormData, name: string) => `${field(data, name)}:00Z`

function Form({ submit, children }: { submit: (data: FormData) => boolean; children: ReactNode }) {
  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    if (submit(new FormData(form))) form.reset()
  }
  return <form onSubmit={onSubmit} className="grid">{children}</form>
}

export default function EscaleCommercial() {
  const { session, callRequests, fleetContracts, agirCommercial } = useStore()
  const [tab, setTab] = useState('demandes')
  const [preset, setPreset] = useState<{ contract: FleetContract; imo: string }>()
  const client = session?.role === 'client'
  const operations = session?.role === 'consignation' || session?.role === 'admin'
  const requests = callRequests.filter((item) => !client || item.clientId === session.userId)
  const contracts = fleetContracts.filter((item) => !client || item.clientId === session.userId)

  return <Page title="Offres d’escale et contrats-cadres" subtitle="Demandez une escale à Dakar, réunissez les prestations dans une seule offre et créez le dossier après accord de l’armateur." hero>
    <p className="small muted">{APP_CONFIG.isDemo ? 'Démonstration locale. Les prix et disponibilités sont confirmés par les équipes sur la base des informations saisies.' : 'Les prix contractuels et disponibilités à Dakar sont validés par les équipes Consignation & Flotte.'}</p>
    <Tabs tabs={[{ id: 'demandes', label: 'Demandes et offres', count: requests.length }, { id: 'flotte', label: 'Flotte et contrats-cadres' }]} active={tab} onChange={setTab} />
    {tab === 'demandes' ? <div className="grid">
      {client && <RequestForm key={preset ? `${preset.contract.id}-${preset.imo}` : 'libre'} preset={preset} clearPreset={() => setPreset(undefined)} />}
      {requests.length === 0 && <Card title="Aucune demande d’escale"><p>Les demandes des armateurs et leurs offres apparaîtront ici.</p></Card>}
      {requests.map((request) => <RequestCard key={request.id} request={request} client={client} operations={operations} />)}
    </div> : <div className="grid">
      {contracts.length === 0 && <Card title="Aucun contrat-cadre"><p>Les tarifs et navires du client apparaîtront après l’enregistrement d’un contrat.</p></Card>}
      {contracts.map((contract) => <ContractCard key={contract.id} contract={contract}
        reuse={client ? (imo) => { setPreset({ contract, imo }); setTab('demandes') } : undefined} />)}
      {operations && <ContractForm save={(contract) => agirCommercial({ type: 'contract', contract })} />}
    </div>}
  </Page>
}

function RequestForm({ preset, clearPreset }: {
  preset?: { contract: FleetContract; imo: string }; clearPreset: () => void
}) {
  const save = useStore((state) => state.agirCommercial)
  const vessel = preset?.contract.vessels.find((item) => item.imo === preset.imo)
  return <Card title="Demander une escale à Dakar" sub={preset?.contract.name}>
    <Form submit={(data) => {
      const saved = save({
        type: 'request', vessel: vessel ?? { name: field(data, 'name'), imo: field(data, 'imo'), grt: Number(data.get('grt')) },
        eta: dakarInput(data, 'eta'), etd: dakarInput(data, 'etd'), contractId: preset?.contract.id,
        needs: data.getAll('service').map(String) as ServiceKind[], notes: field(data, 'notes')
      })
      if (saved && preset) clearPreset()
      return saved
    }}>
      {vessel ? <p>{vessel.name} · IMO {vessel.imo} · {vessel.grt} GT <button type="button" className="btn btn-secondary" onClick={clearPreset}>Saisir un autre navire</button></p> : <div className="grid grid-3">
        <label>Nom du navire <input name="name" required maxLength={100} /></label>
        <label>Numéro IMO <input name="imo" pattern="[0-9]{7}" inputMode="numeric" required /></label>
        <label>Jauge brute (GT) <input name="grt" type="number" min="1" step="1" required /></label>
      </div>}
      <div className="grid grid-2">
        <label>Arrivée prévue à Dakar <input name="eta" type="datetime-local" required /></label>
        <label>Départ prévu de Dakar <input name="etd" type="datetime-local" required /></label>
      </div>
      <fieldset><legend>Prestations à chiffrer</legend>
        {SERVICES_ESCALE.map((service) => <div key={service}><label>
          <input name="service" type="checkbox" value={service} defaultChecked={service === 'Consignation' || preset?.contract.rates[service] !== undefined} /> {service}
        </label></div>)}
      </fieldset>
      <label>Instructions à l’équipe <textarea name="notes" rows={3} maxLength={1000} placeholder="Quantités, contraintes d’équipage, référence d’une pièce et horaire limite" /></label>
      <div><button className="btn btn-primary">Déposer la demande</button></div>
    </Form>
  </Card>
}

function RequestCard({ request, client, operations }: { request: CallRequest; client: boolean; operations: boolean }) {
  const save = useStore((state) => state.agirCommercial)
  const navigate = useNavigate()
  const offer = request.offer
  const expired = !!offer && Date.parse(offer.validUntil) <= Date.now()
  const status = offer?.decision === 'accepted' ? 'Acceptée' : offer?.decision === 'declined' ? 'Refusée' :
    expired ? 'Offre expirée' : offer ? 'Offre soumise' : 'À chiffrer'
  return <Card title={`${request.vessel.name} · ${request.id}`} sub={`${request.owner} · ${status}`}>
    <p>Du {dakarDate(request.eta)} au {dakarDate(request.etd)} à Dakar · {request.needs.join(', ')}</p>
    {request.notes && <p>{request.notes}</p>}
    {offer && <>
      <ul>{offer.lines.map((line) => <li key={line.service}>{line.service} · {fcfa(line.amount)} · {line.availability}</li>)}</ul>
      <p><strong>Total {fcfa(offer.lines.reduce((total, line) => total + line.amount, 0))}</strong> · Valable jusqu’au {dakarDate(offer.validUntil)} à Dakar</p>
      {offer.callId && <Link className="btn btn-secondary" to={`/escale-pilote?escale=${encodeURIComponent(offer.callId)}`}>Ouvrir le dossier d’escale</Link>}
      {client && !offer.decision && !expired && <div className="actions">
        <button className="btn btn-primary" onClick={() => {
          if (!save({ type: 'accept', requestId: request.id })) return
          const id = useStore.getState().callRequests.find((item) => item.id === request.id)?.offer?.callId
          if (id) navigate(`/escale-pilote?escale=${encodeURIComponent(id)}`)
        }}>Accepter l’offre et ouvrir l’escale</button>
        <button className="btn btn-secondary" onClick={() => save({ type: 'decline', requestId: request.id })}>Refuser l’offre</button>
      </div>}
    </>}
    {operations && offer?.decision !== 'accepted' && Date.parse(request.eta) > Date.now() && <details>
      <summary>{offer ? 'Préparer une offre révisée' : 'Chiffrer l’offre groupée'}</summary>
      <Form submit={(data) => save({
        type: 'offer', requestId: request.id, validUntil: dakarInput(data, 'validity'),
        lines: request.needs.map((service, index) => ({
          service, amount: Number(field(data, `amount-${index}`)), availability: field(data, `availability-${index}`).trim()
        }))
      })}>
        {request.needs.map((service, index) => {
          const previous = offer?.lines.find((line) => line.service === service)
          return <fieldset key={service}><legend>{service}</legend>
            <div className="grid grid-2">
              <label>Prix {service} en FCFA <input name={`amount-${index}`} type="number" required min="0" step="1" defaultValue={previous?.amount ?? request.quotedRates?.[service]} /></label>
              <label>Disponibilité {service} <input name={`availability-${index}`} required maxLength={160} defaultValue={previous?.availability} placeholder="Créneau confirmé et éventuelles conditions" /></label>
            </div>
          </fieldset>
        })}
        <label>Validité de l’offre à Dakar <input name="validity" type="datetime-local" required defaultValue={offer?.validUntil.slice(0, 16)} /></label>
        <div><button className="btn btn-primary">Soumettre l’offre à l’armateur</button></div>
      </Form>
    </details>}
  </Card>
}

function ContractCard({ contract, reuse }: { contract: FleetContract; reuse?: (imo: string) => void }) {
  const { callRequests, portCalls } = useStore()
  const calls = callRequests.filter((item) => item.contractId === contract.id && item.offer?.callId)
    .flatMap((item) => portCalls.filter((call) => call.id === item.offer?.callId))
  const closed = calls.flatMap((call) => {
    const record = dossierEscale(call)
    return record.closing ? [{ closing: record.closing, departedAt: record.departedAt, services: record.services }] : []
  })
  const elapsed = closed.flatMap(({ closing, departedAt }) => closing.sentAt && departedAt
    ? [(Date.parse(closing.sentAt) - Date.parse(departedAt)) / 3600000] : [])
  const variance = closed.reduce((sum, item) => sum + item.closing.actual - item.closing.budget, 0)
  const delivered = closed.reduce((sum, item) => sum + item.services.filter((service) => service.status === 'livre').length, 0)
  const timed = calls.flatMap((call) => dossierEscale(call).services)
    .filter((service) => service.promisedAt && service.deliveredAt)
  const onTime = timed.filter((service) => Date.parse(service.deliveredAt!) <= Date.parse(service.promisedAt!)).length
  return <Card title={contract.name} sub={`Validité du ${contract.from} au ${contract.until}`}>
    <ul>{Object.entries(contract.rates).map(([service, rate]) => <li key={service}>{service} · {fcfa(rate)}</li>)}</ul>
    <p>{calls.length} escale(s) attribuée(s) · {closed.length} compte(s) final(aux) validé(s) · {delivered} prestation(s) livrée(s) sur les comptes validés</p>
    {closed.length > 0 && <p>Écart cumulé entre compte final et budget {fcfa(variance)}.</p>}
    {elapsed.length > 0 && <p>Délai moyen entre le départ et la remise du compte {(elapsed.reduce((sum, hours) => sum + hours, 0) / elapsed.length).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} h sur {elapsed.length} escale(s).</p>}
    {timed.length > 0 && <p>Livraisons à l’heure convenue {onTime} sur {timed.length} prestation(s) avec un horaire confirmé.</p>}
    <ul>{contract.vessels.map((vessel) => <li key={vessel.imo}>
      {vessel.name} · IMO {vessel.imo}{' '}
      {reuse && contract.until >= new Date().toISOString().slice(0, 10) && <button className="btn btn-sm btn-secondary" onClick={() => reuse(vessel.imo)}>Demander une escale pour {vessel.name}</button>}
    </li>)}</ul>
    {calls.length > 0 && <ul>{calls.map((call) => <li key={call.id}>
      <Link to={`/escale-pilote?escale=${encodeURIComponent(call.id)}`}>{call.id} · {call.vesselName} · {dakarDate(call.eta)}</Link>
    </li>)}</ul>}
  </Card>
}

function ContractForm({ save }: { save: (contract: Omit<FleetContract, 'id'>) => boolean }) {
  const users = useStore((state) => state.users)
  const [count, setCount] = useState(1)
  return <Card title="Enregistrer un contrat-cadre">
    <Form submit={(data) => {
      const saved = save({
        clientId: field(data, 'client'), name: field(data, 'contract'), from: field(data, 'from'), until: field(data, 'until'),
        vessels: Array.from({ length: count }, (_, index) => ({
          name: field(data, `vessel-${index}`), imo: field(data, `imo-${index}`), grt: Number(data.get(`grt-${index}`))
        })),
        rates: Object.fromEntries(SERVICES_ESCALE.flatMap((service, index) => {
          const rate = field(data, `rate-${index}`)
          return rate ? [[service, Number(rate)]] : []
        }))
      })
      if (saved) setCount(1)
      return saved
    }}>
      <label>Armateur <select name="client" required><option value="">Choisir un client</option>
        {users.filter((user) => user.role === 'client').map((user) => <option key={user.id} value={user.id}>{user.org}</option>)}
      </select></label>
      <label>Intitulé du contrat <input name="contract" required maxLength={120} /></label>
      <div className="grid grid-2">
        <label>Début de validité <input name="from" type="date" required /></label>
        <label>Fin de validité <input name="until" type="date" required /></label>
      </div>
      {Array.from({ length: count }, (_, index) => <fieldset key={index}><legend>Navire {index + 1}</legend>
        <div className="grid grid-3">
          <label>Nom <input name={`vessel-${index}`} required maxLength={100} /></label>
          <label>IMO <input name={`imo-${index}`} inputMode="numeric" pattern="[0-9]{7}" required /></label>
          <label>Jauge brute (GT) <input name={`grt-${index}`} type="number" min="1" step="1" required /></label>
        </div>
      </fieldset>)}
      <div className="actions">
        {count < 12 && <button type="button" className="btn btn-secondary" onClick={() => setCount(count + 1)}>Ajouter un navire</button>}
        {count > 1 && <button type="button" className="btn btn-secondary" onClick={() => setCount(count - 1)}>Retirer le dernier navire</button>}
      </div>
      <fieldset><legend>Tarifs négociés en FCFA</legend>
        <div className="grid grid-2">{SERVICES_ESCALE.map((service, index) => <label key={service}>{service}
          <input name={`rate-${index}`} type="number" min="0" step="1" placeholder="À chiffrer au cas par cas" />
        </label>)}</div>
      </fieldset>
      <div><button className="btn btn-primary">Enregistrer le contrat-cadre</button></div>
    </Form>
  </Card>
}
