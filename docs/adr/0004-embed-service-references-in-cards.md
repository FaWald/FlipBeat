# Embed service references in printed cards

To let a group choose its preferred service [without importing an edition](0001-play-printed-cards-without-an-edition-import.md), encode the available service and track references directly on the card. A hosted lookup could update broken links after printing, but would make every card dependent on that service. With embedded references, changing a destination requires reprinting the card.

## Compatibility

The [versioned FlipBeat V1 payload](../card-qr-v1.md) contains service and track identifiers only, excluding answers, account details and full URLs. Player must retain support for published V1 cards across upgrades. Continued availability of an external track is outside FlipBeat's control.
