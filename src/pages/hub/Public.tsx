import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import { Globe, Shield, Send, Map as MapIcon, Database, ArrowRight, CheckCircle2, XCircle, Search, Download } from 'lucide-react'
import { useStore } from '../../store'
import { Badge, Card, Field, Tabs, useForm } from '../../components/ui'
import { MapView, STATUS_COLORS } from '../../components/MapView'
import { CopilotFlottant } from '../../components/CopilotFlottant'
import { downloadCsv, today } from '../../lib/format'
import { computeCarbonFootprint } from '../../lib/innovations'

const MODULES_PUBLICS = [
  { id: 'tracking', titre: 'Suivi BL / LTA / Escale', desc: 'Suivre votre conteneur ECU, lettre de transport ou navire en temps réel.', icon: <Search size={24} />, couleur: '#0B4F6C' },
  { id: 'rfq', titre: 'Demande de cotation (RFQ)', desc: 'Avitaillement IMPA, consignation, transit ORBUS ou fret aérien.', icon: <Send size={24} />, couleur: '#20BF9F' },
  { id: 'ports', titre: 'Carte des ports & agences', desc: 'Dakar Môle 10, Base SSB, Sendou, AIBD, Ziguinchor et Saint-Louis.', icon: <MapIcon size={24} />, couleur: '#1a6f8f' },
  { id: 'verifier', titre: 'Vérifier un document', desc: 'Contrôler l’empreinte SHA-256 d’un FDA, e-BDN ou acte signé DG.', icon: <Shield size={24} />, couleur: '#7c3aed' },
  { id: 'opendata', titre: 'Agréments & Open Data', desc: 'Certifications ISO 9001/14001/45001, ISSA SN 0003 et exports.', icon: <Database size={24} />, couleur: '#16a34a' }
]

export default function Public() {
  const s = useStore()
  const [tab, setTab] = useState('tracking')
  const [refInput, setRefInput] = useState('ECU-DKR-2026-8841')
  const [hashInput, setHashInput] = useState(s.audit[0]?.hash || '')
  const { v: rfqForm, bind, reset } = useForm({
    serviceType: 'Shipchandling',
    companyName: '',
    contactName: '',
    email: '',
    phone: '',
    port: 'Dakar (Môle 10)',
    details: ''
  })

  const matchedDossiers = s.transitDossiers.filter((d) =>
    `${d.id} ${d.containerOrLta} ${d.orbusRef}`.toLowerCase().includes(refInput.trim().toLowerCase())
  )
  const matchedCalls = s.portCalls.filter((c) =>
    `${c.id} ${c.vesselName}`.toLowerCase().includes(refInput.trim().toLowerCase())
  )

  const hTrim = hashInput.trim().toLowerCase()
  const verifiedAudit = hTrim ? s.audit.find((a) => a.hash.toLowerCase() === hTrim) : undefined
  const verifiedCall = hTrim ? s.portCalls.find((c) => c.hash.toLowerCase() === hTrim) : undefined
  const verifiedParapheur = hTrim ? s.parapheur.find((p) => (p.hash || '').toLowerCase() === hTrim) : undefined
  const verifiedQuote = hTrim ? s.shipQuotes.find((q) => q.hash.toLowerCase() === hTrim) : undefined
  const verifiedTransit = hTrim ? s.transitDossiers.find((d) => d.hash.toLowerCase() === hTrim) : undefined
  const verifiedKyv = hTrim ? s.aisVessels.find((v) => (v.kyvCertificateHash || '').toLowerCase() === hTrim) : undefined
  const matchVerified = verifiedAudit || verifiedCall || verifiedParapheur || verifiedQuote || verifiedTransit || verifiedKyv

  const submitRfq = (e: React.FormEvent) => {
    e.preventDefault()
    const id = `RFQ-2026-${101 + s.rfqs.length}`
    s.add('rfqs', {
      id,
      serviceType: rfqForm.serviceType as any,
      companyName: rfqForm.companyName,
      contactName: rfqForm.contactName,
      email: rfqForm.email,
      phone: rfqForm.phone,
      port: rfqForm.port,
      details: rfqForm.details,
      estimatedValue: 0,
      status: 'nouveau',
      createdAt: today()
    }, `RFQ publique ${id}`)
    s.notify('all', `Nouvelle demande de cotation ${id} (${rfqForm.companyName})`, '/rfqs')
    s.setToast(`Demande ${id} enregistrée !`)
    reset()
  }

  return (
    <div className="panorama">
      <div className="bandeau-confidentiel">
        <Globe size={12} />
        <span>Portail Public MyMaritalia — Accès libre sans compte (Suivi expéditions, Smart RFQ &amp; Vérification SHA-256).</span>
      </div>
      <header className="pano-nav">
        <Link to="/" className="brand">
          <div className="mark">MG</div>
          <div><b>Maritalia Digital</b><span>Portail Public &amp; Tracking</span></div>
        </Link>
        <div className="row" style={{ gap: 8 }}>
          <Link to="/" className="btn btn-secondary btn-sm">Accueil panorama</Link>
          <Link to="/connexion" className="btn btn-sm">Se connecter <ArrowRight size={14} /></Link>
        </div>
      </header>

      <main className="pano-corps">
        <div className="page-hero">
          <div style={{ minWidth: 0, flex: 1 }}>
            <h1>Portail Public Maritalia Group SA</h1>
            <p>Suivez vos connaissements (BL / ECU Worldwide), lettres de transport aérien (AIBD) ou escales au Port de Dakar, soumettez une demande de cotation ou vérifiez l’authenticité d’un document.</p>
          </div>
        </div>

        <div className="pf-grid" style={{ marginBottom: 24 }}>
          {MODULES_PUBLICS.map((m) => (
            <button
              key={m.id}
              className="pc"
              style={{ ['--pc' as string]: m.couleur, textAlign: 'left', cursor: 'pointer', borderColor: tab === m.id ? m.couleur : undefined }}
              onClick={() => setTab(m.id)}
            >
              <span className="pc-ic">{m.icon}</span>
              <h3>{m.titre}</h3>
              <p>{m.desc}</p>
              <span className="pc-go">Ouvrir <ArrowRight size={14} /></span>
            </button>
          ))}
        </div>

        <Tabs
          tabs={[
            { id: 'tracking', label: 'Suivi BL / LTA / Escale' },
            { id: 'rfq', label: 'Demande de cotation (Smart RFQ)' },
            { id: 'ports', label: 'Carte des implantations' },
            { id: 'verifier', label: 'Vérifier empreinte SHA-256' },
            { id: 'opendata', label: 'Agréments & Open Data' }
          ]}
          active={tab}
          onChange={setTab}
        />

        {tab === 'tracking' && (
          <Card title="Tracking en direct" sub="Essayez : ECU-DKR-2026-8841, MAR-AIR-2026-3109 ou ESC-DKR-26-041">
            <div className="row mb" style={{ gap: 8 }}>
              <input className="search" style={{ flex: 1 }} value={refInput} onChange={(e) => setRefInput(e.target.value)} placeholder="N° de BL, LTA, ORBUS ou Escale…" />
              {['ECU-DKR-2026-8841', 'MAR-AIR-2026-3109', 'ESC-DKR-26-041'].map((chip) => (
                <button key={chip} className="btn btn-xs btn-secondary" onClick={() => setRefInput(chip)}>{chip}</button>
              ))}
            </div>
            <div style={{ display: 'grid', gap: 12 }}>
              {matchedDossiers.map((d) => {
                const carbon = computeCarbonFootprint(d)
                return (
                  <div key={d.id} className="card" style={{ borderLeft: '4px solid var(--ocean)' }}>
                    <div className="row between">
                      <div>
                        <div className="small bold" style={{ color: 'var(--ocean)' }}>{d.mode} · {d.orbusRef}</div>
                        <b>{d.id}</b> · <span className="muted">{d.origin} → {d.destination}</span>
                      </div>
                      <div className="row" style={{ gap: 6 }}>
                        {d.eblStatus && <span className="badge badge-ocean">{d.eblStatus}</span>}
                        <span className="badge badge-green">{carbon.kgCo2e} kg CO₂e</span>
                        <Badge s={d.paymentStatus}>{d.badStatus}</Badge>
                      </div>
                    </div>
                    <div className="stepper mt">
                      {['Manifesté', 'En douane ORBUS', 'BAD Émis', 'En livraison', 'Livré'].map((st, idx) => {
                        const curr = ['Manifesté', 'En douane ORBUS', 'BAD Émis', 'En livraison', 'Livré'].indexOf(d.stage)
                        return <div key={st} className={`step ${idx < curr ? 'done' : idx === curr ? 'active' : ''}`} data-n={idx + 1}>{st}</div>
                      })}
                    </div>
                  </div>
                )
              })}
              {matchedCalls.map((c) => (
                <div key={c.id} className="card" style={{ borderLeft: '4px solid var(--lagoon)' }}>
                  <div className="row between">
                    <div>
                      <div className="small bold" style={{ color: 'var(--lagoon-dark)' }}>Escale Navire · {c.port} ({c.berth})</div>
                      <b>{c.vesselName}</b> ({c.id}) · ETA {c.eta} → ETD {c.etd}
                    </div>
                    <Badge s={c.status} />
                  </div>
                </div>
              ))}
            </div>
          </Card>
        )}

        {tab === 'rfq' && (
          <Card title="Demande de Cotation Rapide (Smart RFQ)" sub="Réponse rapide de nos équipes Môle 10 / Siège Avenue Hassan II">
            <form onSubmit={submitRfq} className="form-grid">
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
                  <option>Ziguinchor</option>
                  <option>Saint-Louis</option>
                </select>
              </Field>
              <Field label="Société / Armateur *"><input required {...bind('companyName')} /></Field>
              <Field label="Nom du contact *"><input required {...bind('contactName')} /></Field>
              <Field label="Email *"><input required type="email" {...bind('email')} /></Field>
              <Field label="Téléphone / WhatsApp"><input {...bind('phone')} /></Field>
              <Field label="Détails (liste IMPA, GRT escale, cubage LCL ECU) *" full>
                <textarea required {...bind('details')} />
              </Field>
              <div className="field full">
                <button className="btn" type="submit"><Send size={14} /> Envoyer la demande</button>
              </div>
            </form>
          </Card>
        )}

        {tab === 'ports' && (
          <Card title="Implantations Portuaires & Aéroportuaires au Sénégal">
            <MapView
              center={[14.685, -17.35]}
              zoom={9}
              points={s.ports.map((p) => ({
                id: p.id,
                lat: p.lat,
                lng: p.lng,
                color: STATUS_COLORS[p.status] || '#0B4F6C',
                label: `${p.name} (${p.code})`,
                popup: (
                  <div>
                    <b>{p.name}</b>
                    <div className="small muted">{p.type}</div>
                    <div className="small">{p.services.join(' · ')}</div>
                  </div>
                )
              }))}
            />
          </Card>
        )}

        {tab === 'verifier' && (
          <Card title="Vérification cryptographique d'un document Maritalia" sub="Saisissez l’empreinte SHA-256 affichée sur un FDA, un e-BDN ou un acte du Parapheur DG">
            <div className="row mb" style={{ gap: 8, flexWrap: 'wrap' }}>
              <input className="search mono" style={{ flex: 1, minWidth: 220 }} value={hashInput} onChange={(e) => setHashInput(e.target.value)} placeholder="Empreinte 16 caractères..." />
              <button className="btn btn-xs btn-secondary" onClick={() => setHashInput(s.audit[0]?.hash || '')}>Tester Journal Audit</button>
              <button className="btn btn-xs btn-secondary" onClick={() => setHashInput(s.shipQuotes[1]?.hash || '')}>Tester e-BDN</button>
              <button className="btn btn-xs btn-secondary" onClick={() => setHashInput(s.aisVessels[0]?.kyvCertificateHash || '')}>Tester Certificat KYV</button>
            </div>
            {matchVerified ? (
              <div className="notice notice-ok">
                <CheckCircle2 size={18} />
                <div>
                  <b>Document authentique vérifié au registre SHA-256</b>
                  <div className="small">Référence trouvée : <code>{hashInput}</code></div>
                </div>
              </div>
            ) : (
              <div className="notice notice-danger">
                <XCircle size={18} />
                <div>Aucune correspondance trouvée pour cette empreinte.</div>
              </div>
            )}
          </Card>
        )}

        {tab === 'opendata' && (
          <Card title="Agréments officiels & Données ouvertes" right={<button className="btn btn-sm btn-secondary" onClick={() => downloadCsv('maritalia_ports.csv', s.ports)}><Download size={14} /> Exporter CSV</button>}>
            <div className="grid grid-3">
              <div className="card"><b>Identité légale</b><div className="small muted">Maritalia Group SA • RCCM SN-DKR-1984-B-37 • 100 % capitaux sénégalais.</div></div>
              <div className="card"><b>Douane & NVOCC</b><div className="small muted">Commissionnaire agréé AGR-1999-099 • Représentant exclusif ECU Worldwide.</div></div>
              <div className="card"><b>Certifications ISO & ISSA</b><div className="small muted">ISO 9001:2015 • ISO 14001:2015 • ISO 45001:2018 • Membre ISSA SN 0003 & IMPA.</div></div>
            </div>
          </Card>
        )}
      </main>
      <CopilotFlottant />
    </div>
  )
}
