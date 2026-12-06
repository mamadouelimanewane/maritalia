import React from 'react'
import { AlertTriangle, RotateCcw, RefreshCw } from 'lucide-react'

interface State {
  hasError: boolean
  message: string
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: '' }

  static getDerivedStateFromError(error: unknown): State {
    return {
      hasError: true,
      message: error instanceof Error ? error.message : 'Erreur inattendue de rendu'
    }
  }

  componentDidCatch(error: unknown) {
    console.error('[Maritalia Digital]', error)
  }

  private handleResetCache = () => {
    try {
      localStorage.removeItem('maritalia-digital-v1')
      localStorage.removeItem('maritalia-nav')
    } catch {}
    window.location.href = '/'
  }

  render() {
    if (!this.state.hasError) return this.props.children
    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'grid',
          placeItems: 'center',
          padding: 24,
          background: 'linear-gradient(135deg, #073a50, #0b4f6c)'
        }}
      >
        <div className="card" style={{ maxWidth: 480, width: '100%', padding: 28, textAlign: 'center' }}>
          <AlertTriangle size={40} color="#dc2626" style={{ margin: '0 auto 12px' }} />
          <h2 style={{ margin: '0 0 8px' }}>Une erreur d’affichage s’est produite</h2>
          <p className="small muted" style={{ marginBottom: 16 }}>
            Le module n’a pas pu s’afficher correctement ({this.state.message}). Vous pouvez recharger l’application ou réinitialiser l’état local.
          </p>
          <div className="row" style={{ justifyContent: 'center', gap: 10, flexWrap: 'wrap' }}>
            <button className="btn btn-sm" onClick={() => window.location.reload()}>
              <RefreshCw size={14} /> Recharger la page
            </button>
            <button className="btn btn-sm btn-secondary" onClick={this.handleResetCache}>
              <RotateCcw size={14} /> Réinitialiser le cache local
            </button>
          </div>
        </div>
      </div>
    )
  }
}
