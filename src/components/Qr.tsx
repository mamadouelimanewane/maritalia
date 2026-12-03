import React, { useEffect, useState } from 'react'
import QRCode from 'qrcode'

// QR code de vérification : encode l'adresse publique de vérification d'une empreinte
export const Qr: React.FC<{ value: string; size?: number; label?: string }> = ({ value, size = 96, label }) => {
  const [src, setSrc] = useState('')
  useEffect(() => {
    QRCode.toDataURL(value, { width: size, margin: 1, color: { dark: '#073a50', light: '#ffffff' } })
      .then(setSrc)
      .catch(() => setSrc(''))
  }, [value, size])
  if (!src) return null
  return (
    <div style={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
      <img src={src} width={size} height={size} alt="QR de vérification" style={{ border: '1px solid var(--border)', borderRadius: 6 }} />
      {label && (
        <span className="small muted" style={{ fontSize: 10 }}>
          {label}
        </span>
      )}
    </div>
  )
}
export const verifUrl = (h: string) => `${location.origin}/public?v=${h}`
