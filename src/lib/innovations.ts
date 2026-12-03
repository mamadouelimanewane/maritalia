import type { AisVessel, ImpaItem, PortCall, ShipQuote, TransitDossier } from '../data/seed'
import { hash } from './format'

export type AuditLineStatus = 'conforme' | 'ecart_favorable' | 'a_negocier' | 'non_justifie'

export interface PdaAuditLine {
  itemId: string
  category: string
  description: string
  pdaAmount: number
  actualAmount: number
  benchmarkAmount: number
  variancePct: number
  status: AuditLineStatus
  explanation: string
}

export interface PdaAuditReport {
  callId: string
  lines: PdaAuditLine[]
  totalPda: number
  totalActual: number
  totalBenchmark: number
  potentialRecoveryFcfa: number
  disputedCount: number
  missingReceiptsCount: number
  fourWayStatus: 'complet' | 'partiel'
  draftQueryText: string
}

/**
 * HarborLab-inspired line-by-line tariff & disbursement auditing engine
 * calibrated on Port Autonome de Dakar (PAD) / Sendou GRT tariffs.
 */
export function auditPortCall(call: PortCall): PdaAuditReport {
  const grt = Math.max(500, call.grt || 2500)
  const expectedByCategory: Record<string, number> = {
    'Droits PAD': Math.round(grt * 860),
    Pilotage: Math.round(grt * 500),
    Remorquage: grt > 3000 ? 3000000 : 1350000,
    Lamanage: 320000,
    'Crew Change': 700000,
    'Honoraires Agence': grt > 3000 ? 1200000 : 850000
  }

  const lines: PdaAuditLine[] = call.items.map((it) => {
    const benchmarkAmount = expectedByCategory[it.category] ?? it.pdaAmount
    const refBase = benchmarkAmount > 0 ? benchmarkAmount : Math.max(1, it.pdaAmount)
    const variancePct = Number((((it.actualAmount - refBase) / refBase) * 100).toFixed(1))

    let status: AuditLineStatus = 'conforme'
    let explanation = `Conforme au barème ${call.port} (${grt} GRT).`

    if (!it.receiptRef && !it.verified) {
      status = 'non_justifie'
      explanation = 'Pièce justificative PAD/fournisseur manquante (blocage 4-Way Match).'
    } else if (variancePct > 8 || (it.pdaAmount > 0 && it.actualAmount > it.pdaAmount * 1.05)) {
      status = 'a_negocier'
      explanation = `Surcoût de +${variancePct}% vs barème (${call.grt} GRT) : demande de décompte contradictoire recommandée.`
    } else if (variancePct < -5 || it.actualAmount < it.pdaAmount) {
      status = 'ecart_favorable'
      explanation = `Économie de ${Math.abs(variancePct)}% vs estimation proforma (crédit armateur).`
    }

    return {
      itemId: it.id,
      category: it.category,
      description: it.description,
      pdaAmount: it.pdaAmount,
      actualAmount: it.actualAmount,
      benchmarkAmount,
      variancePct,
      status,
      explanation
    }
  })

  const disputedLines = lines.filter((l) => l.status === 'a_negocier' || l.status === 'non_justifie')
  const potentialRecoveryFcfa = lines
    .filter((l) => l.status === 'a_negocier')
    .reduce((acc, l) => acc + Math.max(0, l.actualAmount - l.benchmarkAmount), 0)

  const missingReceiptsCount = call.items.filter((it) => !it.receiptRef).length
  const unverifiedCount = call.items.filter((it) => !it.verified).length
  const totalPda = call.items.reduce((a, b) => a + b.pdaAmount, 0)
  const totalActual = call.items.reduce((a, b) => a + b.actualAmount, 0)
  const totalBenchmark = lines.reduce((a, b) => a + b.benchmarkAmount, 0)

  const draftQueryText =
    disputedLines.length === 0 && unverifiedCount === 0
      ? `Objet : Validation FDA ${call.id} (${call.vesselName})\nToutes les rubriques sont conformes aux barèmes PAD (${call.grt} GRT) et justifiées par pièces.`
      : `Objet : Demande d'éclaircissement FDA ${call.id} — ${call.vesselName} (IMO ${call.imo})\n` +
        disputedLines
          .map((d) => `- ${d.category} (${d.description}) : ${d.explanation}`)
          .join('\n')

  return {
    callId: call.id,
    lines,
    totalPda,
    totalActual,
    totalBenchmark,
    potentialRecoveryFcfa,
    disputedCount: disputedLines.length,
    missingReceiptsCount,
    fourWayStatus: missingReceiptsCount === 0 && unverifiedCount === 0 && disputedLines.length === 0 ? 'complet' : 'partiel',
    draftQueryText
  }
}

export interface BerthJitInsight {
  berthWindow: string
  congestionLevel: 'Fluide' | 'Modérée' | 'Soutenue'
  recommendedSpeedKn: number
  fuelSavedTonnes: number
  co2SavedTonnes: number
  summary: string
}

/**
 * Portchain-inspired berth alignment & Just-In-Time (JIT) arrival insight.
 */
export function computeJitArrival(call: PortCall): BerthJitInsight {
  const highGrt = call.grt >= 3500
  const congestionLevel = call.port === 'Dakar' ? (highGrt ? 'Modérée' : 'Fluide') : 'Fluide'
  const recommendedSpeedKn = congestionLevel === 'Modérée' ? 10.5 : 12.2
  const fuelSavedTonnes = congestionLevel === 'Modérée' ? 4.2 : 1.8
  const co2SavedTonnes = Number((fuelSavedTonnes * 3.114).toFixed(1))

  return {
    berthWindow: `${call.eta} → ${call.etd} (${call.berth})`,
    congestionLevel,
    recommendedSpeedKn,
    fuelSavedTonnes,
    co2SavedTonnes,
    summary: `Vitesse JIT conseillée : ${recommendedSpeedKn} nds pour accostage direct ${call.berth} (-${fuelSavedTonnes} t soutes / -${co2SavedTonnes} tCO₂).`
  }
}

export interface KyvCheck {
  label: string
  ok: boolean
  detail: string
}

export interface KyvReport {
  vesselId: string
  score: number
  riskLevel: 'faible' | 'modere' | 'eleve'
  decision: 'approuve' | 'vigilance' | 'bloque'
  usdBankSafe: boolean
  checks: KyvCheck[]
  certificateHash: string
}

/**
 * Windward / Pole Star PurpleTRAC-inspired Know Your Vessel (KYV) behavioral sanctions screening.
 */
export function computeKyvReport(vessel: AisVessel): KyvReport {
  const darkGaps = vessel.darkGaps ?? 0
  const flagChanges = vessel.flagChanges12m ?? 0
  const sts = vessel.stsTransfers ?? 0
  const spoofing = vessel.spoofingRisk ?? 'faible'
  const sanctionMatch = !!vessel.sanctionsListMatch

  let penalty = 0
  penalty += darkGaps * 12
  penalty += flagChanges * 15
  penalty += sts * 18
  if (spoofing === 'moyen') penalty += 15
  if (spoofing === 'eleve') penalty += 35
  if (sanctionMatch) penalty += 60

  const score = Math.max(5, Math.min(100, 100 - penalty))
  const riskLevel: KyvReport['riskLevel'] = score >= 80 ? 'faible' : score >= 55 ? 'modere' : 'eleve'
  const decision: KyvReport['decision'] =
    sanctionMatch || score < 55 ? 'bloque' : score < 80 ? 'vigilance' : 'approuve'

  const checks: KyvCheck[] = [
    {
      label: 'Listes Sanctions (OFAC / UE / ONU)',
      ok: !sanctionMatch,
      detail: sanctionMatch ? 'Correspondance détectée — blocage bancaire USD requis' : 'Aucune correspondance navire / armateur / UBO'
    },
    {
      label: 'Continuité AIS (Dark Activities)',
      ok: darkGaps === 0,
      detail: darkGaps === 0 ? 'Signal AIS continu sur les 90 derniers jours' : `${darkGaps} coupure(s) AIS > 6h détectée(s) en Atlantique Est`
    },
    {
      label: 'Intégrité GNSS (Anti-Spoofing)',
      ok: spoofing === 'faible',
      detail: spoofing === 'faible' ? 'Trajectoire cohérente avec les données satellite' : `Risque spoofing ${spoofing} signalé sur route d'approche`
    },
    {
      label: 'Transferts STS & Changements de pavillon',
      ok: sts === 0 && flagChanges <= 1,
      detail: `${sts} transfert(s) STS hors port · ${flagChanges} changement(s) de pavillon / 12 mois`
    }
  ]

  return {
    vesselId: vessel.id,
    score,
    riskLevel,
    decision,
    usdBankSafe: decision !== 'bloque',
    checks,
    certificateHash: hash(`KYV|${vessel.mmsi}|${vessel.vesselName}|${score}|${decision}`)
  }
}

export interface ImpaRecommendation {
  sourceCode: string
  suggestedItem: ImpaItem
  marginGainPct: number
  reason: string
}

/**
 * Procureship-inspired margin & local ISO-substitution recommendation engine.
 */
export function getImpaRecommendations(
  lines: { impaCode: string; qty: number }[],
  catalog: ImpaItem[]
): ImpaRecommendation[] {
  const recs: ImpaRecommendation[] = []
  for (const line of lines) {
    const cur = catalog.find((c) => c.impaCode === line.impaCode)
    if (!cur) continue
    const curMargin = cur.unitPrice > 0 ? ((cur.unitPrice - cur.unitCost) / cur.unitPrice) * 100 : 0
    if (curMargin < 24 || cur.stockQty <= cur.minStock) {
      const alt = catalog.find(
        (c) =>
          c.impaCode !== cur.impaCode &&
          (c.category === cur.category || c.bonded === cur.bonded) &&
          c.stockQty > c.minStock &&
          ((c.unitPrice - c.unitCost) / c.unitPrice) * 100 > curMargin
      )
      if (alt) {
        const altMargin = ((alt.unitPrice - alt.unitCost) / alt.unitPrice) * 100
        recs.push({
          sourceCode: cur.impaCode,
          suggestedItem: alt,
          marginGainPct: Number((altMargin - curMargin).toFixed(1)),
          reason:
            cur.stockQty <= cur.minStock
              ? `Stock critique sur ${cur.impaCode} (${cur.stockQty} restants) — bascule sur ${alt.impaCode}`
              : `Substitution ISO locale disponible avec +${(altMargin - curMargin).toFixed(1)} pts de marge`
        })
      }
    }
  }
  return recs
}

/**
 * 4-Way Matching check for ShipSupply (PO <-> e-BDN <-> Bord <-> Facture).
 */
export function evaluateQuoteFourWayMatch(q: ShipQuote) {
  const poOk = q.lines.length > 0 && q.totalSale > 0
  const deliveryOk = q.status === 'livre'
  const boardSigned = !!q.signedBy
  const telemetryOk = q.coldChainOk !== false
  return {
    poOk,
    deliveryOk,
    boardSigned,
    invoiceReady: poOk && deliveryOk && boardSigned && telemetryOk,
    score: [poOk, deliveryOk, boardSigned, telemetryOk].filter(Boolean).length
  }
}

export interface ParsedInboxExtraction {
  detectedKind: 'ShipSupply IMPA' | 'Transit ORBUS / BL' | 'Consignation PDA'
  entityName: string
  reference: string
  port: string
  estimatedFcfa: number
  impaCodes: { impaCode: string; qty: number }[]
  summary: string
}

/**
 * SEDNA-inspired AI Inbox-to-ERP parser extracting structured IMPA codes, BL/LTA, GRT and amounts.
 */
export function parseMaritimeMessage(rawText: string, defaultPort = 'Dakar (Môle 10)'): ParsedInboxExtraction {
  const txt = rawText.trim()
  const lower = txt.toLowerCase()

  const impaMatches = Array.from(txt.matchAll(/\b(\d{6})\b(?:\s*[x×*:]\s*(\d+))?/g)).map((m) => ({
    impaCode: m[1],
    qty: Math.max(1, Number(m[2] || 10))
  }))

  const grtMatch = txt.match(/(\d{3,5})\s*(?:grt|ums|gt)/i)
  const blMatch = txt.match(/\b((?:MSCU|CMAU|LTA|BL)[-\w\d]{4,14})\b/i)
  const vesselMatch = txt.match(/\b((?:MV|FV|AHTS|OSV)\s+[A-ZÀ-ÿa-z0-9\s-]{3,24})/i)

  if (impaMatches.length > 0 || lower.includes('impa') || lower.includes('avitaillement') || lower.includes('provisions')) {
    const vessel = vesselMatch?.[1]?.trim() || 'Navire Client RFQ'
    const codes = impaMatches.length > 0 ? impaMatches : [{ impaCode: '001105', qty: 60 }, { impaCode: '003812', qty: 100 }]
    return {
      detectedKind: 'ShipSupply IMPA',
      entityName: vessel,
      reference: `RFQ-MAIL-${codes[0].impaCode}`,
      port: defaultPort,
      estimatedFcfa: codes.reduce((acc, c) => acc + c.qty * 18500, 0),
      impaCodes: codes,
      summary: `${codes.length} code(s) IMPA extraits pour ${vessel}`
    }
  }

  if (grtMatch || lower.includes('pda') || lower.includes('consign') || lower.includes('berth') || lower.includes('escale')) {
    const grt = Number(grtMatch?.[1] || 2800)
    const vessel = vesselMatch?.[1]?.trim() || 'MV Atlantic Caller'
    return {
      detectedKind: 'Consignation PDA',
      entityName: vessel,
      reference: `PDA-${grt}GRT`,
      port: lower.includes('sendou') ? 'Sendou' : lower.includes('ziguinchor') ? 'Ziguinchor' : 'Dakar',
      estimatedFcfa: Math.round(grt * 1450 + 1800000),
      impaCodes: [],
      summary: `Demande d'escale extraite : ${vessel} (${grt} GRT)`
    }
  }

  const ref = blMatch?.[1] || `BL-EXT-${Math.floor(1000 + (txt.length % 9000))}`
  return {
    detectedKind: 'Transit ORBUS / BL',
    entityName: vesselMatch?.[1]?.trim() || 'Importateur Dakar SA',
    reference: ref,
    port: lower.includes('aibd') ? 'Dakar (AIBD)' : lower.includes('bamako') || lower.includes('mali') ? 'Bamako via Dakar' : 'Dakar (PAD)',
    estimatedFcfa: 640000,
    impaCodes: [],
    summary: `Liasse BL/LTA ${ref} prête pour injection GAINDE / ORBUS`
  }
}

export interface CarbonBreakdown {
  kgCo2e: number
  tonnesCo2e: number
  intensityPerTonKm: number
  baselineAirEquivalentKg: number
  savedVsAirKg: number
  cbamReady: boolean
}

/**
 * Seaexplorer / Flexport-inspired GLEC Scope 3 carbon calculator.
 */
export function computeCarbonFootprint(dossier: Pick<TransitDossier, 'mode' | 'weightTons' | 'distanceKm' | 'carbonKg'>): CarbonBreakdown {
  const tons = Math.max(0.5, dossier.weightTons || 4.5)
  const km = Math.max(500, dossier.distanceKm || (dossier.mode.includes('Mali') ? 5200 : 4800))
  const factorKgPerTonKm = dossier.mode.includes('Aérien')
    ? 0.602
    : dossier.mode.includes('Mali')
      ? 0.042
      : 0.016

  const kgCo2e = dossier.carbonKg ?? Math.round(tons * km * factorKgPerTonKm)
  const baselineAirEquivalentKg = Math.round(tons * km * 0.602)
  const savedVsAirKg = Math.max(0, baselineAirEquivalentKg - kgCo2e)

  return {
    kgCo2e,
    tonnesCo2e: Number((kgCo2e / 1000).toFixed(2)),
    intensityPerTonKm: factorKgPerTonKm,
    baselineAirEquivalentKg,
    savedVsAirKg,
    cbamReady: true
  }
}
