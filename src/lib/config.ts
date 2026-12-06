export const APP_CONFIG = {
  isDemo: import.meta.env.VITE_DEMO_MODE === 'true',
  envLabel: import.meta.env.VITE_APP_ENV || 'production',
  orgName: import.meta.env.VITE_ORG_NAME || 'Maritalia Group SA',
  rccm: 'SN-DKR-1984-B-37',
  agrement: 'AGR-1999-099',
  issa: 'SN 0003',
  apiBaseUrl: import.meta.env.VITE_API_BASE_URL || ''
} as const

export const BANNER_TEXT = APP_CONFIG.isDemo
  ? 'Mode démonstration — Maritalia Digital (Dakar). Données fictives et simulations locales.'
  : 'Plateforme opérationnelle sécurisée — Maritalia Group SA (Port Autonome de Dakar • Môle 10 • AIBD • Sendou). Traçabilité SHA-256 active.'
