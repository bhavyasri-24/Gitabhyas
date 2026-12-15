import type { PadaChoice, ParsedVerse } from './types'

export type PadaSlot = 'pada1' | 'pada2'

export type PracticeCard = {
  verseOrder: number
  pada: PadaSlot
}

export function cardKey(card: PracticeCard): string {
  return `${card.verseOrder}:${card.pada}`
}

/** Build deck cards from verses + selected padas (multi-select). */
export function buildDeck(verses: ParsedVerse[], padas: PadaSlot[]): PracticeCard[] {
  const useP1 = padas.includes('pada1')
  const useP2 = padas.includes('pada2')
  const cards: PracticeCard[] = []
  for (const v of verses) {
    if (useP1) cards.push({ verseOrder: v.verseOrder, pada: 'pada1' })
    if (useP2) cards.push({ verseOrder: v.verseOrder, pada: 'pada2' })
  }
  return cards
}

/** Legacy single-choice helper. */
export function buildDeckFromPadaChoice(
  verses: ParsedVerse[],
  padaChoice: PadaChoice,
): PracticeCard[] {
  const padas: PadaSlot[] =
    padaChoice === 'both'
      ? ['pada1', 'pada2']
      : padaChoice === 'pada2'
        ? ['pada2']
        : ['pada1']
  return buildDeck(verses, padas)
}

export function shuffleDeck<T>(items: T[]): T[] {
  const out = [...items]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[out[i], out[j]] = [out[j]!, out[i]!]
  }
  return out
}

export type PracticeQueue = {
  queue: PracticeCard[]
  total: number
}

export function createQueue(cards: PracticeCard[]): PracticeQueue {
  const queue = shuffleDeck(cards)
  return { queue, total: cards.length }
}

export function drawNext(queue: PracticeQueue): {
  queue: PracticeQueue
  card: PracticeCard | null
} {
  if (queue.queue.length === 0) {
    return { queue, card: null }
  }
  const [card, ...rest] = queue.queue
  return {
    queue: { ...queue, queue: rest },
    card: card ?? null,
  }
}

/** Pop next card; when empty, reshuffle full deck and continue (random order, no repeat until cycle). */
export function drawNextWithRefill(
  queue: PracticeQueue,
  allCards: PracticeCard[],
): { queue: PracticeQueue; card: PracticeCard | null } {
  const first = drawNext(queue)
  if (first.card || allCards.length === 0) {
    return first
  }
  const refreshed = createQueue(allCards)
  return drawNext(refreshed)
}

/** Missed / forgot: put current card at end of queue. */
export function requeueAtEnd(queue: PracticeQueue, card: PracticeCard): PracticeQueue {
  return {
    ...queue,
    queue: [...queue.queue, card],
  }
}

export function findVerse(
  verses: ParsedVerse[],
  verseOrder: number,
): ParsedVerse | undefined {
  return verses.find((v) => v.verseOrder === verseOrder)
}