import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, PieChart, Pie, Cell } from 'recharts'
import { Download, TrendingUp, Wallet, Anchor, ShieldCheck } from 'lucide-react'
import { useStore } from '../../store'
import { Page, Card, Kpi } from '../../components/ui'
import { fcfa, downloadCsv, ANIM } from '../../lib/format'

const COLORS = ['#0B4F6C', '#20BF9F', '#F4B942', '#7c3aed']

export default function Observatoire() {
  const s = useStore()
  const consignationCa = s.portCalls.reduce((a, c) => a + c.items.reduce((x, y) => x + y.actualAmount, 0), 0)
  const shipCa = s.shipQuotes.reduce((a, q) => a + q.totalSale, 0)
  const transitCa = s.transitDossiers.reduce((a, d) => a + d.amountDue, 0)
  const totalCa = consignationCa + shipCa + transitCa

  const bfrEscales = s.portCalls
    .filter((c) => c.status !== 'clos')
    .reduce((a, c) => a + Math.max(0, c.items.reduce((x, y) => x + y.actualAmount, 0) - c.advanceReceived), 0)

  const branchData = [
    { name: 'Consignation', ca: Math.round(consignationCa / 1e6), marge: 28 },
    { name: 'ShipSupply', ca: Math.round(shipCa / 1e6), marge: 24 },
    { name: 'Transit & ECU', ca: Math.round(transitCa / 1e6), marge: 31 }
  ]

  const portShare = [
    { name: 'Dakar Môle 10 / SSB', value: 74 },
    { name: 'AIBD Cargo', value: 14 },
    { name: 'Sendou', value: 7 },
    { name: 'Ziguinchor / St-Louis', value: 5 }
  ]

  return (
    <Page
      title="Observatoire & Reporting Exécutif"
      subtitle="Indicateurs consolidés par branche (Consignation, Shipchandling, Transit/ECU Worldwide), trésorerie BFR et répartition par site."
      actions={
        <button className="btn btn-sm btn-secondary" onClick={() => downloadCsv('maritalia_observatoire.csv', branchData)}>
          <Download size={14} /> Exporter CSV
        </button>
      }
    >
      <div className="grid grid-4 mb">
        <Kpi label="Volume d'affaires actif" value={fcfa(totalCa, true)} color="#0B4F6C" icon={<TrendingUp size={18} />} />
        <Kpi label="BFR immobilisé (FDA)" value={fcfa(bfrEscales, true)} hint="Solde débours à recouvrer" color="#d97706" icon={<Wallet size={18} />} />
        <Kpi label="Escales suivies" value={s.portCalls.length} color="#20BF9F" icon={<Anchor size={18} />} />
        <Kpi label="Conformité Triple ISO" value="98 %" color="#16a34a" icon={<ShieldCheck size={18} />} />
      </div>

      <div className="grid grid-2">
        <Card title="Volume d'affaires par pôle (en M FCFA)">
          <div style={{ width: '100%', height: 280 }}>
            <ResponsiveContainer>
              <BarChart data={branchData}>
                <XAxis dataKey="name" />
                <YAxis />
                <Tooltip />
                <Bar dataKey="ca" name="Volume (M FCFA)" fill="#0B4F6C" radius={[6, 6, 0, 0]} isAnimationActive={ANIM} />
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
    </Page>
  )
}
