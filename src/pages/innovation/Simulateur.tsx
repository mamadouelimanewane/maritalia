import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Calculator, Download, Anchor, ArrowRight } from 'lucide-react'
import { useStore } from '../../store'
import { Page, Card, Kpi, Field } from '../../components/ui'
import { downloadCsv, fcfa, hash, uid } from '../../lib/format'

const VESSEL_COEFS: Record<string, { coef: number; fee: number }> = {
  'Thonier Congélateur': { coef: 0.95, fee: 850000 },
  'Offshore Support (OSV / AHTS)': { coef: 1.25, fee: 1350000 },
  'Porte-Conteneurs Feeder': { coef: 1.12, fee: 1150000 },
  'Vraquier Minéralier': { coef: 1.08, fee: 1200000 }
}

export default function Simulateur() {
  const s = useStore()
  const nav = useNavigate()
  const [vesselName, setVesselName] = useState('MV Prospect Dakar')
  const [vesselType, setVesselType] = useState('Thonier Congélateur')
  const [grt, setGrt] = useState(3200)
  const [days, setDays] = useState(3)
  const [port, setPort] = useState('Dakar (Môle 10)')
  const [tugs, setTugs] = useState(2)
  const [crew, setCrew] = useState(8)
  const [marpolWaste, setMarpolWaste] = useState(true)
  const [freshWaterTons, setFreshWaterTons] = useState(40)

  const vSpec = VESSEL_COEFS[vesselType] || { coef: 1, fee: 950000 }
  const portCoef = port.includes('SSB') ? 1.15 : port.includes('Sendou') ? 1.1 : 1.0
  const droitsPad = Math.round(grt * 650 * days * 0.45 * portCoef * vSpec.coef)
  const pilotage = Math.round(grt * 460 * portCoef)
  const remorquage = tugs * 1350000
  const crewCost = crew * 95000
  const husbandryExtra = (marpolWaste ? 380000 : 0) + freshWaterTons * 4500
  const agencyFee = Math.max(vSpec.fee, grt > 5000 ? 1500000 : vSpec.fee)
  const totalPda = droitsPad + pilotage + remorquage + crewCost + husbandryExtra + agencyFee

  const exportCsv = () => {
    downloadCsv(`simulation_pda_${vesselName.replace(/\s+/g, '_')}.csv`, [
      { Rubrique: 'Droits portuaires & quai', Montant_FCFA: droitsPad },
      { Rubrique: 'Pilotage entrée / sortie', Montant_FCFA: pilotage },
      { Rubrique: `Remorquage (${tugs} unité(s))`, Montant_FCFA: remorquage },
      { Rubrique: `Crew Change (${crew} marins)`, Montant_FCFA: crewCost },
      { Rubrique: 'MARPOL & Eau douce', Montant_FCFA: husbandryExtra },
      { Rubrique: 'Honoraires Maritalia SA', Montant_FCFA: agencyFee },
      { Rubrique: 'TOTAL PROFORMA (PDA)', Montant_FCFA: totalPda }
    ])
    s.setToast('Estimation PDA exportée en CSV !')
  }

  const convertToPortCall = () => {
    if (!s.session || s.session.role === 'client') {
      nav('/interne/connexion?suite=%2Fescales')
      return
    }
    const id = `ESC-DKR-26-0${41 + s.portCalls.length}`
    s.add(
      'portCalls',
      {
        id,
        vesselName,
        flag: 'International',
        imo: '9620188',
        vesselType,
        grt,
        port: port.split(' ')[0],
        berth: port.includes('SSB') ? 'Base SSB' : 'Môle 10',
        eta: '2026-12-06 08:00',
        etd: '2026-12-09 18:00',
        owner: 'Armateur Simulation',
        clerk: 'Moustapha Mbodj',
        status: 'attendu',
        advanceReceived: 0,
        items: [
          { id: uid('IT'), category: 'Droits PAD', description: `Droits quai (${grt} GRT · ${days}j)`, pdaAmount: droitsPad, actualAmount: droitsPad, verified: false },
          { id: uid('IT'), category: 'Pilotage', description: `Pilotage ${port}`, pdaAmount: pilotage, actualAmount: pilotage, verified: false },
          ...(remorquage > 0 ? [{ id: uid('IT'), category: 'Remorquage' as const, description: `${tugs} remorqueur(s)`, pdaAmount: remorquage, actualAmount: remorquage, verified: false }] : []),
          ...(crewCost > 0 ? [{ id: uid('IT'), category: 'Crew Change' as const, description: `Relève ${crew} marins`, pdaAmount: crewCost, actualAmount: crewCost, verified: false }] : []),
          { id: uid('IT'), category: 'Honoraires Agence', description: 'Forfait consignation Maritalia SA', pdaAmount: agencyFee, actualAmount: agencyFee, receiptRef: `MAR-${id}`, verified: true }
        ],
        sof: [{ id: uid('S'), time: new Date().toISOString().slice(0, 16).replace('T', ' '), label: 'PDA créé depuis le Simulateur Maritalia', by: s.session.name }],
        hash: hash(`${id}|${vesselName}|${totalPda}`)
      },
      `Conversion simulateur → ${id}`
    )
    s.setToast(`Simulation convertie en dossier d'escale ${id} !`)
    nav('/escales')
  }

  return (
    <Page
      title="Simulateur Avancé de Coûts & PDA d'Escale"
      subtitle="Estimez en 30 secondes un Proforma Disbursement Account (PDA) complet (PAD, pilotage, MARPOL, Crew Change) et convertissez-le en escale officielle."
      actions={
        <div className="row" style={{ gap: 8 }}>
          <button className="btn btn-sm btn-secondary" onClick={exportCsv}><Download size={14} /> Exporter PDA CSV</button>
          <button className="btn btn-sm" onClick={convertToPortCall}><Anchor size={14} /> Ouvrir en E-Escale <ArrowRight size={14} /></button>
        </div>
      }
    >
      <div className="grid grid-2" style={{ alignItems: 'start' }}>
        <Card title={<><Calculator size={16} /> Paramètres techniques &amp; Husbandry</>}>
          <div className="form-grid">
            <Field label="Nom du navire" full>
              <input value={vesselName} onChange={(e) => setVesselName(e.target.value)} />
            </Field>
            <Field label="Type d'unité">
              <select value={vesselType} onChange={(e) => setVesselType(e.target.value)}>
                {Object.keys(VESSEL_COEFS).map((k) => <option key={k}>{k}</option>)}
              </select>
            </Field>
            <Field label="Port / Terminal">
              <select value={port} onChange={(e) => setPort(e.target.value)}>
                <option>Dakar (Môle 10)</option>
                <option>Dakar (Base SSB Offshore)</option>
                <option>Sendou</option>
                <option>Ziguinchor</option>
                <option>Saint-Louis</option>
              </select>
            </Field>
            <Field label={`Jauge Brute (GRT) : ${grt}`}>
              <input type="range" min={500} max={25000} step={250} value={grt} onChange={(e) => setGrt(Number(e.target.value))} />
            </Field>
            <Field label={`Durée à quai (jours) : ${days} j`}>
              <input type="range" min={1} max={14} value={days} onChange={(e) => setDays(Number(e.target.value))} />
            </Field>
            <Field label="Nombre de remorqueurs">
              <select value={tugs} onChange={(e) => setTugs(Number(e.target.value))}>
                <option value={0}>0 (Caboteur)</option>
                <option value={1}>1 remorqueur</option>
                <option value={2}>2 remorqueurs</option>
              </select>
            </Field>
            <Field label="Relève équipage (marins)">
              <input type="number" min={0} max={50} value={crew} onChange={(e) => setCrew(Number(e.target.value))} />
            </Field>
            <Field label={`Eau douce quai (${freshWaterTons} m³)`}>
              <input type="range" min={0} max={200} step={10} value={freshWaterTons} onChange={(e) => setFreshWaterTons(Number(e.target.value))} />
            </Field>
            <label className="row" style={{ gap: 8, alignItems: 'center', marginTop: 18 }}>
              <input type="checkbox" checked={marpolWaste} onChange={(e) => setMarpolWaste(e.target.checked)} />
              <span className="small bold">Certificat enlèvement déchets MARPOL</span>
            </label>
          </div>
        </Card>

        <Card title="Estimation Proforma (PDA) & Marge Agence">
          <div className="grid grid-2 mb">
            <Kpi label="Total PDA estimé" value={fcfa(totalPda, true)} color="#0B4F6C" />
            <Kpi label="Honoraires agence" value={fcfa(agencyFee, true)} hint={`${((agencyFee / totalPda) * 100).toFixed(1)} % du PDA`} color="#20BF9F" />
          </div>
          <dl className="kv">
            <dt>Droits portuaires &amp; quai</dt><dd className="bold">{fcfa(droitsPad)}</dd>
            <dt>Pilotage entrée / sortie</dt><dd className="bold">{fcfa(pilotage)}</dd>
            <dt>Remorquage ({tugs} unité(s))</dt><dd className="bold">{fcfa(remorquage)}</dd>
            <dt>Crew Change ({crew} marins)</dt><dd className="bold">{fcfa(crewCost)}</dd>
            <dt>MARPOL &amp; Eau douce ({freshWaterTons} m³)</dt><dd className="bold">{fcfa(husbandryExtra)}</dd>
            <dt>Honoraires Maritalia SA</dt><dd className="bold">{fcfa(agencyFee)}</dd>
          </dl>
        </Card>
      </div>
    </Page>
  )
}
