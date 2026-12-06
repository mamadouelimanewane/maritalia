import React, { useState } from 'react'
import { Store, GraduationCap, Compass, Send, CheckCircle2, Leaf, Download, ThermometerSnowflake } from 'lucide-react'
import { useStore } from '../../store'
import { Page, Card, Kpi, Badge, Field, Progress, useForm } from '../../components/ui'
import { MapView, STATUS_COLORS } from '../../components/MapView'
import { downloadCsv, fcfa, today } from '../../lib/format'
import { computeCarbonFootprint } from '../../lib/innovations'

export function CartePorts() {
  const s = useStore()
  const ports = s.ports
  return (
    <Page title="Carte SIG des Implantations Maritalia" subtitle="Port Autonome de Dakar (Môle 10 & Base SSB), Sendou, AIBD, Ziguinchor et Saint-Louis.">
      <Card className="mb">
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
      <Card title="Référentiel des Sites & Capacités Opérationnelles">
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Code</th><th>Implantation</th><th>Type</th><th>Services couverts</th><th>Statut</th></tr></thead>
            <tbody>
              {ports.map((p) => (
                <tr key={p.id}>
                  <td className="mono bold">{p.code}</td>
                  <td><b>{p.name}</b></td>
                  <td>{p.type}</td>
                  <td className="small">{p.services.join(' · ')}</td>
                  <td>
                    <button
                      className={`btn btn-xs ${p.status === 'actif' ? 'btn-lagoon' : 'btn-secondary'}`}
                      onClick={() => s.update('ports', p.id, { status: p.status === 'actif' ? 'surveillance' : 'actif' }, `Statut SIG ${p.code}`)}
                    >
                      {p.status === 'actif' ? 'Actif' : 'Surveillance'}
                    </button>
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

export function ContenuLocal() {
  const s = useStore()
  const suppliers = s.suppliers
  const [isoOnly, setIsoOnly] = useState(false)
  const { v: fSup, bind: bSup, reset: rSup } = useForm({ name: '', specialty: '', city: 'Dakar', annualVolumeFcfa: 45000000 })

  const totalVol = suppliers.reduce((a, b) => a + b.annualVolumeFcfa, 0)
  const isoVol = suppliers.filter((x) => x.isoCompliant).reduce((a, b) => a + b.annualVolumeFcfa, 0)
  const localContentRate = totalVol > 0 ? Math.round((isoVol / totalVol) * 100) : 0
  const list = isoOnly ? suppliers.filter((x) => x.isoCompliant) : suppliers

  const addSupplier = (e: React.FormEvent) => {
    e.preventDefault()
    const id = `SUP-${suppliers.length + 1}`
    s.add('suppliers', {
      id,
      name: fSup.name,
      specialty: fSup.specialty,
      city: fSup.city,
      isoCompliant: true,
      rating: 4.5,
      annualVolumeFcfa: Number(fSup.annualVolumeFcfa) || 45000000
    }, `Qualification fournisseur ${fSup.name}`)
    rSup()
    s.setToast(`Fournisseur sénégalais ${fSup.name} qualifié !`)
  }

  return (
    <Page
      title="Fournisseurs Locaux & Contenu Local (Loi Sénégal)"
      subtitle="Écosystème de sous-traitants sénégalais qualifiés pour le shipchandling Môle 10, le corridor Mali et les exigences Offshore Oil & Gas."
    >
      <div className="grid grid-3 mb">
        <Kpi label="Fournisseurs qualifiés" value={suppliers.length} color="#20BF9F" icon={<Store size={18} />} />
        <Kpi label="Part Contenu Local ISO" value={`${localContentRate} %`} hint={`${suppliers.filter((x) => x.isoCompliant).length} / ${suppliers.length} conformes`} color="#16a34a" />
        <Kpi label="Volume annuel local" value={fcfa(totalVol, true)} color="#0B4F6C" />
      </div>
      <div className="grid grid-2" style={{ gridTemplateColumns: '1.6fr 1fr', alignItems: 'start' }}>
        <Card
          title="Répertoire qualifié & Audits ISO"
          right={
            <label className="small row" style={{ gap: 6, cursor: 'pointer' }}>
              <input type="checkbox" checked={isoOnly} onChange={(e) => setIsoOnly(e.target.checked)} />
              Conformes ISO uniquement
            </label>
          }
        >
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Entreprise</th><th>Spécialité</th><th>Localisation</th><th>Note</th><th>Conformité ISO</th><th className="num">Volume annuel</th></tr></thead>
              <tbody>
                {list.map((sup) => (
                  <tr key={sup.id}>
                    <td className="bold">{sup.name}</td>
                    <td>{sup.specialty}</td>
                    <td>{sup.city}</td>
                    <td>⭐ {sup.rating}/5</td>
                    <td>
                      <button
                        className={`btn btn-xs ${sup.isoCompliant ? 'btn-lagoon' : 'btn-secondary'}`}
                        onClick={() => s.update('suppliers', sup.id, { isoCompliant: !sup.isoCompliant }, `Audit fournisseur ${sup.name}`)}
                      >
                        {sup.isoCompliant ? 'Conforme ISO' : 'En audit'}
                      </button>
                    </td>
                    <td className="num bold">{fcfa(sup.annualVolumeFcfa)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <Card title="Qualifier un fournisseur local">
          <form onSubmit={addSupplier} style={{ display: 'grid', gap: 10 }}>
            <Field label="Raison sociale *"><input required {...bSup('name')} placeholder="Ex: Dakar Froid Transport SARL" /></Field>
            <Field label="Spécialité *"><input required {...bSup('specialty')} placeholder="Ex: Avitaillement eau & vivres" /></Field>
            <Field label="Ville / Zone"><input {...bSup('city')} /></Field>
            <Field label="Volume annuel estimé (FCFA)"><input type="number" {...bSup('annualVolumeFcfa')} /></Field>
            <button type="submit" className="btn btn-sm">Enregistrer &amp; Certifier</button>
          </form>
        </Card>
      </div>
    </Page>
  )
}

export function Academie() {
  const s = useStore()
  const formations = s.formations
  return (
    <Page title="Académie Portuaire Maritalia" subtitle="Montée en compétences continue des équipes sur ORBUS INFINITY, IMPA/ISSA, KYV et sécurité ISO 45001.">
      <div className="grid grid-2">
        {formations.map((f) => {
          const rate = Math.min(100, Math.round((f.certified / f.enrolled) * 100))
          return (
            <Card
              key={f.id}
              title={<><GraduationCap size={16} /> {f.title}</>}
              sub={`${f.domain} · ${f.durationHours}h`}
              right={<span className="badge badge-ocean">{rate} % certifiés</span>}
            >
              <div className="row between small mb">
                <span>Inscrits : <b>{f.enrolled}</b></span>
                <span>Certifiés : <b>{f.certified}</b></span>
              </div>
              <Progress value={rate} label />
              <div className="row end mt" style={{ gap: 6 }}>
                <button
                  className="btn btn-xs btn-secondary"
                  onClick={() => {
                    s.update('formations', f.id, { enrolled: f.enrolled + 1 }, `Inscription ${f.id}`)
                    s.setToast(`Nouvel inscrit ajouté à « ${f.domain} »`)
                  }}
                >
                  +1 Inscrit
                </button>
                <button
                  className="btn btn-xs btn-lagoon"
                  disabled={f.certified >= f.enrolled}
                  onClick={() => {
                    s.update('formations', f.id, { certified: Math.min(f.enrolled, f.certified + 1) }, `Certification ${f.id}`)
                    s.setToast(`Certification délivrée sur « ${f.domain} » !`)
                  }}
                >
                  Certifier +1
                </button>
              </div>
            </Card>
          )
        })}
      </div>
    </Page>
  )
}

export function ClientPortal() {
  const s = useStore()
  const [refQ, setRefQ] = useState('')
  const [modeFilter, setModeFilter] = useState<string>('Tous')
  const { v: form, bind, reset } = useForm({ serviceType: 'Shipchandling', port: 'Dakar (Môle 10)', details: '' })
  const matches = s.transitDossiers.filter((d) => {
    const okQ = !refQ.trim() || `${d.id} ${d.containerOrLta} ${d.orbusRef} ${d.destination}`.toLowerCase().includes(refQ.toLowerCase())
    const okMode = modeFilter === 'Tous' || d.mode === modeFilter
    return okQ && okMode
  })

  const carbonStats = matches.map((d) => ({ dossier: d, carbon: computeCarbonFootprint(d) }))
  const totalCo2Kg = carbonStats.reduce((a, b) => a + b.carbon.kgCo2e, 0)
  const totalSavedVsAir = carbonStats.reduce((a, b) => a + b.carbon.savedVsAirKg, 0)

  const exportCarbon = () => {
    downloadCsv(
      'maritalia-passeport-carbone-scope3.csv',
      carbonStats.map(({ dossier, carbon }) => ({
        Dossier: dossier.id,
        Mode: dossier.mode,
        Origine: dossier.origin,
        Destination: dossier.destination,
        eBL: dossier.eblStatus || 'Standard',
        CO2e_kg: carbon.kgCo2e,
        Economie_vs_Aerien_kg: carbon.savedVsAirKg,
        Conforme_CBAM: carbon.cbamReady ? 'OUI' : 'NON'
      }))
    )
    s.setToast('Passeport Carbone Scope 3 (GLEC / CBAM) exporté en CSV !')
  }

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
    <Page
      title="Tour de Contrôle Client & Passeport Carbone Scope 3"
      subtitle="Visibilité multimodale multi-transporteurs (CARGOES Flow / Flexport) : ETA prédictive, télémétrie IoT, DCSA eBL et bilan carbone CBAM/GLEC."
      actions={
        <button className="btn btn-sm btn-lagoon" onClick={exportCarbon}>
          <Download size={14} /> Exporter Passeport Carbone (CSV)
        </button>
      }
    >
      <div className="grid grid-3 mb">
        <Kpi label="Expéditions visibles" value={matches.length} hint="Maritime LCL/FCL, AIBD & Mali" color="#0B4F6C" icon={<Compass size={18} />} />
        <Kpi label="Empreinte Scope 3" value={`${(totalCo2Kg / 1000).toFixed(2)} tCO₂e`} hint="Calcul norme GLEC / seaexplorer" color="#16a34a" icon={<Leaf size={18} />} />
        <Kpi label="CO₂ évité vs aérien" value={`${(totalSavedVsAir / 1000).toFixed(2)} tCO₂e`} hint="Report modal maritime / corridor" color="#20BF9F" />
      </div>

      <div className="grid grid-2" style={{ alignItems: 'start' }}>
        <Card title={<><Compass size={16} /> Control Tower Multimodal (BL / LTA / IoT)</>}>
          <div className="row mb" style={{ gap: 8, flexWrap: 'wrap' }}>
            <input className="search" style={{ flex: 1, minWidth: 180 }} value={refQ} onChange={(e) => setRefQ(e.target.value)} placeholder="Rechercher BL, LTA ou conteneur…" />
            <select value={modeFilter} onChange={(e) => setModeFilter(e.target.value)} style={{ padding: '8px 10px', borderRadius: 8, border: '1px solid var(--border)' }}>
              <option value="Tous">Tous modes</option>
              <option value="Maritime LCL (ECU)">Maritime LCL (ECU)</option>
              <option value="Fret Aérien (AIBD)">Fret Aérien (AIBD)</option>
              <option value="Corridor Mali">Corridor Mali</option>
            </select>
          </div>
          <div style={{ display: 'grid', gap: 10 }}>
            {carbonStats.map(({ dossier: d, carbon }) => (
              <div key={d.id} className="card" style={{ padding: 14 }}>
                <div className="row between">
                  <b>{d.id} · {d.orbusRef}</b>
                  <Badge s={d.paymentStatus}>{d.stage}</Badge>
                </div>
                <div className="small muted">{d.mode} · {d.origin} → {d.destination}</div>
                <div className="row between small mt" style={{ flexWrap: 'wrap', gap: 6 }}>
                  <span style={{ color: 'var(--ocean)' }}>{d.predictiveEta || d.badStatus}</span>
                  <span className="badge badge-green"><Leaf size={11} /> {carbon.kgCo2e} kg CO₂e</span>
                </div>
                <div className="row between small mt" style={{ paddingTop: 6, borderTop: '1px solid var(--border)' }}>
                  <span className="muted"><ThermometerSnowflake size={12} /> IoT : {d.iotTemp || 'Standard'}</span>
                  <span style={{ color: 'var(--green)' }}><CheckCircle2 size={13} /> {d.eblStatus || 'Certifié'}</span>
                </div>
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
