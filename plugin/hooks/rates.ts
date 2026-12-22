/**
 * 모델마다의 토큰 단가와, 깨우는 값 카드 · 수락 어림이 쓰는 셈.
 * `$` 를 안 쓰고 아무것도 불러오지 않는다. 노트: docs/notes/rates.md
 */

/** $ / 토큰 100만. 1시간 캐시 쓰기는 어느 모델이든 입력의 두 배라 따로 안 둔다 */
export type Rates = { input: number; output: number; read: number }

/** 식은 세션의 컨텍스트(천 토큰)와 다음 요청을 받을 모델 */
export type ColdCtx = { k: number; model: string | null }

const rates = (input: number, output: number, read: number): Rates => ({ input, output, read })

export const RATES: Readonly<Record<string, Rates>> = {
  'fable-5-2': rates(8, 40, 0.2),
  'mythos-5-2': rates(8, 40, 0.2),
  'fable-5-1': rates(10, 50, 0.25),
  'mythos-5-1': rates(10, 50, 0.25),
  'fable-5': rates(10, 50, 1),
  'mythos-5': rates(10, 50, 1),
  'opus-5-6': rates(4, 20, 0.2),
  'opus-5-5': rates(4, 20, 0.2),
  'opus-5': rates(5, 25, 0.5),
  'opus-4-8': rates(5, 25, 0.5),
  'opus-4-7': rates(5, 25, 0.5),
  'opus-4-6': rates(5, 25, 0.5),
  'opus-4-5': rates(5, 25, 0.5),
  'opus-4-1': rates(15, 75, 1.5),
  'opus-4-0': rates(15, 75, 1.5),
  'opus-4': rates(15, 75, 1.5),
  'sonnet-5-6': rates(2, 10, 0.1),
  'sonnet-5-5': rates(2, 10, 0.1),
  'sonnet-5': rates(2, 10, 0.2),
  'sonnet-4-6': rates(3, 15, 0.3),
  'sonnet-4-5': rates(3, 15, 0.3),
  'sonnet-4': rates(3, 15, 0.3),
  'haiku-5-5': rates(0.1, 0.5, 0.01),
  'haiku-4-5': rates(1, 5, 0.1),
}

/** 프롬프트가 이만큼(천 토큰)을 넘으면 요청 전체가 비싸지는 모델 */
const LONG: Readonly<Record<string, { overK: number; rates: Rates }>> = {
  'haiku-5-5': { overK: 100, rates: rates(0.5, 2.5, 0.05) },
}

/** 표에 없는 모델은 같은 갈래의 가장 새 모델 단가로, 갈래도 모르면 Opus 로 */
const NEWEST: Readonly<Record<string, string>> = { fable: 'fable-5-2', mythos: 'mythos-5-2', opus: 'opus-5-6', sonnet: 'sonnet-5-6', haiku: 'haiku-5-5' }

/** claude-opus-5-6 · claude-opus-5-6[1m] · claude-sonnet-4-20250514 → opus-5-6 · opus-5-6 · sonnet-4 */
function keyOf(model: string | null): string {
  const m = /claude-([a-z]+)-(\d+)(?:-(\d{1,2}))?(?!\d)/.exec(model ?? '')
  const key = m ? [m[1], m[2], m[3]].filter(Boolean).join('-') : ''
  if (key in RATES) return key
  const family = /fable|mythos|opus|sonnet|haiku/.exec(model ?? '')?.[0] ?? 'opus'
  return NEWEST[family]!
}

/** 프롬프트가 k 천 토큰인 요청 하나의 단가 */
export function ratesOf(model: string | null, k: number): Rates {
  const key = keyOf(model)
  const long = LONG[key]
  return long && k > long.overK ? long.rates : RATES[key]!
}

const SHARED = 45
const SUMMARY_OUT = 12
const SUMMARY = 15
const AFTER = 60

const head = (k: number): number => Math.min(k, SHARED)
const rest = (k: number): number => Math.max(0, k - SHARED)

/** 식은 세션을 그대로 깨우는 첫 요청 */
export function wakeUsd({ k, model }: ColdCtx): number {
  const r = ratesOf(model, k)
  return (rest(k) * r.input * 2 + head(k) * r.read) / 1000
}

/** 식은 세션을 컴팩트하고 보내는 값 */
export function compactUsd({ k, model }: ColdCtx): number {
  const r = ratesOf(model, k)
  return (rest(k) * r.input + head(k) * r.read + SUMMARY_OUT * r.output + SUMMARY * ratesOf(model, SUMMARY).read) / 1000
}

/** 캐시가 살아 있을 때 요청 하나 */
export function nextUsd({ k, model }: ColdCtx): number {
  return (k * ratesOf(model, k).read) / 1000
}

/** 컴팩트한 뒤 요청 하나 */
export function afterNextUsd(model: string | null): number {
  return nextUsd({ k: AFTER, model })
}

/** 컴팩트하고 보내는 쪽이 싼가 — 깨우는 값 카드를 띄울지 */
export function compactWins(ctx: ColdCtx | null | undefined): boolean {
  return ctx != null && compactUsd(ctx) < wakeUsd(ctx)
}
