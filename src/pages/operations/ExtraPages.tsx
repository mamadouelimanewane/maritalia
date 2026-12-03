import React, { useState } from 'react'
import { Store, GraduationCap, Compass, Send, CheckCircle2 } from 'lucide-react'
import { useStore } from '../../store'
import { Page, Card, Kpi, Badge, Field, Progress, useForm } from '../../components/ui'
import { MapView, STATUS_COLORS } from '../../components/MapView'
import { fcfa, today } from '../../lib/format'

export function CartePorts() {
  const ports = useStore((s) => s.ports)
  return (
    <Page title="Carte SIG des Implantations Maritalia" subtitle="Port Autonome de Dakar (Môle 10 & Base SSB), Sendou, AIBD, Ziguinchor et Saint-Louis.">
      <Card>
        <MapView
          center={[14.55, -16.85]}
          zoom={7}
          tall
          legend={[
            { label: 'Opérationnel', color: '#16a34a' },
            { label: 'Surveillance / Extension', color: '#d97706' }
          ]}
          points={ports.map((p) => ({
            id: p.id,
            lat: p.lat,
            lng: p.lng,
            color: STATUS_COLORS[p.status] || '#0B4F6C',
            radius: 10,
            label: `${p.name} (${p.code})`,
            popup: (
              <div>
                <b>{p.name}</b>
                <div className="small muted">{p.type} · {p.code}</div>
                <div className="small">{p.services.join(' · ')}</div>
              </div>
            )
          }))}
        />
      </Card>
    </Page>
  )
}

export function ContenuLocal() {
  const suppliers = useStore((s) => s.suppliers)
  const totalVol = suppliers.reduce((a, b) => a + b.annualVolumeFcfa, 0)
  return (
    <Page title="Fournisseurs Locaux & Contenu Local" subtitle="Écosystème de sous-traitants sénégalais qualifiés pour le shipchandling Môle 10 et la logistique offshore.">
      <div className="grid grid-3 mb">
        <Kpi label="Fournisseurs qualifiés" value={suppliers.length} color="#20BF9F" icon={<Store size={18} />} />
        <Kpi label="Conformes ISO" value={`${suppliers.filter((x) => x.isoCompliant).length} / ${suppliers.length}`} color="#16a34a" />
        <Kpi label="Volume annuel local" value={fcfa(totalVol, true)} color="#0B4F6C" />
      </div>
      <Card>
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Entreprise</th><th>Spécialité</th><th>Localisation</th><th>Note</th><th>Conformité ISO</th><th className="num">Volume annuel</th></tr></thead>
            <tbody>
              {suppliers.map((sup) => (
                <tr key={sup.id}>
                  <td className="bold">{sup.name}</td>
                  <td>{sup.specialty}</td>
                  <td>{sup.city}</td>
                  <td>⭐ {sup.rating}/5</td>
                  <td>{sup.isoCompliant ? <span className="badge badge-green">Conforme</span> : <span className="badge badge-amber">En audit</span>}</td>
                  <td className="num bold">{fcfa(sup.annualVolumeFcfa)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </Page>
  )
}

export function Academie() {
  const formations = useStore((s) => s.formations)
  return (
    <Page title="Académie Portuaire Maritalia" subtitle="Montée en compétences continue des équipes sur ORBUS INFINITY, IMPA/ISSA et sécurité ISO 45001.">
      <div className="grid grid-2">
        {formations.map((f) => {
          const rate = Math.round((f.certified / f.enrolled) * 100)
          return (
            <Card key={f.id} title={<><GraduationCap size={16} /> {f.title}</>} sub={`${f.domain} · ${f.durationHours}h`}>
              <div className="row between small mb">
                <span>Inscrits : <b>{f.enrolled}</b></span>
                <span>Certifiés : <b>{f.certified}</b></span>
              </div>
              <Progress value={rate} label />
            </Card>
          )
        })}
      </div>
    </Page>
  )
}

export function ClientPortal() {
  const s = useStore()
  const [refQ, setRefQ] = useState('ECU-DKR-2026-8841')
  const { v: form, bind, reset } = useForm({ serviceType: 'Shipchandling', port: 'Dakar (Môle 10)', details: '' })
  const matches = s.transitDossiers.filter((d) => `${d.id} ${d.containerOrLta}`.toLowerCase().includes(refQ.toLowerCase()))

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const id = `RFQ-2026-${101 + s.rfqs.length}`
    s.add('rfqs', {
      id,
      serviceType: form.serviceType as any,
      companyName: s.session?.org || 'Client Portail',
      contactName: s.session?.name || 'Contact',
      email: s.session?.email || '',
      phone: '',
      port: form.port,
      details: form.details,
      estimatedValue: 0,
      status: 'nouveau',
      createdAt: today()
    }, `RFQ client ${id}`)
    reset()
    s.setToast(`Demande ${id} envoyée aux équipes Maritalia !`)
  }

  return (
    <Page title="Espace Client, Armateur & Importateur" subtitle="Suivez vos expéditions ECU Worldwide / ORBUS et demandez une cotation Shipchandling ou Consignation en ligne.">
      <div className="grid grid-2" style={{ alignItems: 'start' }}>
        <Card title={<><Compass size={16} /> Suivi de mes dossiers BL / LTA</>}>
          <input className="search mb" style={{ width: '100%' }} value={refQ} onChange={(e) => setRefQ(e.target.value)} placeholder="Rechercher BL, LTA ou conteneur…" />
          <div style={{ display: 'grid', gap: 10 }}>
            {matches.map((d) => (
              <div key={d.id} className="card" style={{ padding: 14 }}>
                <div className="row between">
                  <b>{d.id} · {d.orbusRef}</b>
                  <Badge s={d.paymentStatus}>{d.stage}</Badge>
                </div>
                <div className="small muted">{d.origin} → {d.destination} · {d.badStatus}</div>
                <div className="small mt" style={{ color: 'var(--green)' }}><CheckCircle2 size={13} /> Suivi certifié Maritalia Group SA</div>
              </div>
            ))}
          </div>
        </Card>

        <Card title={<><Send size={16} /> Nouvelle demande de cotation</>}>
          <form onSubmit={submit} className="form-grid">
            <Field label="Service">
              <select {...bind('serviceType')}>
                <option>Shipchandling</option>
                <option>Consignation</option>
                <option>Transit LCL</option>
                <option>Fret Aérien</option>
              </select>
            </Field>
            <Field label="Port / Site">
              <select {...bind('port')}>
                <option>Dakar (Môle 10)</option>
                <option>Dakar (Base SSB)</option>
                <option>Sendou</option>
                <option>AIBD Cargo</option>
              </select>
            </Field>
            <Field label="Détails de la demande *" full>
              <textarea required {...bind('details')} placeholder="Liste IMPA, GRT du navire ou volume LCL…" />
            </Field>
            <div className="field full"><button className="btn" type="submit">Envoyer à Maritalia</button></div>
          </form>
        </Card>
      </div>
    </Page>
  )
}
