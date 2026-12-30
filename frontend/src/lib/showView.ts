import type { ConfusionGroupBlock, ConfusionShowResponse } from '../api/confusion'
import type { ParsedVerse } from './types'
import { SHOW_WINDOW, showWindow } from './verseOrder'

export type ConfusionGroupView = {
  groupId: string
  verses: ParsedVerse[]
  inWindowOrders: number[]
  hint: string | null
  hintTe: string | null
  /** Map anchor in this group — bold first in every panel from that śloka (e.g. 2.41). */
  focusVerseOrder: number | null
}

export type ShowView = {
  window: ParsedVerse[]
  confusionGroups: ConfusionGroupView[]
  showConfusionPanel: boolean
  confusionInWindowOrders: number[]
}

function versesByOrder(corpus: ParsedVerse[]): Map<number, ParsedVerse> {
  return new Map(corpus.map((v) => [v.verseOrder, v]))
}

function pickVerses(corpus: ParsedVerse[], orders: number[]): ParsedVerse[] {
  const map = versesByOrder(corpus)
  const out: ParsedVerse[] = []
  for (const order of orders) {
    const v = map.get(order)
    if (v) out.push(v)
  }
  return out
}

function mapConfusionGroups(
  corpus: ParsedVerse[],
  blocks: ConfusionGroupBlock[] | undefined,
  payload: ConfusionShowResponse,
): ConfusionGroupView[] {
  const raw =
    blocks && blocks.length > 0
      ? blocks
      : payload.show_confusion_panel && payload.confusion_group_verse_orders.length > 0
        ? [
            {
              group_id: 'anchor',
              verse_orders: payload.confusion_group_verse_orders,
              in_window_orders: payload.confusion_in_window_orders,
            },
          ]
        : []

  return raw
    .map((block) => ({
      groupId: block.group_id,
      verses: pickVerses(corpus, block.verse_orders),
      inWindowOrders: block.in_window_orders,
      hint: block.hint?.trim() ? block.hint.trim() : null,
      hintTe: block.hint_te?.trim() ? block.hint_te.trim() : null,
      focusVerseOrder:
        block.focus_verse_order != null && Number.isInteger(block.focus_verse_order)
          ? block.focus_verse_order
          : null,
    }))
    .filter((g) => g.verses.length >= 2)
}

/** Plain 5-śloka window when confusion API is unavailable or locked. */
export function buildLocalShowView(
  corpus: ParsedVerse[],
  anchor: ParsedVerse,
  maxChapter: number,
): ShowView {
  return {
    window: showWindow(corpus, anchor.verseOrder, maxChapter, SHOW_WINDOW),
    confusionGroups: [],
    showConfusionPanel: false,
    confusionInWindowOrders: [],
  }
}

export function buildShowViewFromApi(
  corpus: ParsedVerse[],
  payload: ConfusionShowResponse,
): ShowView {
  const confusionGroups = mapConfusionGroups(corpus, payload.confusion_groups, payload)
  return {
    window: pickVerses(corpus, payload.window_verse_orders),
    confusionGroups,
    showConfusionPanel: confusionGroups.length > 0,
    confusionInWindowOrders: payload.confusion_in_window_orders,
  }
}

/** Bold first in confusion block: map anchor when set, else practice / window fallback. */
export function anchorOrderForConfusionGroup(
  group: ConfusionGroupView,
  practiceVerseOrder: number | undefined,
): number {
  if (
    group.focusVerseOrder != null &&
    group.verses.some((v) => v.verseOrder === group.focusVerseOrder)
  ) {
    return group.focusVerseOrder
  }
  const inWindowSet = new Set(group.inWindowOrders)
  if (
    practiceVerseOrder != null &&
    group.verses.some((v) => v.verseOrder === practiceVerseOrder)
  ) {
    return practiceVerseOrder
  }
  const inBar = group.verses
    .filter((v) => inWindowSet.has(v.verseOrder))
    .sort((a, b) => a.verseOrder - b.verseOrder)
  if (inBar.length > 0) return inBar[0]!.verseOrder
  return group.verses[0]!.verseOrder
}