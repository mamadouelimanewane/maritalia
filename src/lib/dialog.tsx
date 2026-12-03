import React, { useEffect, useRef, useState } from 'react'
import { create } from 'zustand'
import { AlertTriangle, HelpCircle, Info } from 'lucide-react'

// Dialogues applicatifs (remplacent prompt / confirm / alert du navigateur) : mêmes styles que les modales, clavier (Entrée / Échap), mobile.
export interface ChampDialogue {
  key: string
  label: string
  type?: 'text' | 'textarea' | 'number' | 'date'
  defaut?: string
  requis?: boolean
  placeholder?: string
}
interface Dialogue {
  id: number
  kind: 'form' | 'confirm' | 'alert'
  title: string
  text?: string
  fields?: ChampDialogue[]
  ok?: string
  danger?: boolean
  resolve: (v: Record<string, string> | boolean | null) => void
}
interface DialogState {
  queue: Dialogue[]
  push: (d: Omit<Dialogue, 'id'>) => void
  pop: () => void
}
let seq = 0
export const useDialog = create<DialogState>(set => ({
  queue: [],
  push: d => set(s => ({ queue: [...s.queue, { ...d, id: ++seq }] })),
  pop: () => set(s => ({ queue: s.queue.slice(1) }))
}))

/** Formulaire modal ; résout `null` si annulé. */
export const askForm = (title: string, fields: ChampDialogue[], opts: { text?: string; ok?: string } = {}) =>
  new Promise<Record<string, string> | null>(resolve =>
    useDialog
      .getState()
      .push({ kind: 'form', title, fields, text: opts.text, ok: opts.ok, resolve: v => resolve(v as Record<string, string> | null) })
  )
/** Saisie d'un texte ; résout `null` si annulé. */
export const askText = async (
  title: string,
  opts: { label?: string; defaut?: string; multiline?: boolean; text?: string; type?: ChampDialogue['type']; ok?: string } = {}
) => {
  const r = await askForm(
    title,
    [
      { key: 'v', label: opts.label || title, type: opts.type || (opts.multiline ? 'textarea' : 'text'), defaut: opts.defaut, requis: true }
    ],
    { text: opts.text, ok: opts.ok }
  )
  return r ? r.v : null
}
/** Confirmation ; résout `true` si confirmé. */
export const confirmer = (title: string, text?: string, opts: { ok?: string; danger?: boolean } = {}) =>
  new Promise<boolean>(resolve =>
    useDialog.getState().push({ kind: 'confirm', title, text, ok: opts.ok, danger: opts.danger, resolve: v => resolve(!!v) })
  )
/** Message d'information bloquant. */
export const alerter = (title: string, text?: string) =>
  new Promise<void>(resolve => useDialog.getState().push({ kind: 'alert', title, text, resolve: () => resolve() }))

export const DialogHost: React.FC = () => {
  const d = useDialog(s => s.queue[0])
  const pop = useDialog(s => s.pop)
  const [v, setV] = useState<Record<string, string>>({})
  const first = useRef<HTMLInputElement | HTMLTextAreaElement>(null)
  useEffect(() => {
    if (d) {
      setV(Object.fromEntries((d.fields || []).map(f => [f.key, f.defaut ?? ''])))
      setTimeout(() => first.current?.focus(), 30)
    }
  }, [d?.id])
  useEffect(() => {
    if (!d) return
    const h = (e: KeyboardEvent) => {
      if (e.key === 'Escape') cancel()
      if (e.key === 'Enter' && d.kind !== 'form' && !(e.target instanceof HTMLTextAreaElement)) valider()
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  })
  if (!d) return null
  const manque = (d.fields || []).some(f => f.requis && !String(v[f.key] ?? '').trim())
  const cancel = () => {
    d.resolve(d.kind === 'confirm' ? false : null)
    pop()
  }
  const valider = () => {
    if (d.kind === 'form') {
      if (manque) return
      d.resolve(v)
    } else d.resolve(true)
    pop()
  }
  const icon =
    d.kind === 'alert' ? <Info size={18} /> : d.danger ? <AlertTriangle size={18} color="var(--red)" /> : <HelpCircle size={18} />
  return (
    <div className="modal-bg" onClick={cancel} role="presentation">
      <div
        className="modal dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="dlg-title"
        onClick={e => e.stopPropagation()}
        style={{ maxWidth: 480 }}
      >
        <div className="modal-head">
          <h3 id="dlg-title" className="row" style={{ gap: 8 }}>
            {icon} {d.title}
          </h3>
        </div>
        <div className="modal-body">
          {d.text && (
            <p className="small" style={{ marginBottom: d.fields?.length ? 12 : 0, color: 'var(--text-2)' }}>
              {d.text}
            </p>
          )}
          {d.kind === 'form' && (
            <div className="form-grid" style={{ gridTemplateColumns: '1fr' }}>
              {d.fields!.map((f, i) => (
                <div className="field" key={f.key}>
                  <label htmlFor={'dlg-' + f.key}>
                    {f.label}
                    {f.requis && ' *'}
                  </label>
                  {f.type === 'textarea' ? (
                    <textarea
                      id={'dlg-' + f.key}
                      ref={i === 0 ? (first as React.RefObject<HTMLTextAreaElement>) : undefined}
                      value={v[f.key] ?? ''}
                      placeholder={f.placeholder}
                      onChange={e => setV({ ...v, [f.key]: e.target.value })}
                    />
                  ) : (
                    <input
                      id={'dlg-' + f.key}
                      ref={i === 0 ? (first as React.RefObject<HTMLInputElement>) : undefined}
                      type={f.type || 'text'}
                      value={v[f.key] ?? ''}
                      placeholder={f.placeholder}
                      onChange={e => setV({ ...v, [f.key]: e.target.value })}
                      onKeyDown={e => e.key === 'Enter' && valider()}
                    />
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="modal-foot">
          {d.kind !== 'alert' && (
            <button className="btn btn-secondary" onClick={cancel}>
              Annuler
            </button>
          )}
          <button className={`btn ${d.danger ? 'btn-danger' : ''}`} onClick={valider} disabled={d.kind === 'form' && manque}>
            {d.ok || (d.kind === 'alert' ? 'OK' : d.kind === 'confirm' ? 'Confirmer' : 'Valider')}
          </button>
        </div>
      </div>
    </div>
  )
}
