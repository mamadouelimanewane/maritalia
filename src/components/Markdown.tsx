import React from 'react'

// Rendu minimal du markdown produit par le moteur du Copilot (gras, puces, sauts de ligne).
// Partagé entre la page /copilot et l'avatar flottant des portails publics.
export const Md: React.FC<{ text: string }> = ({ text }) => (
  <div dir="auto" style={{ whiteSpace: 'pre-wrap', lineHeight: 1.65, fontSize: 13.5 }}>
    {text.split('\n').map((line, i) => (
      <div key={i} dir="auto" style={{ paddingLeft: line.startsWith('• ') ? 12 : 0 }}>
        {line
          .split(/(\*\*[^*]+\*\*)/g)
          .map((seg, j) => (seg.startsWith('**') ? <b key={j}>{seg.slice(2, -2)}</b> : <span key={j}>{seg}</span>))}
      </div>
    ))}
  </div>
)
