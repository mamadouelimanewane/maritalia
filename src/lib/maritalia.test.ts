import { describe, expect, it } from 'vitest'
import { useStore } from '../store'
import { decisionsDuJour } from './bureau'
import { repondre } from './copilot'
import { fcfa, hash } from './format'
import {
  auditPortCall,
  computeCarbonFootprint,
  computeJitArrival,
  computeKyvReport,
  getImpaRecommendations,
  parseMaritimeMessage
} from './innovations'
import {
  computeCnsclAttestation,
  computeEscrowPackage,
  evaluateCrewReadiness,
  evaluateSlaPerformance,
  processWhatsAppConcierge,
  runFraudRadar
} from './gameChangers'

describe('Maritalia Digital — Moteurs métier & Innovations mondiales', () => {
  it('calcule des empreintes SHA-256 déterministes et formate en FCFA', () => {
    expect(hash('maritalia')).toHaveLength(16)
    expect(hash('maritalia')).toBe(hash('maritalia'))
    expect(fcfa(1500000, true)).toContain('M FCFA')
  })

  it('prépare les décisions du jour pour le Bureau du DG', () => {
    const state = useStore.getState()
    const decisions = decisionsDuJour(state)
    expect(decisions.length).toBeGreaterThanOrEqual(4)
    expect(decisions.some((d) => d.type === 'dg_approval')).toBe(true)
    expect(decisions.some((d) => d.type === 'fda')).toBe(true)
  })

  it('répond via Maritalia Copilot avec citations de sources et garde-fous client', () => {
    const state = useStore.getState()
    const repDossier = repondre('Statut ECU-DKR-2026-8841 ?', state, 'dg')
    expect(repDossier.text).toContain('ECU-DKR-2026-8841')
    expect(repDossier.sources.length).toBeGreaterThan(0)

    const repBlocked = repondre('Combien de validations DG ?', state, 'client')
    expect(repBlocked.sources).toContain('Garde-fou Portail Client')
  })

  it('audite les lignes PDA/FDA façon HarborLab et calcule les fenêtres JIT Portchain', () => {
    const state = useStore.getState()
    const call1 = state.portCalls[0]
    const audit1 = auditPortCall(call1)
    expect(audit1.lines.length).toBe(call1.items.length)
    expect(audit1.fourWayStatus).toBe('partiel')

    const call2 = state.portCalls[1]
    const audit2 = auditPortCall(call2)
    expect(audit2.disputedCount).toBeGreaterThan(0)
    expect(audit2.potentialRecoveryFcfa).toBeGreaterThan(0)

    const call3 = state.portCalls[2]
    const audit3 = auditPortCall(call3)
    expect(audit3.missingReceiptsCount).toBe(2)

    const jit = computeJitArrival(call1)
    expect(jit.recommendedSpeedKn).toBeGreaterThan(0)
    expect(jit.co2SavedTonnes).toBeGreaterThan(0)
  })

  it('filtre les risques KYV anti-sanctions USD (Windward / PurpleTRAC)', () => {
    const state = useStore.getState()
    const safeShip = computeKyvReport(state.aisVessels[0])
    const blockedShip = computeKyvReport(state.aisVessels.find((v) => v.id === 'AIS-5')!)
    expect(safeShip.decision).toBe('approuve')
    expect(safeShip.usdBankSafe).toBe(true)
    expect(blockedShip.decision).toBe('bloque')
    expect(blockedShip.usdBankSafe).toBe(false)
  })

  it('extrait codes IMPA/GRT/BL via Inbox-to-ERP (SEDNA), arbitre la marge et calcule le Carbone Scope 3', () => {
    const state = useStore.getState()
    const mailImpa = parseMaritimeMessage('Devis urgent MV Mare Nostrum 001105 x 50 et 174101 x 4')
    expect(mailImpa.detectedKind).toBe('ShipSupply IMPA')
    expect(mailImpa.impaCodes.length).toBe(2)

    const mailPda = parseMaritimeMessage('Please send PDA for OSV Deepwater 4200 GRT at Dakar')
    expect(mailPda.detectedKind).toBe('Consignation PDA')

    const recs = getImpaRecommendations([{ impaCode: '174101', qty: 4 }], state.impaCatalog)
    expect(recs.length).toBeGreaterThan(0)

    const carbon = computeCarbonFootprint(state.transitDossiers[0])
    expect(carbon.kgCo2e).toBeGreaterThan(0)
    expect(carbon.savedVsAirKg).toBeGreaterThan(0)
  })

  it('vérifie la chaîne SHA-256 du journal et les réponses avancées de Maritalia Copilot', () => {
    const state = useStore.getState()
    for (let i = 0; i < state.audit.length - 1; i++) {
      expect(state.audit[i].prevHash).toBe(state.audit[i + 1].hash)
    }
    const kyvRep = repondre('Screening KYV sanctions USD ?', state, 'dg')
    expect(kyvRep.text).toContain('Screening KYV')
    const co2Rep = repondre('Bilan carbone Scope 3 ?', state, 'client')
    expect(co2Rep.text).toContain('Passeport Carbone Scope 3')
  })

  it('gère les collections étendues et la journalisation SHA-256 dans le store', () => {
    const state = useStore.getState()
    expect(Array.isArray(state.inboxMessages)).toBe(true)
    expect(Array.isArray(state.callRequests)).toBe(true)
    expect(Array.isArray(state.fleetContracts)).toBe(true)
    expect(state.fleetContracts.length).toBeGreaterThan(0)
    const beforeLen = state.audit.length
    state.log('Audit Test', 'Vérification production', 'PROD-CHECK')
    const after = useStore.getState()
    expect(after.audit.length).toBe(beforeLen + 1)
    expect(after.audit[0].prevHash).toBe(after.audit[1].hash)
  })

  it('exécute les 5 Game Changers (Fraud Radar, Escrow, SLA, WhatsApp Concierge, CNSCL/BOSIET)', () => {
    const state = useStore.getState()
    const radar = runFraudRadar({
      portCalls: state.portCalls,
      shipQuotes: state.shipQuotes,
      transitDossiers: state.transitDossiers,
      suppliers: state.suppliers,
      dgApprovals: state.dgApprovals
    })
    expect(radar.alerts.length).toBeGreaterThan(0)
    expect(radar.scoreIntegrite).toBeLessThanOrEqual(100)

    const pack1 = computeEscrowPackage(state.portCalls[0])
    const pack2 = computeEscrowPackage(state.portCalls[1])
    expect(pack1.escrowIban).toContain('SN08-MAR-')
    expect(pack2.bankableEligible).toBe(true)
    expect(pack2.factoringAdvance85Fcfa).toBeGreaterThan(0)

    const sla = evaluateSlaPerformance(state.portCalls, state.transitDossiers)
    expect(sla.totalSurestariesProtectedFcfa).toBeGreaterThan(0)

    const waImpa = processWhatsAppConcierge('Buongiorno 001105 x 50 per MV Mare Nostrum', 'it', state)
    expect(waImpa.intent).toBe('devis_impa')
    const waSof = processWhatsAppConcierge('Pilote débarqué 01h50 au quai Môle 10', 'fr', state)
    expect(waSof.intent).toBe('sof_vocal')

    const cnscl = computeCnsclAttestation(state.suppliers)
    expect(cnscl.senegalPct).toBeGreaterThan(70)
    expect(cnscl.eligibleOilAndGas).toBe(true)

    const crew = evaluateCrewReadiness(state.offshoreCrew)
    expect(crew.total).toBeGreaterThanOrEqual(4)
    expect(crew.bloques).toBeGreaterThanOrEqual(1)
  })

  it('sécurise les comptes par empreinte SHA-256, PIN DG et sauvegarde/restauration JSON', () => {
    const state = useStore.getState()
    expect(state.verifyDgPin('482913')).toBe(true)
    expect(state.verifyDgPin('000000')).toBe(false)

    const pinRes = state.updateDgPin('482913', '654321')
    expect(pinRes.ok).toBe(true)
    expect(useStore.getState().verifyDgPin('654321')).toBe(true)
    expect(useStore.getState().updateDgPin('654321', '482913').ok).toBe(true)

    const userRes = state.createUser({
      name: 'Test Production',
      email: 'prod-user@maritaliagroup.com',
      password: 'Secret2026!',
      role: 'consignation',
      org: 'Maritalia Dakar'
    })
    expect(userRes.ok).toBe(true)
    const loginBad = useStore.getState().login('prod-user@maritaliagroup.com', 'wrong')
    expect(loginBad.ok).toBe(false)
    const loginGood = useStore.getState().login('prod-user@maritaliagroup.com', 'Secret2026!')
    expect(loginGood.ok).toBe(true)

    const backup = useStore.getState().exportBackupJson()
    const restore = useStore.getState().importBackupJson(backup)
    expect(restore.ok).toBe(true)
  })
})
