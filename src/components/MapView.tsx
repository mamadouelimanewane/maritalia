import React from 'react'
import { MapContainer, TileLayer, Polygon, CircleMarker, Popup, Tooltip, useMap } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'

// Corrige le chemin des icônes Leaflet (non utilisé ici : on trace des cercles)
delete (L.Icon.Default.prototype as any)._getIconUrl

export const STATUS_COLORS: Record<string, string> = {
  libre: '#16a34a',
  attribuee: '#2563eb',
  batie: '#0B4F6C',
  dormante: '#d97706',
  litigieuse: '#dc2626',
  reservee: '#7c3aed',
  bon: '#16a34a',
  moyen: '#d97706',
  degrade: '#dc2626',
  hs: '#7f1d1d',
  surveillance: '#d97706',
  nouveau: '#2563eb',
  affecte: '#d97706',
  en_cours: '#0B4F6C',
  resolu: '#16a34a',
  clos: '#6b7280',
  faible: '#16a34a',
  modere: '#d97706',
  eleve: '#dc2626',
  excellente: '#16a34a',
  bonne: '#20BF9F',
  suffisante: '#d97706',
  insuffisante: '#dc2626'
}

const Fly: React.FC<{ center: [number, number]; zoom: number }> = ({ center, zoom }) => {
  const map = useMap()
  React.useEffect(() => {
    map.flyTo(center, zoom, { duration: 0.8 })
  }, [center[0], center[1], zoom])
  return null
}

export interface Pt {
  id: string
  lat: number
  lng: number
  color: string
  radius?: number
  label: string
  popup?: React.ReactNode
  onClick?: () => void
}
export interface Poly {
  id: string
  positions: [number, number][]
  color: string
  label: string
  onClick?: () => void
}

export const MapView: React.FC<{
  center: [number, number]
  zoom?: number
  points?: Pt[]
  polygons?: Poly[]
  tall?: boolean
  satellite?: boolean
  legend?: { label: string; color: string }[]
}> = ({ center, zoom = 13, points = [], polygons = [], tall, satellite, legend }) => (
  <div className={`map-box ${tall ? 'tall' : ''}`}>
    {legend && legend.length > 0 && (
      <div className="map-legend" aria-label="Légende">
        {legend.map(l => (
          <div key={l.label}>
            <i style={{ background: l.color }} />
            {l.label}
          </div>
        ))}
      </div>
    )}
    <MapContainer center={center} zoom={zoom} style={{ height: '100%', width: '100%' }} scrollWheelZoom>
      {satellite ? (
        <TileLayer
          attribution="Esri World Imagery"
          url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
        />
      ) : (
        <TileLayer attribution="&copy; OpenStreetMap" url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
      )}
      <Fly center={center} zoom={zoom} />
      {polygons.map(p => (
        <Polygon
          key={p.id}
          positions={p.positions}
          pathOptions={{ color: p.color, weight: 2, fillOpacity: 0.12 }}
          eventHandlers={p.onClick ? { click: p.onClick } : undefined}
        >
          <Tooltip sticky>{p.label}</Tooltip>
        </Polygon>
      ))}
      {points.map(p => (
        <CircleMarker
          key={p.id}
          center={[p.lat, p.lng]}
          radius={p.radius || 8}
          pathOptions={{ color: '#fff', weight: 1.5, fillColor: p.color, fillOpacity: 0.92 }}
          eventHandlers={p.onClick ? { click: p.onClick } : undefined}
        >
          <Tooltip>{p.label}</Tooltip>
          {p.popup && <Popup>{p.popup}</Popup>}
        </CircleMarker>
      ))}
    </MapContainer>
  </div>
)
