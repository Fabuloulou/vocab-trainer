import type { Mistake } from './sessionRunner'
import type { SessionSelectionEntry } from './types'

export interface SessionSummary {
  profileName: string
  score: number
  total: number
  pointsEarned: number
  mode: string
  label: string
  streak: number
  totalPoints: number
  mistakes: Mistake[]
}

export function summaryPct(s: SessionSummary): number {
  return s.total > 0 ? Math.round((s.score / s.total) * 100) : 0
}

/** Libellé lisible de la session (noms de listes, pas des id). */
export function summaryLabel(selection?: SessionSelectionEntry[], weakOnly?: boolean): string {
  if (weakOnly) return 'Mes mots faibles'
  if (!selection || selection.length === 0) return 'Session'
  return selection.map((s) => `${s.listName} · ${s.subListName}`).join(', ')
}

/** Bilan en texte brut : partageable par SMS, mail, presse-papiers… */
export function formatSummaryText(s: SessionSummary): string {
  const lines = [
    '🎓 Vocab Trainer — Bilan de session',
    `Profil : ${s.profileName}`,
    `Liste : ${s.label} · ${s.mode === 'challenge' ? 'Mode défi ⏱' : 'Mode classique'}`,
    '',
    `Score : ${s.score}/${s.total} (${summaryPct(s)} %)`,
    `⭐ +${s.pointsEarned} points gagnés`,
    `🔥 Streak : ${s.streak} jour(s) · Total : ${s.totalPoints} points`,
  ]
  if (s.mistakes.length > 0) {
    lines.push('', `🔁 Erreurs à revoir (${s.mistakes.length}) :`)
    for (const m of s.mistakes) {
      const details = m.labels
        .map((label, j) => `${label} — saisi : « ${m.input[j] || '—'} » → attendu : « ${m.expected[j]} »`)
        .join(' ; ')
      lines.push(`• ${m.prompt} — ${details}`)
    }
  }
  return lines.join('\n')
}

const MAX_ERRORS_IN_IMAGE = 6
const WIDTH = 800
const PAD = 48
const BOX_TOP = 330

interface TextLine {
  text: string
  bold: boolean
  indent: number
}

/** Bilan rendu en image PNG (carte 800 px de large), partageable via la share sheet. */
export async function renderSummaryImage(s: SessionSummary): Promise<Blob> {
  const canvas = document.createElement('canvas')
  canvas.width = WIDTH
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas 2D indisponible')

  // Lignes d'erreurs : prompt en gras, puis une ligne par champ avec l'erreur visible.
  const shown = s.mistakes.slice(0, MAX_ERRORS_IN_IMAGE)
  const hidden = s.mistakes.length - shown.length
  const rawLines: TextLine[] = []
  for (const m of shown) {
    rawLines.push({ text: `• ${m.prompt}`, bold: true, indent: 0 })
    m.labels.forEach((label, j) => {
      const input = m.input[j] || '—'
      rawLines.push({ text: `${label} : ✗ saisi « ${input} » → ✓ attendu « ${m.expected[j]} »`, bold: false, indent: 20 })
    })
  }
  if (hidden > 0) rawLines.push({ text: `… et ${hidden} autre(s) erreur(s)`, bold: false, indent: 0 })

  // Retour à la ligne (jamais de tronçonnage) : on mesure d'abord, puis on fixe la hauteur.
  const maxTextWidth = WIDTH - PAD * 2 - 56
  const wrapped: TextLine[] = []
  for (const line of rawLines) {
    ctx.font = `${line.bold ? '700' : '400'} 19px system-ui, sans-serif`
    let cur = ''
    for (const word of line.text.split(' ')) {
      const test = cur ? `${cur} ${word}` : word
      if (cur && ctx.measureText(test).width > maxTextWidth) {
        wrapped.push({ ...line, text: cur })
        cur = word
      } else {
        cur = test
      }
    }
    if (cur) wrapped.push({ ...line, text: cur })
  }

  const boxHeight = wrapped.length > 0 ? 46 + wrapped.length * 28 + 18 : 0
  const height = BOX_TOP + boxHeight + 28
  canvas.height = height

  const grad = ctx.createLinearGradient(0, 0, WIDTH, height)
  grad.addColorStop(0, '#4f46e5')
  grad.addColorStop(0.6, '#7c3aed')
  grad.addColorStop(1, '#a855f7')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, WIDTH, height)

  ctx.fillStyle = '#ffffff'
  ctx.textBaseline = 'alphabetic'
  ctx.globalAlpha = 1

  ctx.font = '600 22px system-ui, sans-serif'
  ctx.fillText('🎓 Vocab Trainer', PAD, 62)
  ctx.font = '800 40px system-ui, sans-serif'
  ctx.fillText('Bilan de session', PAD, 112)

  ctx.font = '800 84px system-ui, sans-serif'
  ctx.fillText(`${s.score}`, PAD, 220)
  const scoreWidth = ctx.measureText(`${s.score}`).width
  ctx.font = '600 34px system-ui, sans-serif'
  ctx.fillText(`/ ${s.total}  (${summaryPct(s)} %)`, PAD + scoreWidth + 14, 220)

  ctx.font = '600 22px system-ui, sans-serif'
  const modeLabel = s.mode === 'challenge' ? 'Mode défi ⏱' : 'Mode classique'
  ctx.fillText(`⭐ +${s.pointsEarned} points (${modeLabel})    🔥 Streak : ${s.streak} j    ⭐ Total : ${s.totalPoints} pts`, PAD, 272)
  ctx.font = '500 19px system-ui, sans-serif'
  ctx.globalAlpha = 0.9
  ctx.fillText(`👤 ${s.profileName}  ·  Liste : ${s.label}`, PAD, 306)
  ctx.globalAlpha = 1

  if (wrapped.length > 0) {
    // Bloc sombre pour un contraste fort, texte blanc pur.
    ctx.fillStyle = 'rgba(0,0,0,0.35)'
    roundRect(ctx, PAD - 8, BOX_TOP, WIDTH - (PAD - 8) * 2, boxHeight, 14)
    ctx.fill()

    ctx.fillStyle = '#ffffff'
    ctx.font = '700 20px system-ui, sans-serif'
    ctx.fillText(`🔁 ${s.mistakes.length} erreur(s) à revoir :`, PAD + 12, BOX_TOP + 36)
    wrapped.forEach((line, i) => {
      ctx.font = `${line.bold ? '700' : '400'} 19px system-ui, sans-serif`
      ctx.fillText(line.text, PAD + 12 + line.indent, BOX_TOP + 68 + i * 28)
    })
  }

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Export PNG impossible'))), 'image/png')
  })
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}
