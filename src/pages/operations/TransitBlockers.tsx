import { Card } from '../../components/ui'
import { fcfa, uid } from '../../lib/format'
import { demurrageExposure } from '../../lib/transitBlockers'
import { useStore } from '../../store'

export default function TransitBlockers() {
  const { transitDossiers, users, session, agirBlocageTransit } = useStore()
  const editable = session?.role === 'transit' || session?.role === 'admin'
  const dossiers = transitDossiers.filter((item) => item.mode.startsWith('Maritime') &&
    (item.stage !== 'Livré' || item.blockers?.length))
  const queue = dossiers.flatMap((dossier) => (dossier.blockers ?? []).filter((item) => !item.resolvedAt).map((item) => ({ dossier, item })))
    .sort((a, b) => Date.parse(a.item.due) - Date.parse(b.item.due))

  return <div className="grid">
    <Card title="Blocages d’enlèvement à traiter" sub="Échéances en heure de Dakar. Le statut officiel reste celui du système portuaire.">
      {queue.length ? <ol>{queue.map(({ dossier, item }) => (
        <li key={item.id}>
          <a href={`#blocage-${dossier.id}`}>{dossier.id} · {item.reason}</a> · {item.owner} · {showTime(item.due)}
          {Date.parse(item.due) < Date.now() && ' · En retard'}
        </li>
      ))}</ol> : <p>Aucun blocage ouvert.</p>}
    </Card>
    {dossiers.map((dossier) => {
      const { rate, projectedTomorrow } = demurrageExposure(dossier)
      return <div key={dossier.id} id={`blocage-${dossier.id}`}>
        <Card title={`${dossier.id} · ${dossier.containerOrLta}`} sub={`${dossier.clientName} · ${dossier.stage} · ${dossier.badStatus}`}>
          {dossier.stage !== 'Livré' && <p>
            {Math.max(0, dossier.demurrageDaysLeft)} jour(s) de franchise restant(s) · {rate === undefined
              ? 'Tarif de surestaries indisponible'
              : `${fcfa(rate)} / jour · risque estimé à J+1 ${fcfa(projectedTomorrow ?? 0)}`}
          </p>}
          {(dossier.blockers ?? []).map((blocker) => <details key={blocker.id} open={!blocker.resolvedAt}>
            <summary>{blocker.resolvedAt ? 'Levé' : 'Ouvert'} · {blocker.reason}</summary>
            <p>{blocker.owner} · Échéance {showTime(blocker.due)} · Source {blocker.source}</p>
            {blocker.resolvedAt && <p>Levé le {showTime(blocker.resolvedAt)} · {blocker.resolution}</p>}
            {editable && !blocker.resolvedAt && <form className="actions" onSubmit={(event) => {
              event.preventDefault()
              const form = event.currentTarget
              const data = new FormData(form)
              if (agirBlocageTransit(dossier.id, { type: 'resoudre', id: blocker.id, resolution: String(data.get('resolution') ?? '') })) form.reset()
            }}>
              <label>Motif de levée <input name="resolution" maxLength={180} required /></label>
              <button className="btn btn-secondary">Lever le blocage</button>
            </form>}
          </details>)}
          {editable && dossier.stage !== 'Livré' && <details>
            <summary>Ajouter un blocage</summary>
            <form className="grid" onSubmit={(event) => {
              event.preventDefault()
              const form = event.currentTarget
              const data = new FormData(form)
              if (agirBlocageTransit(dossier.id, { type: 'ouvrir', blocker: {
                id: uid('BLQ'), reason: String(data.get('reason') ?? ''), owner: String(data.get('owner') ?? ''),
                due: `${data.get('due')}:00Z`, source: String(data.get('source') ?? '')
              } })) form.reset()
            }}>
              <label>Point bloquant <input name="reason" required maxLength={180} placeholder="Pièce manquante, BAD non reçu ou enlèvement à confirmer" /></label>
              <label>Responsable <select name="owner" required>
                <option value="">Sélectionner un responsable</option>
                {users.filter((user) => user.role === 'transit' || user.role === 'admin').map((user) => <option key={user.id}>{user.name}</option>)}
              </select></label>
              <label>Échéance à Dakar <input name="due" type="datetime-local" required /></label>
              <label>Source ou référence <input name="source" required maxLength={160} placeholder="Avis ORBUS, reçu du terminal ou référence client" /></label>
              <div><button className="btn btn-primary">Enregistrer le blocage</button></div>
            </form>
          </details>}
        </Card>
      </div>
    })}
  </div>
}

function showTime(date: string) {
  return new Date(date).toLocaleString('fr-FR', { timeZone: 'UTC', dateStyle: 'short', timeStyle: 'short' })
}
