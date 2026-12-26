import { useText } from './language'
import { reviewCard, type Card } from './model'

export function CardIssues({ card, invalidLinkMessage }: { card: Card; invalidLinkMessage?: string }) {
  const t = useText()
  const { missing, invalidYear, invalidLink, conflict } = reviewCard(card)
  return <>
    {missing.length > 0 && <p>{t.missing}: {missing.map(field => t[field]).join(', ')}</p>}
    {invalidYear && <p>{t.invalidYear}</p>}
    {invalidLink && <p>{invalidLinkMessage ?? t.invalidLink}</p>}
    {conflict && <p>{t.conflictingLinks}</p>}
  </>
}
