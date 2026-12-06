import { expect, it, vi } from 'vitest'
import { seed, useStore } from '../store'
import { appliquerActionEscale, dossierEscale, resumeEscale, type EscaleDecision } from './escalePilote'

vi.hoisted(() => {
  const storage = new Map<string, string>()
  vi.stubGlobal('window', { localStorage: {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
    removeItem: (key: string) => storage.delete(key)
  } })
})

it('réutilise les tarifs d’un contrat, donne une offre datée et ne crée qu’une escale', () => {
  const before = useStore.getState()
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-12-04T10:00:00Z'))
  try {
    useStore.setState({ ...seed(), session: null })
    const { login, agirCommercial } = useStore.getState()
    const contract = useStore.getState().fleetContracts[0]
    const request = {
      type: 'request', contractId: contract.id, vessel: contract.vessels[0],
      eta: '2026-12-06T10:00:00Z', etd: '2026-12-07T10:00:00Z',
      needs: ['Consignation', 'Avitaillement'], notes: ''
    } as const
    const submit = { ...request, needs: [...request.needs] }
    expect(agirCommercial(submit)).toBe(false)
    login('client@pescamed.it', 'demo')
    expect(agirCommercial(submit)).toBe(true)
    const [saved] = useStore.getState().callRequests
    expect(saved.quotedRates?.Avitaillement).toBe(contract.rates.Avitaillement)
    const offer = {
      type: 'offer', requestId: saved.id, validUntil: '2026-12-05T10:00:00Z',
      lines: [
        { service: 'Consignation', amount: 850000, availability: 'Confirmée' },
        { service: 'Avitaillement', amount: 680000, availability: 'Confirmée' }
      ]
    } as const
    const quote = { ...offer, lines: [...offer.lines] }
    expect(agirCommercial(quote)).toBe(false)
    login('consignation@maritaliagroup.com', 'demo')
    expect(agirCommercial({ ...quote, lines: [quote.lines[0]] })).toBe(false)
    expect(agirCommercial(quote)).toBe(true)
    expect(agirCommercial({ type: 'accept', requestId: saved.id })).toBe(false)
    login('client@pescamed.it', 'demo')
    vi.setSystemTime(new Date('2026-12-05T10:01:00Z'))
    expect(agirCommercial({ type: 'accept', requestId: saved.id })).toBe(false)
    login('consignation@maritaliagroup.com', 'demo')
    expect(agirCommercial({ ...quote, validUntil: '2026-12-06T08:00:00Z' })).toBe(true)
    login('client@pescamed.it', 'demo')
    const total = useStore.getState().portCalls.length
    expect(agirCommercial({ type: 'accept', requestId: saved.id })).toBe(true)
    expect(agirCommercial({ type: 'accept', requestId: saved.id })).toBe(false)
    const state = useStore.getState()
    expect(state.portCalls).toHaveLength(total + 1)
    const [call] = state.portCalls
    expect(state.callRequests[0].offer?.callId).toBe(call.id)
    expect(dossierEscale(call).clientId).toBe('U6')
    expect(resumeEscale(call)).toMatchObject({ budget: 1530000, actual: 0 })
    expect(dossierEscale(call).services.map((service) => service.status)).toEqual(['accepte', 'accepte'])
  } finally {
    useStore.setState(before, true)
    vi.useRealTimers()
  }
})

it('annule une option de replanification périmée et injecte une seule prestation urgente approuvée', () => {
  const call = seed().portCalls[0]
  const at = '2026-12-04T10:00:00Z'
  const agent = { userId: 'U2', name: 'Agent', role: 'consignation' } as const
  const client = { userId: 'U6', name: 'Armateur', role: 'client' } as const
  const option: EscaleDecision = {
    id: 'OPT-1', kind: 'replanification', subject: 'Relève', reference: 'RES-1', confirmation: 'Équipe confirmée',
    alternatives: [{ label: 'Rapide', amount: 20000, eta: '2026-12-04T18:00:00Z', supplier: 'Équipe A' },
      { label: 'Économique', amount: 0, eta: '2026-12-05T08:00:00Z', supplier: 'Équipe B' }]
  }
  const scheduled = { ...call, pilote: appliquerActionEscale(call, { type: 'horaire', time: '2026-12-04T12:00:00Z', source: 'Terminal' }, agent, at)! }
  const offered = { ...scheduled, pilote: appliquerActionEscale(scheduled, { type: 'proposerOptions', decision: option }, agent, at)! }
  const moved = { ...offered, pilote: appliquerActionEscale(offered, { type: 'horaire', time: '2026-12-04T13:00:00Z', source: 'Terminal' }, agent, at)! }
  expect(appliquerActionEscale(moved, { type: 'deciderOption', id: option.id, index: 0 }, client, at)).toBeNull()
  const request = { id: 'URG-1', part: 'Filtre', reference: 'F-88', deadline: '2026-12-05T09:00:00Z' }
  const urgent = { ...moved, pilote: appliquerActionEscale(moved, { type: 'demanderPiece', request }, client, at)! }
  const alternative = { ...option, id: 'OPT-2', kind: 'urgence' as const, requestId: request.id }
  const offeredPart = { ...urgent, pilote: appliquerActionEscale(urgent, { type: 'proposerOptions', decision: alternative }, agent, at)! }
  const select = { type: 'deciderOption', id: alternative.id, index: 0 } as const
  expect(appliquerActionEscale(offeredPart, select, { ...client, userId: 'U7' }, at)).toBeNull()
  const approved = appliquerActionEscale(offeredPart, select, client, at)!
  expect(approved.services).toEqual([expect.objectContaining({ id: alternative.id, status: 'accepte', amount: 20000 })])
  expect(appliquerActionEscale({ ...offeredPart, pilote: approved }, select, client, at)).toBeNull()
})
