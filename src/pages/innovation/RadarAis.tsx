import { Radar, Send } from 'lucide-react'
import { useStore } from '../../store'
import { Page, Card, Kpi, Badge } from '../../components/ui'
import { MapView } from '../../components/MapView'
import { fcfa } from '../../lib/format'

export default function RadarAis() {
  const s = useStore()
  const prospects = s.aisVessels.filter((v) => !v.assignedAgent)
  const potential = prospects.reduce((a, b) => a + b.potentialFcfa, 0)

  const sendOffer = (id: string, name: string) => {
    s.update('aisVessels', id, { outreachStatus: 'offre_envoyee' }, `Prospection AIS ${name}`)
    s.setToast(`Offre agence & avitaillement envoyée à ${name} !`)
  }

  return (
    <Page
      title="Radar Commercial AIS — Approche Port de Dakar"
      subtitle="Détection proactive des navires de pêche, cargos et unités offshore approchant Dakar sans consignataire attribué."
    >
      <div className="grid grid-3 mb">
        <Kpi label="Navires surveillés" value={s.aisVessels.length} color="#0B4F6C" icon={<Radar size={18} />} />
        <Kpi label="Opportunités sans agent" value={prospects.length} color="#d97706" />
        <Kpi label="Potentiel commercial" value={fcfa(potential, true)} color="#16a34a" />
      </div>

      <Card title="Positionnement AIS Temps Réel (Approche Dakar & Môle 10)" className="mb">
        <MapView
          center={[14.55, -17.55]}
          zoom={9}
          legend={[
            { label: 'Opportunité sans agent', color: '#d97706' },
            { label: 'Client actif Maritalia', color: '#16a34a' },
            { label: 'Implantation Maritalia', color: '#0B4F6C' }
          ]}
          points={[
            ...s.aisVessels.map((v) => ({
              id: v.id,
              lat: v.lat,
              lng: v.lng,
              color: v.assignedAgent ? '#16a34a' : '#d97706',
              radius: 9,
              label: `${v.vesselName} (${v.distanceNm} NM)`,
              popup: (
                <div>
                  <b>{v.vesselName}</b> ({v.flag})
                  <div className="small">{v.vesselType} · ETA {v.etaDakar}</div>
                  <div className="small bold">Potentiel : {fcfa(v.potentialFcfa)}</div>
                </div>
              )
            })),
            ...s.ports.slice(0, 2).map((p) => ({
              id: p.id,
              lat: p.lat,
              lng: p.lng,
              color: '#0B4F6C',
              radius: 7,
              label: p.name
            }))
          ]}
        />
      </Card>

      <Card title="File de Prospection Maritime">
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr><th>Navire / MMSI</th><th>Pavillon &amp; Type</th><th>Distance / Vitesse</th><th>ETA Dakar</th><th>Agent actuel</th><th className="num">Potentiel</th><th>Action</th></tr>
            </thead>
            <tbody>
              {s.aisVessels.map((v) => (
                <tr key={v.id}>
                  <td><b>{v.vesselName}</b><div className="mono small muted">MMSI {v.mmsi} · Score {v.opportunityScore}/100</div></td>
                  <td>{v.flag} · {v.vesselType}</td>
                  <td>{v.distanceNm} NM · {v.speedKn} nds</td>
                  <td>{v.etaDakar}</td>
                  <td>{v.assignedAgent ? <span className="badge badge-green">{v.assignedAgent}</span> : <Badge s="a_prospecter">Aucun agent</Badge>}</td>
                  <td className="num bold">{fcfa(v.potentialFcfa)}</td>
                  <td>
                    {v.outreachStatus === 'a_prospecter' ? (
                      <button className="btn btn-xs" onClick={() => sendOffer(v.id, v.vesselName)}><Send size={12} /> Envoyer offre</button>
                    ) : (
                      <Badge s={v.outreachStatus} />
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </Page>
  )
}
