import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import * as S from '../data/seed'
import { hash, nowIso, uid } from '../lib/format'

export interface Session {
  userId: string
  name: string
  email: string
  role: S.Role
  org: string
  zone?: string
}

interface Collections {
  users: S.User[]
  ports: S.PortSite[]
  portCalls: S.PortCall[]
  impaCatalog: S.ImpaItem[]
  shipQuotes: S.ShipQuote[]
  transitDossiers: S.TransitDossier[]
  rfqs: S.RfqRequest[]
  qhseRecords: S.QhseRecord[]
  dgApprovals: S.DgApproval[]
  parapheur: S.ParapheurEntry[]
  aisVessels: S.AisVessel[]
  inboxMessages: S.InboxMessage[]
  suppliers: S.LocalSupplier[]
  formations: S.Formation[]
  audit: S.AuditEntry[]
  notifications: S.NotificationItem[]
}

type CollKey = keyof Collections

interface State extends Collections {
  session: Session | null
  toast: string | null
  version: number
  login: (email: string, password: string) => { ok: boolean; error?: string }
  logout: () => void
  setToast: (t: string | null) => void
  add: <K extends CollKey>(coll: K, item: Collections[K][number], label?: string) => void
  update: <K extends CollKey>(
    coll: K,
    id: string,
    patch: Partial<Collections[K][number]> | ((it: Collections[K][number]) => Partial<Collections[K][number]>),
    label?: string
  ) => void
  remove: (coll: CollKey, id: string, label?: string) => void
  log: (module: string, action: string, cible?: string) => void
  notify: (to: S.Role | 'all', text: string, lien?: string) => void
  markRead: (id: string) => void
  reset: () => void
}

const SEED_VERSION = 2

export const seed = (): Collections => ({
  users: S.USERS,
  ports: S.PORTS,
  portCalls: S.PORT_CALLS,
  impaCatalog: S.IMPA_CATALOG,
  shipQuotes: S.SHIP_QUOTES,
  transitDossiers: S.TRANSIT_DOSSIERS,
  rfqs: S.RFQS,
  qhseRecords: S.QHSE_RECORDS,
  dgApprovals: S.DG_APPROVALS,
  parapheur: [],
  aisVessels: S.AIS_VESSELS,
  inboxMessages: S.MARITIME_INBOX,
  suppliers: S.SUPPLIERS,
  formations: S.FORMATIONS,
  audit: S.INITIAL_AUDIT,
  notifications: S.INITIAL_NOTIFICATIONS
})

export const useStore = create<State>()(
  persist(
    (set, get) => ({
      ...seed(),
      session: null,
      toast: null,
      version: SEED_VERSION,

      login: (email, password) => {
        const u = get().users.find((x) => x.email.toLowerCase() === email.trim().toLowerCase() && x.password === password)
        if (!u) return { ok: false, error: 'Identifiants invalides. Utilisez un profil de démonstration.' }
        set({ session: { userId: u.id, name: u.name, email: u.email, role: u.role, org: u.org, zone: u.zone } })
        get().log('Auth', 'Connexion portail', u.role)
        return { ok: true }
      },

      logout: () => set({ session: null }),
      setToast: (toast) => set({ toast }),

      add: (coll, item, label) => {
        set((s) => ({ [coll]: [item, ...(s[coll] as any[])] } as any))
        if (label) get().log(String(coll), label, (item as any).id)
      },

      update: (coll, id, patch, label) => {
        set((s) => ({
          [coll]: (s[coll] as any[]).map((x) => (x.id === id ? { ...x, ...(typeof patch === 'function' ? patch(x) : patch) } : x))
        }) as any)
        if (label) get().log(String(coll), label, id)
      },

      remove: (coll, id, label) => {
        set((s) => ({ [coll]: (s[coll] as any[]).filter((x) => x.id !== id) }) as any)
        if (label) get().log(String(coll), label, id)
      },

      log: (module, action, cible) => {
        const s = get()
        const prev = s.audit[0]?.hash || '0000000000000000'
        const at = nowIso()
        const actor = s.session?.name || 'Visiteur'
        const role = s.session?.role || 'client'
        const entry: S.AuditEntry = {
          id: uid('AUD'),
          at,
          actor,
          role,
          module,
          action,
          target: cible,
          prevHash: prev,
          hash: hash(`${prev}|${at}|${actor}|${module}|${action}|${cible || ''}`)
        }
        set((st) => ({ audit: [entry, ...st.audit].slice(0, 120) }))
      },

      notify: (to, text, lien) => {
        const n: S.NotificationItem = { id: uid('N'), at: nowIso(), to, text, lu: false, lien }
        set((s) => ({ notifications: [n, ...s.notifications].slice(0, 50) }))
      },

      markRead: (id) =>
        set((s) => ({ notifications: s.notifications.map((n) => (n.id === id ? { ...n, lu: true } : n)) })),

      reset: () => {
        const sess = get().session
        set({ ...seed(), session: sess, toast: 'Données de démonstration réinitialisées', version: SEED_VERSION })
      }
    }),
    {
      name: 'maritalia-digital-v1',
      version: SEED_VERSION,
      migrate: (persisted: any, v) => (v !== SEED_VERSION ? { ...seed(), session: persisted?.session || null, version: SEED_VERSION } : persisted)
    }
  )
)
