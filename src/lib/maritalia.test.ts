import { describe, expect, it } from 'vitest'
import { useStore } from '../store'
import { decisionsDuJour } from './bureau'
import { repondre } from './copilot'
import { fcfa, hash } from './format'

describe('Maritalia Digital — Moteurs métier', () => {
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
})
