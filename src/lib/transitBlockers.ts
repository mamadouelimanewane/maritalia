import type { TransitDossier } from '../data/seed'

export interface TransitBlocker {
  id: string
  reason: string
  owner: string
  due: string
  source: string
  createdAt: string
  resolvedAt?: string
  resolution?: string
}

export type TransitBlockerAction =
  | { type: 'ouvrir'; blocker: Omit<TransitBlocker, 'createdAt' | 'resolvedAt' | 'resolution'> }
  | { type: 'resoudre'; id: string; resolution: string }

export function updateTransitBlockers(dossier: TransitDossier, action: TransitBlockerAction, at: string): TransitBlocker[] | null {
  const items = dossier.blockers ?? []
  if (action.type === 'ouvrir') {
    const { id, reason, owner, due, source } = action.blocker
    if (dossier.stage === 'Livré' || !reason.trim() || !owner.trim() || !source.trim() ||
      !Number.isFinite(Date.parse(due)) || items.some((item) => item.id === id)) return null
    return [...items, { id, reason: reason.trim(), owner: owner.trim(), due, source: source.trim(), createdAt: at }]
  }
  const resolution = action.resolution.trim()
  if (!resolution || !items.some((item) => item.id === action.id && !item.resolvedAt)) return null
  return items.map((item) => item.id === action.id ? { ...item, resolvedAt: at, resolution } : item)
}

export function demurrageExposure(dossier: TransitDossier) {
  const rate = dossier.demurrageDailyRate
  return {
    rate,
    projectedTomorrow: rate === undefined ? undefined : Math.max(0, 1 - dossier.demurrageDaysLeft) * rate
  }
}
