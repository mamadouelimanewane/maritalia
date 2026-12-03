import React, { useRef, useState } from 'react'
import { PackageCheck, Sparkles, PenTool, Plus, Trash2, AlertTriangle, CheckCircle2, ThermometerSnowflake, RefreshCw } from 'lucide-react'
import { useStore } from '../../store'
import { Page, Card, Badge, Modal } from '../../components/ui'
import { Qr, verifUrl } from '../../components/Qr'
import { fcfa, hash, today } from '../../lib/format'
import { evaluateQuoteFourWayMatch, getImpaRecommendations } from '../../lib/innovations'

export default function ShipSupply() {
  const s = useStore()
  const [vesselName, setVesselName] = useState('MV Mare Nostrum')
  const [port, setPort] = useState('Dakar (Môle 10)')
  const [lines, setLines] = useState<{ impaCode: string; qty: number }[]>([
    { impaCode: '001105', qty: 80 },
    { impaCode: '174101', qty: 3 }
  ])
  const [signingId, setSigningId] = useState<string | null>(null)
  const [captainName, setCaptainName] = useState('')
  const [tempDeliveredC, setTempDeliveredC] = useState('+2.2°C')
  const [sealNumber, setSealNumber] = useState('MAR-SL-90211')
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const drawing = useRef(false)

  const calc = () => {
    let cost = 0
    let sale = 0
    const resolved = lines.map((l) => {
      const it = s.impaCatalog.find((x) => x.impaCode === l.impaCode)
      const price = it ? it.unitPrice : 15000
      const ucost = it ? it.unitCost : 11000
      cost += ucost * l.qty
      sale += price * l.qty
      return { impaCode: l.impaCode, description: it?.name || l.impaCode, qty: l.qty, unitPrice: price, total: price * l.qty }
    })
    const margin = sale > 0 ? Number((((sale - cost) / sale) * 100).toFixed(1)) : 0
    return { cost, sale, margin, resolved }
  }

  const preview = calc()
  const recs = getImpaRecommendations(lines, s.impaCatalog)

  const applyRecommendation = (sourceCode: string, newCode: string) => {
    setLines((cur) => cur.map((l) => (l.impaCode === sourceCode ? { ...l, impaCode: newCode } : l)))
    s.setToast(`Substitution IMPA ${sourceCode} → ${newCode} appliquée (marge optimisée) !`)
  }

  const createQuote = (e: React.FormEvent) => {
    e.preventDefault()
    const id = `SHP-2026-${301 + s.shipQuotes.length}`
    s.add('shipQuotes', {
      id,
      vesselName,
      port,
      createdAt: today(),
      totalCost: preview.cost,
      totalSale: preview.sale,
      marginPct: preview.margin,
      status: 'devis',
      hash: hash(`${id}|${vesselName}|${preview.sale}`),
      lines: preview.resolved
    }, `Devis IMPA ${id}`)
    s.setToast(`Devis IMPA ${id} généré (${fcfa(preview.sale)} · Marge ${preview.margin}%)`)
  }

  const startDraw = (e: React.MouseEvent | React.TouchEvent) => {
    const c = canvasRef.current
    if (!c) return
    drawing.current = true
    const ctx = c.getContext('2d')!
    const rect = c.getBoundingClientRect()
    const cx = 'touches' in e ? e.touches[0].clientX : e.clientX
    const cy = 'touches' in e ? e.touches[0].clientY : e.clientY
    ctx.beginPath()
    ctx.moveTo(cx - rect.left, cy - rect.top)
  }

  const moveDraw = (e: React.MouseEvent | React.TouchEvent) => {
    if (!drawing.current || !canvasRef.current) return
    const c = canvasRef.current
    const ctx = c.getContext('2d')!
    const rect = c.getBoundingClientRect()
    const cx = 'touches' in e ? e.touches[0].clientX : e.clientX
    const cy = 'touches' in e ? e.touches[0].clientY : e.clientY
    ctx.lineWidth = 2.2
    ctx.lineCap = 'round'
    ctx.strokeStyle = '#073a50'
    ctx.lineTo(cx - rect.left, cy - rect.top)
    ctx.stroke()
  }

  const signEbdn = (e: React.FormEvent) => {
    e.preventDefault()
    if (!signingId || !captainName.trim()) return
    const q = s.shipQuotes.find((x) => x.id === signingId)
    const sig = canvasRef.current?.toDataURL() || 'SIGNED'
    s.update('shipQuotes', signingId, {
      status: 'livre',
      signedBy: captainName,
      signatureData: sig,
      tempDeliveredC,
      sealNumber,
      gpsCoords: port.includes('Rade') ? '14.6650° N, 17.4010° W' : '14.6825° N, 17.4285° W',
      coldChainOk: true,
      deliveredAt: new Date().toISOString().slice(0, 16).replace('T', ' ')
    }, `Signature e-BDN ${signingId}`)

    q?.lines.forEach((l) => {
      const cat = s.impaCatalog.find((c) => c.impaCode === l.impaCode)
      if (cat) s.update('impaCatalog', cat.id, (it) => ({ stockQty: Math.max(0, it.stockQty - l.qty) }))
    })
    s.setToast(`e-BDN ${signingId} signé à bord par ${captainName} ! Stocks Môle 10 mis à jour.`)
    setSigningId(null)
    setCaptainName('')
  }

  return (
    <Page
      title="Maritalia ShipSupply (IMPA / ISSA & e-BDN)"
      subtitle="Membre ISSA SN 0003 : chiffrage RFQ sur codes IMPA, surveillance chaîne du froid / Bonded Stores au Môle 10 et preuve de livraison tactile à bord."
    >
      <div className="grid grid-2 mb" style={{ alignItems: 'start' }}>
        <Card title={<><Sparkles size={16} /> Chiffrage Rapide RFQ (Référentiel IMPA)</>} right={<span className="badge badge-green">Marge : {preview.margin} %</span>}>
          <form onSubmit={createQuote}>
            <div className="form-grid mb">
              <div className="field"><label>Navire</label><input required value={vesselName} onChange={(e) => setVesselName(e.target.value)} /></div>
              <div className="field">
                <label>Port / Rade</label>
                <select value={port} onChange={(e) => setPort(e.target.value)}>
                  <option>Dakar (Môle 10)</option>
                  <option>Dakar (Rade)</option>
                  <option>Sendou</option>
                  <option>Ziguinchor</option>
                </select>
              </div>
            </div>
            <div style={{ display: 'grid', gap: 8 }}>
              {lines.map((l, idx) => (
                <div key={idx} className="row" style={{ gap: 6 }}>
                  <select
                    style={{ flex: 1, padding: 8, borderRadius: 8, border: '1px solid var(--border)' }}
                    value={l.impaCode}
                    onChange={(e) => {
                      const cp = [...lines]
                      cp[idx].impaCode = e.target.value
                      setLines(cp)
                    }}
                  >
                    {s.impaCatalog.map((c) => (
                      <option key={c.impaCode} value={c.impaCode}>[{c.impaCode}] {c.name} ({fcfa(c.unitPrice)}/{c.unit})</option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={1}
                    value={l.qty}
                    onChange={(e) => {
                      const cp = [...lines]
                      cp[idx].qty = Number(e.target.value)
                      setLines(cp)
                    }}
                    style={{ width: 76, padding: 8, borderRadius: 8, border: '1px solid var(--border)', textAlign: 'center' }}
                  />
                  <button type="button" className="btn btn-xs btn-secondary" onClick={() => setLines(lines.filter((_, i) => i !== idx))}>
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
            <div className="row between mt">
              <button type="button" className="btn btn-sm btn-secondary" onClick={() => setLines([...lines, { impaCode: s.impaCatalog[0].impaCode, qty: 10 }])}>
                <Plus size={14} /> Ajouter ligne IMPA
              </button>
              <div><span className="small muted">Total devis : </span><b>{fcfa(preview.sale)}</b></div>
            </div>
            {recs.length > 0 && (
              <div className="notice notice-ok mt" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 6 }}>
                <div className="small bold"><Sparkles size={13} /> Recommandations Marge &amp; Stock (Procureship IA) :</div>
                {recs.map((r) => (
                  <div key={r.sourceCode} className="row between small" style={{ gap: 8 }}>
                    <span>{r.reason}</span>
                    <button type="button" className="btn btn-xs btn-lagoon" onClick={() => applyRecommendation(r.sourceCode, r.suggestedItem.impaCode)}>
                      <RefreshCw size={11} /> Remplacer (+{r.marginGainPct}%)
                    </button>
                  </div>
                ))}
              </div>
            )}
            <button type="submit" className="btn mt" style={{ width: '100%', justifyContent: 'center' }}>
              <PackageCheck size={15} /> Générer &amp; Envoyer le Devis IMPA
            </button>
          </form>
        </Card>

        <Card title={<><PenTool size={16} /> Commandes &amp; e-BDN Infalsifiable (ZeroNorth / 4-Way Match)</>}>
          <div style={{ display: 'grid', gap: 10 }}>
            {s.shipQuotes.map((q) => {
              const fw = evaluateQuoteFourWayMatch(q)
              return (
                <div key={q.id} className="card" style={{ padding: 14 }}>
                  <div className="row between">
                    <div>
                      <div className="small bold" style={{ color: 'var(--ocean)' }}>{q.id} · {q.port}</div>
                      <b>{q.vesselName}</b> ({q.lines.length} lignes) · <b>{fcfa(q.totalSale)}</b> ({q.marginPct}%)
                    </div>
                    <div className="row" style={{ gap: 6 }}>
                      <span className={`badge ${fw.invoiceReady ? 'badge-green' : 'badge-ocean'}`}>4-Way {fw.score}/4</span>
                      <Badge s={q.status} />
                    </div>
                  </div>
                  {q.status !== 'livre' ? (
                    <button className="btn btn-sm btn-lagoon mt" onClick={() => setSigningId(q.id)}>
                      <PenTool size={14} /> Signer e-BDN + Télémétrie à bord
                    </button>
                  ) : (
                    <div className="row between mt">
                      <div className="small" style={{ color: 'var(--green)' }}>
                        <div><CheckCircle2 size={14} /> Signé par {q.signedBy} ({q.deliveredAt})</div>
                        <div className="small muted" style={{ marginTop: 2 }}>
                          <ThermometerSnowflake size={12} /> Froid : {q.tempDeliveredC || '+2.0°C'} · Scellé {q.sealNumber || 'MAR-SL'} · {q.gpsCoords || 'Môle 10'}
                        </div>
                      </div>
                      <Qr value={verifUrl(q.hash)} size={54} />
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </Card>
      </div>

      <Card title="Stocks Entrepôts Môle 10 (DLC, Chaîne du Froid & Bonded Stores)">
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Code IMPA</th>
                <th>Désignation</th>
                <th>Zone / Catégorie</th>
                <th>DLC</th>
                <th className="num">Prix vente</th>
                <th>Stock</th>
                <th>Ajuster</th>
              </tr>
            </thead>
            <tbody>
              {s.impaCatalog.map((it) => {
                const low = it.stockQty <= it.minStock
                return (
                  <tr key={it.id}>
                    <td className="mono bold">{it.impaCode}</td>
                    <td>
                      {it.name}
                      {it.bonded && <span className="badge badge-amber" style={{ marginLeft: 6 }}>BONDED</span>}
                    </td>
                    <td className="small muted">{it.category} · {it.storageZone}</td>
                    <td className="small">{it.expiryDate || '—'}</td>
                    <td className="num bold">{fcfa(it.unitPrice)}</td>
                    <td>
                      <span className={`badge ${low ? 'badge-red' : 'badge-green'}`}>
                        {low && <AlertTriangle size={12} />} {it.stockQty} {it.unit}
                      </span>
                    </td>
                    <td className="actions">
                      <button className="btn btn-xs btn-secondary" onClick={() => s.update('impaCatalog', it.id, (x) => ({ stockQty: Math.max(0, x.stockQty - 5) }))}>-5</button>
                      <button className="btn btn-xs btn-secondary" onClick={() => s.update('impaCatalog', it.id, (x) => ({ stockQty: x.stockQty + 10 }))}>+10</button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal open={!!signingId} onClose={() => setSigningId(null)} title={`Signature e-BDN à bord — ${signingId}`}>
        <form onSubmit={signEbdn} style={{ display: 'grid', gap: 12 }}>
          <div className="field">
            <label>Nom &amp; Grade du signataire à bord *</label>
            <input required value={captainName} onChange={(e) => setCaptainName(e.target.value)} placeholder="Ex: Capt. Marco Rossi / Chief Engineer" />
          </div>
          <div className="form-grid">
            <div className="field">
              <label>Sonde chaîne du froid à quai</label>
              <input value={tempDeliveredC} onChange={(e) => setTempDeliveredC(e.target.value)} />
            </div>
            <div className="field">
              <label>N° Scellé douanier / camion</label>
              <input value={sealNumber} onChange={(e) => setSealNumber(e.target.value)} />
            </div>
          </div>
          <div>
            <div className="small bold mb">Signature tactile (tablette quai / rade) :</div>
            <canvas
              ref={canvasRef}
              width={460}
              height={130}
              onMouseDown={startDraw}
              onMouseMove={moveDraw}
              onMouseUp={() => (drawing.current = false)}
              onMouseLeave={() => (drawing.current = false)}
              onTouchStart={startDraw}
              onTouchMove={moveDraw}
              onTouchEnd={() => (drawing.current = false)}
              style={{ width: '100%', height: 130, border: '1px solid var(--border)', borderRadius: 10, background: '#fff', cursor: 'crosshair', touchAction: 'none' }}
            />
          </div>
          <div className="row" style={{ justifyContent: 'flex-end' }}>
            <button type="button" className="btn btn-secondary" onClick={() => setSigningId(null)}>Annuler</button>
            <button type="submit" className="btn btn-lagoon">Valider e-BDN &amp; Facturer</button>
          </div>
        </form>
      </Modal>
    </Page>
  )
}
