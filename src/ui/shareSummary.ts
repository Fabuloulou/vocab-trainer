import { formatSummaryText, renderSummaryImage, type SessionSummary } from '../domain/sessionSummary'

export type ShareOutcome = 'image' | 'text' | 'clipboard' | 'download'

/**
 * Partage le bilan de session :
 * 1. image PNG via la share sheet (navigator.share avec fichiers, mobile HTTPS)
 * 2. texte via la share sheet
 * 3. copie du texte dans le presse-papiers
 * 4. téléchargement du PNG (dernier recours, ex. desktop)
 */
export async function shareSummary(summary: SessionSummary): Promise<ShareOutcome> {
  const text = formatSummaryText(summary)
  const nav = navigator as Navigator & {
    canShare?: (data: ShareData) => boolean
  }

  try {
    const blob = await renderSummaryImage(summary)
    const file = new File([blob], 'bilan-session.png', { type: 'image/png' })
    if (nav.canShare && navigator.share && nav.canShare({ files: [file] })) {
      await navigator.share({ title: 'Bilan de session — Vocab Trainer', files: [file] })
      return 'image'
    }
  } catch {
    // share image indisponible ou annulé : on retombe sur le texte
  }

  if (navigator.share) {
    try {
      await navigator.share({ title: 'Bilan de session — Vocab Trainer', text })
      return 'text'
    } catch {
      // annulé ou non supporté
    }
  }

  try {
    await navigator.clipboard.writeText(text)
    return 'clipboard'
  } catch {
    // presse-papiers indisponible : téléchargement du PNG
  }

  const blob = await renderSummaryImage(summary)
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = 'bilan-session.png'
  a.click()
  URL.revokeObjectURL(url)
  return 'download'
}
