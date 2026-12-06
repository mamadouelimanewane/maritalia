import { Link, useParams } from 'react-router-dom'
import { Card, Page } from '../../components/ui'
import { dossierEscale } from '../../lib/escalePilote'
import { dateTimeFr } from '../../lib/format'
import { useStore } from '../../store'

export default function EscaleContestation() {
  const { escale, claim } = useParams()
  const call = useStore((s) => s.portCalls.find((item) => item.id === escale))
  const report = call && dossierEscale(call).claims?.find((item) => item.id === claim)
  if (!call || !report) return <Page title="Dossier introuvable"><Link to="/escale-pilote">Retour aux escales</Link></Page>

  return <Page title="Dossier de contestation / Claim file" actions={<div className="no-print actions">
    <Link className="btn btn-secondary" to={`/escale-pilote?escale=${encodeURIComponent(call.id)}`}>Retour à l’escale</Link>
    <button className="btn btn-primary" onClick={() => window.print()}>Imprimer ou enregistrer en PDF</button>
  </div>}>
    <Card title={report.subject}>
      <p>Référence / Reference {report.id}</p>
      <p>Navire / Vessel {call.vesselName} · {call.imo}</p>
      <p>Port et escale / Port and call {call.port} · {call.id}</p>
      <p>Préparé le / Prepared on {dateTimeFr(report.at)}</p>
    </Card>
    <Card title="Chronologie / Statement of Facts">
      <ol>{[...report.facts].sort((a, b) => a.time.localeCompare(b.time)).map((event, index) =>
        <li key={index}>{dateTimeFr(event.time)} · {event.label}</li>)}</ol>
    </Card>
    <Card title="Pièces référencées / Supporting references">
      {report.references.length ? <ul>{report.references.map((reference, index) => <li key={index}>{reference}</li>)}</ul> :
        <p>Aucune référence saisie / No supporting reference entered.</p>}
    </Card>
    {!!report.attachments?.length && <Card title="Pièces jointes / Attachments">
      <ul>{report.attachments.map((file, index) => <li key={index}>
        <a href={file.url} download={file.name}>{file.name}</a>
      </li>)}</ul>
    </Card>}
  </Page>
}
