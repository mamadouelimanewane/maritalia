import { useState } from 'react'
import { Calculator } from 'lucide-react'
import { Page, Card, Kpi, Field } from '../../components/ui'
import { fcfa } from '../../lib/format'

export default function Simulateur() {
  const [grt, setGrt] = useState(3200)
  const [days, setDays] = useState(3)
  const [port, setPort] = useState('Dakar (Môle 10)')
  const [tugs, setTugs] = useState(2)
  const [crew, setCrew] = useState(8)

  const portCoef = port.includes('SSB') ? 1.15 : port.includes('Sendou') ? 1.1 : 1.0
  const droitsPad = Math.round(grt * 650 * days * 0.45 * portCoef)
  const pilotage = Math.round(grt * 460 * portCoef)
  const remorquage = tugs * 1350000
  const crewCost = crew * 95000
  const agencyFee = grt > 3000 ? 1200000 : 850000
  const totalPda = droitsPad + pilotage + remorquage + crewCost + agencyFee

  return (
    <Page
      title="Simulateur de Coûts & PDA d'Escale"
      subtitle="Estimez en 30 secondes un Proforma Disbursement Account (PDA) pour Dakar, Sendou, Ziguinchor ou Saint-Louis."
    >
      <div className="grid grid-2" style={{ alignItems: 'start' }}>
        <Card title={<><Calculator size={16} /> Paramètres de l'escale</>}>
          <div className="form-grid">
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
          </div>
        </Card>

        <Card title="Estimation Proforma (PDA)">
          <div className="grid grid-2 mb">
            <Kpi label="Total PDA estimé" value={fcfa(totalPda, true)} color="#0B4F6C" />
            <Kpi label="Honoraires agence" value={fcfa(agencyFee, true)} color="#20BF9F" />
          </div>
          <dl className="kv">
            <dt>Droits portuaires &amp; quai</dt><dd className="bold">{fcfa(droitsPad)}</dd>
            <dt>Pilotage entrée / sortie</dt><dd className="bold">{fcfa(pilotage)}</dd>
            <dt>Remorquage ({tugs} unité(s))</dt><dd className="bold">{fcfa(remorquage)}</dd>
            <dt>Crew Change ({crew} marins)</dt><dd className="bold">{fcfa(crewCost)}</dd>
            <dt>Honoraires Maritalia SA</dt><dd className="bold">{fcfa(agencyFee)}</dd>
          </dl>
        </Card>
      </div>
    </Page>
  )
}
