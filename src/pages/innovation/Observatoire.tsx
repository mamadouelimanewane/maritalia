import { useState } from 'react'
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, PieChart, Pie, Cell, Legend } from 'recharts'
import { Download, TrendingUp, Wallet, Anchor, ShieldCheck } from 'lucide-react'
import { useStore } from '../../store'
import { Page, Card, Kpi } from '../../components/ui'
import { fcfa, downloadCsv, ANIM } from '../../lib/format'
import { computeKyvReport } from '../../lib/innovations'

const COLORS = ['#0B4F6C', '#20BF9F', '#F4B942', '#7c3aed']

export default function Observatoire() {
  const s = useStore()
  const [horizon, setHorizon] = useState<'courant' | 'annuel'>('courant')
  const coef = horizon === 'annuel' ? 12 : 1

  const consignationCa = s.portCalls.reduce((a, c) => a + c.items.reduce((x, y) => x + y.actualAmount, 0), 0) * coef
  const shipCa = s.shipQuotes.reduce((a, q) => a + q.totalSale, 0) * coef
  const shipCost = s.shipQuotes.reduce((a, q) => a + q.totalCost, 0) * coef
  const transitCa = s.transitDossiers.reduce((a, d) => a + d.amountDue, 0) * coef
  const totalCa = consignationCa + shipCa + transitCa

  const bfrEscales = s.portCalls
    .filter((c) => c.status !== 'clos')
    .reduce((a, c) => a + Math.max(0, c.items.reduce((x, y) => x + y.actualAmount, 0) - c.advanceReceived), 0)

  const branchData = [
    { name: 'Consignation', ca: Math.round(consignationCa / 1e6), margeFcfa: Math.round((consignationCa * 0.28) / 1e6), margePct: 28, bfr: bfrEscales },
    { name: 'ShipSupply', ca: Math.round(shipCa / 1e6), margeFcfa: Math.round((shipCa - shipCost) / 1e6), margePct: shipCa ? Math.round(((shipCa - shipCost) / shipCa) * 100) : 24, bfr: 0 },
    { name: 'Transit & ECU', ca: Math.round(transitCa / 1e6), margeFcfa: Math.round((transitCa * 0.31) / 1e6), margePct: 31, bfr: s.transitDossiers.filter((d) => d.paymentStatus === 'en_attente').reduce((a, b) => a + b.amountDue, 0) }
  ]

  const portShare = [
    { name: 'Dakar Môle 10 / SSB', value: 74 },
    { name: 'AIBD Cargo', value: 14 },
    { name: 'Sendou', value: 7 },
    { name: 'Ziguinchor / St-Louis', value: 5 }
  ]

  const kyvSafe = s.aisVessels.filter((v) => computeKyvReport(v).usdBankSafe).length
  const totalMargeFcfa = branchData.reduce((a, b) => a + b.margeFcfa, 0) * 1e6

  return (
    <Page
      title="Observatoire & Reporting Exécutif (P&L / BFR)"
      subtitle="Indicateurs consolidés par branche (Consignation, Shipchandling, Transit/ECU Worldwide), marges nettes, trésorerie immobilisée et conformité KYV."
      actions={
        <div className="row" style={{ gap: 8 }}>
          <select value={horizon} onChange={(e) => setHorizon(e.target.value as any)} style={{ padding: '7px 10px', borderRadius: 8, border: '1px solid var(--border)' }}>
            <option value="courant">Portefeuille actif (Temps réel)</option>
            <option value="annuel">Projection annuelle (x12)</option>
          </select>
          <button className="btn btn-sm btn-secondary" onClick={() => downloadCsv('maritalia_observatoire_pl.csv', branchData)}>
            <Download size={14} /> Exporter P&amp;L CSV
          </button>
        </div>
      }
    >
      <div className="grid grid-4 mb">
        <Kpi label="Volume d'affaires" value={fcfa(totalCa, true)} hint={`Marge estimée : ${fcfa(totalMargeFcfa, true)}`} color="#0B4F6C" icon={<TrendingUp size={18} />} />
        <Kpi label="BFR immobilisé (FDA)" value={fcfa(bfrEscales, true)} hint="Solde débours à recouvrer" color="#d97706" icon={<Wallet size={18} />} />
        <Kpi label="Escales & Navires KYV" value={`${s.portCalls.length} / ${kyvSafe} sûrs`} color="#20BF9F" icon={<Anchor size={18} />} />
        <Kpi label="Conformité Triple ISO" value="98 %" hint="Offshore Oil & Gas Ready" color="#16a34a" icon={<ShieldCheck size={18} />} />
      </div>

      <div className="grid grid-2 mb">
        <Card title="Volume d'affaires & Marge par pôle (M FCFA)">
          <div style={{ width: '100%', height: 280 }}>
            <ResponsiveContainer>
              <BarChart data={branchData}>
                <XAxis dataKey="name" />
                <YAxis />
                <Tooltip />
                <Legend />
                <Bar dataKey="ca" name="Volume (M FCFA)" fill="#0B4F6C" radius={[6, 6, 0, 0]} isAnimationActive={ANIM} />
                <Bar dataKey="margeFcfa" name="Marge brute (M FCFA)" fill="#20BF9F" radius={[6, 6, 0, 0]} isAnimationActive={ANIM} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card title="Répartition géographique des opérations (%)">
          <div style={{ width: '100%', height: 280 }}>
            <ResponsiveContainer>
              <PieChart>
                <Pie data={portShare} dataKey="value" nameKey="name" outerRadius={95} label isAnimationActive={ANIM}>
                  {portShare.map((entry, idx) => (
                    <Cell key={entry.name} fill={COLORS[idx % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      <Card title="Compte de Résultat Analytique par Pôle (Direction Générale)">
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr><th>Pôle opérationnel</th><th className="num">Volume d'affaires</th><th className="num">Marge brute</th><th className="num">Taux marge</th><th className="num">Créances / BFR à recouvrer</th></tr>
            </thead>
            <tbody>
              {branchData.map((b) => (
                <tr key={b.name}>
                  <td className="bold">{b.name}</td>
                  <td className="num bold">{fcfa(b.ca * 1e6)}</td>
                  <td className="num" style={{ color: 'var(--green)' }}>{fcfa(b.margeFcfa * 1e6)}</td>
                  <td className="num"><span className="badge badge-green">{b.margePct} %</span></td>
                  <td className="num" style={{ color: b.bfr > 0 ? '#d97706' : 'var(--muted)' }}>{fcfa(b.bfr)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </Page>
  )
}
