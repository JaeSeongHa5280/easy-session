import { L } from './i18n'
import { josa } from './panel'

/** 고를 값 — 이 계정에서 엔진이 내는 그대로(인자 없는 /advisor 로 읽으면 대화에 줄이 남아서 고정 목록) */
export const ADVISORS = ['off', 'sonnet', 'opus', 'fable'] as const

/** 설정 값 → 고르기 값: 비면 off, 모델 이름은 별칭으로 줄이고, 모르는 값은 그대로 */
export function advisorAlias(raw: string): string {
  if (raw === '') return 'off'
  const low = raw.toLowerCase()
  return ADVISORS.find(a => a !== 'off' && low.includes(a)) ?? raw
}

/** 엔진 답 한 벌 — said = 바꿨다고 답함 · isSession = 이 세션만 · isLater = 열린 대화는 /clear · /compact 전까지 앞 값 · model = 새 모델(끔이면 null) · kept = 대화가 쥔 앞 모델 */
export type AdvisorAnswer = { said: boolean; isSession: boolean; isLater: boolean; model: string | null; kept: string | null }

// 「(this session only)」), 열린 대화가 앞 값을 쥐면 「… until /clear or /compact」. 옛 엔진(기본값에 씀)은 이 세션 표지가 없다
export function readAdvisorAnswer(text: string): AdvisorAnswer {
  const off = /Advisor disabled/i.test(text)
  const set = /Advisor set to (.+?)(?= for this session| \(this session only\)|\.?\s*(?:\n|$))/i.exec(text)
  const keeps = /keeps (.+?) as its advisor/i.exec(text)
  return {
    said: off || set !== null,
    isSession: /for this session|\(this session only\)/i.test(text),
    isLater: /until \/clear or \/compact/i.test(text),
    model: set ? set[1].trim() : null,
    kept: keeps ? keeps[1].trim() : null,
  }
}

export function advisorToast(text: string): string {
  if (/can't be changed from this client/i.test(text)) return L('이 화면에선 advisor 를 바꿀 수 없습니다', "The advisor can't be changed from this screen")
  const a = readAdvisorAnswer(text)
  if (!a.said) return text
  const m = a.model
  const who = a.isSession ? L('이 세션 advisor 를', "this session's advisor") : L('advisor 를', 'the advisor')
  const said =
    m === null
      ? L(`${who} 껐습니다`, `Turned ${who} off`)
      : L(`${who} ${m} ${josa(m, '으로', '로')} 바꿨습니다`, `Set ${who} to ${m}`)
  const notes = [
    ...(a.isLater ? [a.kept ? L(`이 대화는 /clear · /compact 전까지 ${a.kept} 그대로`, `this conversation keeps ${a.kept} until /clear or /compact`) : L('이 대화는 /clear · /compact 전까지 그대로', 'this conversation stays as is until /clear or /compact')] : []),
    ...(/will not activate on the main model/i.test(text) ? [L('이 세션 메인 모델엔 안 걸림 · 하위 에이전트만', "not on this session's main model · subagents only")] : []),
    ...(/less capable than the current main model/i.test(text) ? [L('메인 모델보다 약해 안 걸림', "less capable than the main model, so it won't apply")] : []),
    ...(/doesn't support the advisor/i.test(text) ? [L('지금 메인 모델은 advisor 를 못 씀', "the current main model doesn't support the advisor")] : []),
  ]
  return [said, ...notes].join(' · ')
}

/**
 * 이 대화엔 /clear · /compact 전까지 안 걸려 앞 값으로 되돌린 뒤의 알림 — isBack = 되돌리기도 엔진이 받음, value = 고른 값.
 * 글은 「안 바꿨다」가 아니라 「바꿀 수 없다 · 언제 되는지」
 */
export function advisorKeptToast(text: string, isBack: boolean, value: string): string {
  const a = readAdvisorAnswer(text)
  const m = a.model ?? value
  if (!isBack) return L(`${m} ${josa(m, '은', '는')} /compact 나 /clear 뒤에 걸립니다 — 되돌리지 못해 칸은 ${value} ${josa(value, '으로', '로')} 남았습니다`, `${m} applies after /compact or /clear — couldn't undo, so it's left at ${value}`)
  return a.kept
    ? L(`${m} ${josa(m, '으로', '로')} 바꿀 수 없습니다 — 이 대화는 ${a.kept} ${josa(a.kept, '으로', '로')} 묶여 있어 /compact 나 /clear 뒤에 바꿀 수 있습니다`, `Can't switch to ${m} — this conversation is tied to ${a.kept}; you can switch after /compact or /clear`)
    : L(`${m} ${josa(m, '으로', '로')} 지금은 바꿀 수 없습니다 — /compact 나 /clear 뒤에 바꿀 수 있습니다`, `Can't switch to ${m} now — you can switch after /compact or /clear`)
}

export function advisorWhy(code: string | null | undefined): string {
  switch (code) {
    case 'too_many_requests':
      return L('한도', 'rate limit')
    case 'overloaded':
      return L('과부하', 'overloaded')
    case 'execution_time_exceeded':
      return L('시간 초과', 'timed out')
    case 'max_uses_exceeded':
      return L('횟수 다 씀', 'uses spent')
    case 'prompt_too_long':
      return L('너무 김', 'too long')
    case 'unavailable':
      return L('못 씀', 'unavailable')
    default:
      return ''
  }
}

/** API 꼴 메시지(`$.session.messages({ as: 'api' })`)에서 advisor 오류 결과의 코드만 — 블록 꼴은 기록으로 잼({ type: 'advisor_tool_result', content: { type: 'advisor_tool_result_error', error_code } }) */
export function advisorErrorCodes(messages: unknown): string[] {
  const out: string[] = []
  if (!Array.isArray(messages)) return out
  for (const m of messages) {
    const content = (m as { content?: unknown } | null)?.content
    if (!Array.isArray(content)) continue
    for (const b of content) {
      const c = (b as { type?: unknown; content?: { type?: unknown; error_code?: unknown } } | null) ?? null
      if (c?.type === 'advisor_tool_result' && c.content?.type === 'advisor_tool_result_error') out.push(typeof c.content.error_code === 'string' ? c.content.error_code : 'unknown')
    }
  }
  return out
}

/** 한도 알림(세션에 한 번) — 저절로 바꾸지 않는다(모델 고르기는 사용자 몫) */
export const ADVISOR_LIMIT_TOAST = (model: string): string =>
  L(
    `advisor(${model})가 한도에 걸려 조언 없이 진행 중입니다 — 입력창 위 advisor 칸에서 opus 로 바꾸거나 끌 수 있습니다`,
    `The advisor (${model}) hit its rate limit, so Claude is going on without advice — switch it to opus or turn it off in the advisor chip above the prompt`,
  )
