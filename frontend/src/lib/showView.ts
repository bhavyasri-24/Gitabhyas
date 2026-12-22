import type { ConfusionShowResponse } from '../api/confusion'
import type { ParsedVerse } from './types'
import { SHOW_WINDOW, showWindow } from './verseOrder'

export type ShowView = {
  window: ParsedVerse[]
  confusionGroup: ParsedVerse[]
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

/** Plain 5-śloka window when confusion API is unavailable or locked. */
export function buildLocalShowView(
  corpus: ParsedVerse[],
  anchor: ParsedVerse,
  maxChapter: number,
): ShowView {
  return {
    window: showWindow(corpus, anchor.verseOrder, maxChapter, SHOW_WINDOW),
    confusionGroup: [],
    showConfusionPanel: false,
    confusionInWindowOrders: [],
  }
}

export function buildShowViewFromApi(
  corpus: ParsedVerse[],
  payload: ConfusionShowResponse,
): ShowView {
  return {
    window: pickVerses(corpus, payload.window_verse_orders),
    confusionGroup: pickVerses(corpus, payload.confusion_group_verse_orders),
    showConfusionPanel: payload.show_confusion_panel,
    confusionInWindowOrders: payload.confusion_in_window_orders,
  }
}