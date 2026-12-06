import React, { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  PackageCheck, Sparkles, PenTool, Plus, Trash2, AlertTriangle,
  CheckCircle2, ThermometerSnowflake, RefreshCw, Download, Search, ArrowRight, ShoppingCart
} from 'lucide-react'
import { useStore } from '../../store'
import { Page, Card, Kpi, Badge, Modal, Tabs, Field, useForm } from '../../components/ui'
import { Qr, verifUrl } from '../../components/Qr'
import { daysBetween, downloadCsv, fcfa, hash, today } from '../../lib/format'
import { evaluateQuoteFourWayMatch, getImpaRecommendations } from '../../lib/innovations'

export default function ShipSupply() {
  const s = useStore()
  const [tab, setTab] = useState<'rfq' | 'stocks' | 'catalogue'>('rfq')
  const [vesselName, setVesselName] = useState('MV Mare Nostrum')
  const [port, setPort] = useState('Dakar (Môle 10)')
  const [lines, setLines] = useState<{ impaCode: string; qty: number }[]>([
    { impaCode: '001105', qty: 80 },
    { impaCode: '174101', qty: 3 }
  ])
  const [stockSearch, setStockSearch] = useState('')
  const [catFilter, setCatFilter] = useState('Tous')
  const [signingId, setSigningId] = useState<string | null>(null)
  const [captainName, setCaptainName] = useState('')
  const [tempDeliveredC, setTempDeliveredC] = useState('+2.2°C')
  const [sealNumber, setSealNumber] = useState('MAR-SL-90211')
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const drawing = useRef(false)
  const [newBonded, setNewBonded] = useState(false)
  const { v: newImpa, bind: bindImpa, reset: resetImpa } = useForm({
    impaCode: '',
    name: '',
    category: 'Vivres Frais',
    unit: 'Carton',
    stockQty: 50,
    minStock: 15,
    unitCost: 18000,
    unitPrice: 24500,
    storageZone: 'Zone Sèche Môle 10'
  })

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

  const promoteToOrder = (id: string) => {
    s.update('shipQuotes', id, { status: 'commande' }, `Commande confirmée ${id}`)
    s.setToast(`Devis ${id} converti en commande de préparation Môle 10 !`)
  }

  const triggerDgRestock = (impaCode: string, name: string, unitCost: number, minStock: number) => {
    const qtyOrder = Math.max(10, minStock * 2)
    const id = `VAL-DG-2026-0${81 + s.dgApprovals.length}`
    s.add('dgApprovals', {
      id,
      department: 'Shipchandling (Môle 10)',
      title: `Réapprovisionnement urgence [${impaCode}] ${name}`,
      requester: s.session?.name || 'Resp. ShipSupply',
      amount: qtyOrder * unitCost,
      justification: `Rupture / seuil critique sur [${impaCode}] — commande de ${qtyOrder} unités requise pour prochaines escales`,
      status: 'en_attente',
      date: today()
    }, `Demande réappro DG ${impaCode}`)
    s.notify('dg', `Demande réappro [${impaCode}] soumise au Parapheur DG (${fcfa(qtyOrder * unitCost, true)})`, '/pilotage/bureau')
    s.setToast(`Demande ${id} envoyée au Parapheur du DG !`)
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

  const addCatalogItem = (e: React.FormEvent) => {
    e.preventDefault()
    const id = `IM-${s.impaCatalog.length + 1}`
    s.add('impaCatalog', {
      id,
      impaCode: newImpa.impaCode.trim(),
      name: newImpa.name.trim(),
      category: newImpa.category as any,
      unit: newImpa.unit,
      stockQty: Number(newImpa.stockQty) || 0,
      minStock: Number(newImpa.minStock) || 10,
      unitCost: Number(newImpa.unitCost) || 10000,
      unitPrice: Number(newImpa.unitPrice) || 14000,
      storageZone: newImpa.storageZone,
      bonded: newBonded
    }, `Ajout IMPA ${newImpa.impaCode}`)
    resetImpa()
    setNewBonded(false)
    s.setToast(`Référence IMPA ${newImpa.impaCode} ajoutée au catalogue Môle 10 !`)
  }

  const totalSales = s.shipQuotes.reduce((a, b) => a + b.totalSale, 0)
  const avgMargin = s.shipQuotes.length ? (s.shipQuotes.reduce((a, b) => a + b.marginPct, 0) / s.shipQuotes.length).toFixed(1) : '0'
  const lowOrDlcAlerts = s.impaCatalog.filter((it) => {
    const dlcDays = it.expiryDate ? daysBetween(today(), it.expiryDate) : 999
    return it.stockQty <= it.minStock || dlcDays <= 15
  }).length
  const ebdnCount = s.shipQuotes.filter((q) => q.status === 'livre').length

  const filteredCatalog = s.impaCatalog.filter((it) => {
    const okQ = !stockSearch.trim() || `${it.impaCode} ${it.name} ${it.storageZone}`.toLowerCase().includes(stockSearch.toLowerCase())
    const okCat = catFilter === 'Tous' || (catFilter === 'Bonded' ? it.bonded : it.category === catFilter)
    return okQ && okCat
  })

  return (
    <Page
      title="Maritalia ShipSupply (IMPA / ISSA & e-BDN)"
      subtitle="Membre ISSA SN 0003 : chiffrage RFQ sur codes IMPA avec moteur marge Procureship, gestion chaîne du froid / Bonded Stores Môle 10 et preuve tactile e-BDN ZeroNorth."
      actions={
        <button
          className="btn btn-sm btn-secondary"
          onClick={() => {
            downloadCsv('maritalia_impa_stocks.csv', s.impaCatalog)
            s.setToast('Inventaire IMPA & Bonded Stores exporté en CSV !')
          }}
        >
          <Download size={14} /> Exporter Inventaire CSV
        </button>
      }
    >
      <div className="grid grid-4 mb">
        <Kpi label="Volume devis & livraisons" value={fcfa(totalSales, true)} color="#0B4F6C" icon={<PackageCheck size={18} />} />
        <Kpi label="Marge brute moyenne" value={`${avgMargin} %`} hint="Optimisation IA Procureship" color="#20BF9F" />
        <Kpi label="Alertes Stock / DLC ≤15j" value={lowOrDlcAlerts} hint="Seuil critique ou péremption" color={lowOrDlcAlerts > 0 ? '#dc2626' : '#16a34a'} />
        <Kpi label="e-BDN certifiés à bord" value={`${ebdnCount} / ${s.shipQuotes.length}`} hint="4-Way Match complet" color="#7c3aed" />
      </div>

      <Tabs
        tabs={[
          { id: 'rfq', label: 'Devis IMPA & e-BDN à bord', count: s.shipQuotes.length },
          { id: 'stocks', label: 'Entrepôts Môle 10 & DLC', count: lowOrDlcAlerts },
          { id: 'catalogue', label: 'Référencer Article IMPA' }
        ]}
        active={tab}
        onChange={(t) => setTab(t as any)}
      />

      {tab === 'rfq' && (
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
                const linkedCall = s.portCalls.find((call) => call.pilote?.services.some((service) => service.quoteId === q.id))
                return (
                  <div key={q.id} className="card" style={{ padding: 14 }}>
                    <div className="row between">
                      <div>
                        <div className="small bold" style={{ color: 'var(--ocean)' }}>{q.id} · {q.port}</div>
                        <b>{q.vesselName}</b> ({q.lines.length} lignes) · <b>{fcfa(q.totalSale)}</b> ({q.marginPct}%)
                        {linkedCall && (s.session?.role === 'shipchandling'
                          ? <div>Dossier d’escale associé {linkedCall.id}</div>
                          : <div><Link to={`/escale-pilote?escale=${encodeURIComponent(linkedCall.id)}`}>Dossier d’escale {linkedCall.id}</Link></div>)}
                      </div>
                      <div className="row" style={{ gap: 6 }}>
                        <span className={`badge ${fw.invoiceReady ? 'badge-green' : 'badge-ocean'}`}>4-Way {fw.score}/4</span>
                        <Badge s={q.status} />
                      </div>
                    </div>
                    {q.status !== 'livre' ? (
                      <div className="row mt" style={{ gap: 8 }}>
                        {q.status === 'devis' && (
                          <button className="btn btn-xs btn-secondary" onClick={() => promoteToOrder(q.id)}>
                            <ArrowRight size={13} /> Confirmer commande
                          </button>
                        )}
                        <button className="btn btn-xs btn-lagoon" onClick={() => setSigningId(q.id)}>
                          <PenTool size={13} /> Signer e-BDN + Télémétrie à bord
                        </button>
                      </div>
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
      )}

      {tab === 'stocks' && (
        <Card title="Stocks Entrepôts Môle 10 (DLC, Chaîne du Froid & Bonded Stores)">
          <div className="row mb" style={{ gap: 8, flexWrap: 'wrap' }}>
            <div className="search" style={{ flex: 1, minWidth: 220 }}>
              <Search size={14} color="#8a9bab" />
              <input value={stockSearch} onChange={(e) => setStockSearch(e.target.value)} placeholder="Code IMPA, désignation ou chambre froide…" />
            </div>
            <select value={catFilter} onChange={(e) => setCatFilter(e.target.value)} style={{ padding: '8px 10px', borderRadius: 8, border: '1px solid var(--border)' }}>
              <option value="Tous">Toutes catégories</option>
              <option value="Bonded">Sous douane (Bonded) uniquement</option>
              <option value="Vivres Frais">Vivres Frais</option>
              <option value="Surgelés">Surgelés</option>
              <option value="Lubrifiants">Lubrifiants</option>
              <option value="Pont & Machine">Pont &amp; Machine</option>
              <option value="EPI / Sécurité">EPI / Sécurité</option>
            </select>
          </div>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Code IMPA</th>
                  <th>Désignation</th>
                  <th>Zone / Catégorie</th>
                  <th>DLC / Alerte</th>
                  <th className="num">Prix vente</th>
                  <th>Stock</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredCatalog.map((it) => {
                  const low = it.stockQty <= it.minStock
                  const dlcDays = it.expiryDate ? daysBetween(today(), it.expiryDate) : 999
                  const dlcSoon = dlcDays <= 15
                  return (
                    <tr key={it.id}>
                      <td className="mono bold">{it.impaCode}</td>
                      <td>
                        {it.name}
                        {it.bonded && <span className="badge badge-amber" style={{ marginLeft: 6 }}>BONDED</span>}
                      </td>
                      <td className="small muted">{it.category} · {it.storageZone}</td>
                      <td className="small">
                        {it.expiryDate || '—'}
                        {dlcSoon && <span className="badge badge-red" style={{ marginLeft: 6 }}>DLC J-{dlcDays}</span>}
                      </td>
                      <td className="num bold">{fcfa(it.unitPrice)}</td>
                      <td>
                        <span className={`badge ${low ? 'badge-red' : 'badge-green'}`}>
                          {low && <AlertTriangle size={12} />} {it.stockQty} {it.unit}
                        </span>
                      </td>
                      <td className="actions">
                        <button className="btn btn-xs btn-secondary" onClick={() => s.update('impaCatalog', it.id, (x) => ({ stockQty: Math.max(0, x.stockQty - 5) }))}>-5</button>
                        <button className="btn btn-xs btn-secondary" onClick={() => s.update('impaCatalog', it.id, (x) => ({ stockQty: x.stockQty + 10 }))}>+10</button>
                        {low && (
                          <button className="btn btn-xs" onClick={() => triggerDgRestock(it.impaCode, it.name, it.unitCost, it.minStock)}>
                            <ShoppingCart size={12} /> Réappro DG
                          </button>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {tab === 'catalogue' && (
        <Card title="Ajouter une référence au catalogue IMPA / ISSA" sub="Synchronisé immédiatement avec le chiffrage RFQ et les entrepôts Môle 10.">
          <form onSubmit={addCatalogItem} className="form-grid">
            <Field label="Code IMPA (6 chiffres) *"><input required pattern="\d{6}" placeholder="Ex: 551020" {...bindImpa('impaCode')} /></Field>
            <Field label="Désignation article *"><input required placeholder="Ex: Peinture anti-fouling marine 20L" {...bindImpa('name')} /></Field>
            <Field label="Catégorie">
              <select {...bindImpa('category')}>
                <option>Vivres Frais</option>
                <option>Surgelés</option>
                <option>Bonded Stores</option>
                <option>Lubrifiants</option>
                <option>Pont &amp; Machine</option>
                <option>EPI / Sécurité</option>
              </select>
            </Field>
            <Field label="Unité"><input required {...bindImpa('unit')} /></Field>
            <Field label="Stock initial"><input type="number" required {...bindImpa('stockQty')} /></Field>
            <Field label="Seuil alerte"><input type="number" required {...bindImpa('minStock')} /></Field>
            <Field label="Coût d'achat (FCFA)"><input type="number" required {...bindImpa('unitCost')} /></Field>
            <Field label="Prix de vente (FCFA)"><input type="number" required {...bindImpa('unitPrice')} /></Field>
            <Field label="Zone de stockage" full><input {...bindImpa('storageZone')} /></Field>
            <label className="row field full" style={{ gap: 8, flexDirection: 'row', alignItems: 'center' }}>
              <input type="checkbox" checked={newBonded} onChange={(e) => setNewBonded(e.target.checked)} />
              <span className="small bold">Article sous douane (Bonded Store Môle 10)</span>
            </label>
            <div className="field full">
              <button type="submit" className="btn btn-sm"><Plus size={14} /> Enregistrer au catalogue IMPA</button>
            </div>
          </form>
        </Card>
      )}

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
