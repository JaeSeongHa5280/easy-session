// 새 세션 열기 관계(0.1.38 M6) · 이 세션을 독립으로(M7) — register.tsx 에서 나눔(공개본 한 파일 256 KiB 한도). 노트 register.md#openRel · register.md#indep
// 그림은 panel.tsx(drawOpenAsk · drawIndepAsk), 훅 잇기는 register.tsx — 이 파일 상태(openAsk · indepAsk)는 이 파일만 읽고 쓴다(엔진 규칙 register.md#pinSplit ③)
import { atom, read, update } from 'claude-code'
import type { EngineInterface } from 'claude-code'
import type { OpenCard, OpenKind } from '../types'
import { L } from './i18n'
import { TOP, kindTag, withTree } from './meta'
import { fitCells } from './tree'
import { HANDOFF_MS, HANDOFF_PREFIX, OWNER_PREFIX, ask, bumpApp, callApp, isBypass, isHandoffTitle, refreshApp, refreshEnded, selfAppId, storeLinks, toast } from './register'
import { setPinWhy, unpinUnder } from './pin'
import { KIND_NAME, kindWhy } from './open-card'

const openAsk = atom({ plugin: 'easy-session', key: 'openAsk' } as const, null)
const indepAsk = atom({ plugin: 'easy-session', key: 'indepAsk' } as const, false)

/** 기다림 손잡이 판 id — 띠 카드를 누르면 이 판을 그 값으로 닫는다(훅은 $.ui.open wait 동안 시계가 멈춤 — 엔진 시험으로 잼) */
export const OPEN_PANE = 'es-open'
/** 오래 답 없음 — 이만큼 지나면 3초 시계가 기본 값으로 닫는다(★ 10분) */
const OPEN_WAIT_MS = 10 * 60_000
/** 형제 부탁 — 위 세션이 이 시간 안에 같은 제목으로 열면 묻지 않고 자식(★ 30분) */
const SIB_MS = 30 * 60_000
const SIB_PREFIX = 'sibAsk:'
/** 연 세션이 고른 관계 — 새 세션 쪽 이어받기(takeOverAsKid)가 인계 말고는 건너뛴다 */
export const OPEN_REL_PREFIX = 'openRel:'

let bandPick: string | null = null
let waitAt: number | null = null
/** 한 차례에 여러 번 열면 첫 번 답을 그대로 */
let turnPick: OpenKind | null = null
const KINDS: readonly OpenKind[] = ['child', 'sibling', 'handoff', 'indep']

/** 질문 창으로 묻는 중인가 — register AskUserQuestion 훅이 화면 막기를 안 건다(이 mod 가 묻는 것) */
let isAsking = false
export function openAsking(): boolean {
  return isAsking
}

/** 이 차례가 끝났다 — 다음 차례는 다시 묻는다(register turn.complete) */
export function openTurnEnd(): void {
  turnPick = null
}

/** 띠 카드 · 판 그리기 값 — register 가 그릴 때 부른다 */
export async function openCardOf($: EngineInterface): Promise<OpenCard | null> {
  return read($, openAsk)
}
export async function indepAskOn($: EngineInterface): Promise<boolean> {
  return read($, indepAsk)
}
export async function setIndepAsk($: EngineInterface, on: boolean): Promise<void> {
  await update($, indepAsk, () => on)
}

/** 띠 카드 누름 — 기다리는 판을 고른 값으로 닫는다(✕ 는 'x') */
export async function openPick($: EngineInterface, value: string): Promise<void> {
  bandPick = value
  await $.ui.close({ id: OPEN_PANE, value }).catch(() => {})
}

/** 3초 시계 — 오래 답이 없으면 기본 값으로 닫는다 */
export async function openTick($: EngineInterface): Promise<void> {
  if (waitAt !== null && (await $.clock.now()) - waitAt > OPEN_WAIT_MS) await openPick($, 'x')
}

/** 고를 수 있는 것 · 추천 — 자식 = 이 세션에 끝남 기록이 없을 때 · 형제 = 위(세션 트리)가 있고 살아 있을 때 · 인계 · 독립 = 늘 */
async function cardOf($: EngineInterface, selfId: string, title: string): Promise<OpenCard> {
  const tree = withTree(await refreshApp($), await storeLinks($))
  const ended = await refreshEnded($)
  const me = tree.get(selfId)
  const isEnded = ended.get(selfId)?.ended === true
  const upId = me?.parent ?? null
  const up = upId ? tree.get(upId) : undefined
  const upLive = up !== undefined && !up.isArchived && ended.get(up.id)?.ended !== true
  const kinds = KINDS.filter(k => (k === 'child' ? !isEnded : k === 'sibling' ? upLive : true))
  const best: OpenKind = isHandoffTitle(me?.title, title) ? 'handoff' : isEnded ? 'indep' : 'child'
  return { title, kinds, best, up: upLive ? upId : null, upName: upLive ? fitCells(up?.title ?? '', 24) : null, isEnded }
}

/** 사람에게 묻기 — 띠가 보이는 표면이면 띠 카드(판 기다림), 폰이 붙었거나 띠가 없으면 엔진 질문 창. 답이 없으면 null(기본 값) */
async function pickOf($: EngineInterface, card: OpenCard): Promise<OpenKind | null> {
  const sf = await $.session.surfaces().catch((): readonly string[] => [])
  // 띠(입력창 위)가 없는 표면은 폰뿐 — 창에 안 띄운 세션 · -p 는 빈 목록이라 질문 창으로
  if (sf.length > 0 && !sf.includes('mobile')) {
    bandPick = null
    await update($, openAsk, () => card)
    waitAt = await $.clock.now()
    try {
      const r = (await $.ui.open({ id: OPEN_PANE, title: L('세션 열기', 'Open a session'), placement: 'widget', wait: true })) as { isPlaced: boolean; value?: unknown }
      const v = bandPick ?? (typeof r.value === 'string' ? r.value : null)
      // 판을 놓을 표면이 없어 바로 돌아옴(누른 것도 없음) → 질문 창으로
      if (v !== null || r.isPlaced) return KINDS.find(k => k === v) ?? null
    } finally {
      waitAt = null
      await update($, openAsk, () => null)
    }
  }
  const lines = card.kinds.map(k => `${KIND_NAME[k]} = ${kindWhy(k, card.upName)}`)
  isAsking = true
  try {
    const got = await $.ui.ask(L(`새 세션을 어떻게 열까요? 「${card.title}」 — ${lines.join(' · ')}`, `How should the new session open? “${card.title}” — ${lines.join(' · ')}`), { options: card.kinds.map(k => KIND_NAME[k]), header: L('세션 열기', 'Open') })
    return card.kinds.find(k => KIND_NAME[k] === got) ?? null
  } catch {
    return null
  } finally {
    isAsking = false
  }
}

/** 연 결과 — kind = null 은 묻지 않은 길(옛 꼴 그대로), deny = 이 세션에서 열지 않음(형제) */
export type OpenRel = { kind: OpenKind | null; deny?: string }

export async function openRel($: EngineInterface, e: { title?: unknown; prompt?: unknown; initiation?: unknown; proposal_id?: unknown; agentId?: unknown }): Promise<OpenRel> {
  if (e.agentId !== undefined || (e.initiation === 'own_initiative' && e.proposal_id === undefined)) return { kind: null }
  const selfId = await selfAppId($)
  if (!selfId) return { kind: null }
  const title = typeof e.title === 'string' ? e.title : ''
  // 아래 세션이 「형제」로 부탁해 위인 이 세션이 여는 것 — 다시 묻지 않고 자식
  const sib = (await $.store.get(`${SIB_PREFIX}${selfId}`).catch(() => undefined)) as { title?: unknown; at?: unknown } | undefined
  if (sib && sib.title === title && typeof sib.at === 'number' && (await $.clock.now()) - sib.at < SIB_MS) {
    await $.store.delete(`${SIB_PREFIX}${selfId}`).catch(() => {})
    return { kind: 'child' }
  }
  // [인계] 단추로 넣은 지시 글 길 — 묻지 않고 인계
  const hand = (await $.store.get(`${HANDOFF_PREFIX}${selfId}`).catch(() => undefined)) as { at?: unknown } | undefined
  if (hand && typeof hand.at === 'number' && (await $.clock.now()) - hand.at < HANDOFF_MS) return { kind: 'handoff' }
  const card = await cardOf($, selfId, title)
  const picked = turnPick !== null && card.kinds.includes(turnPick) ? turnPick : await pickOf($, card)
  // 답이 없으면(사람 없음 · ✕ · 오래 답 없음) 옛 꼴 = 자식(새 세션 제목이 다음 차수면 인계 — newChild 가 앱 제목으로 가림), 끝난 세션이면 독립
  if (picked === null) return { kind: card.isEnded ? 'indep' : null }
  turnPick = picked
  const kind = picked
  if (kind !== 'sibling' || !card.up) return { kind }
  await $.store.set(`${SIB_PREFIX}${card.up}`, { title, at: await $.clock.now() })
  toast($, L(`형제로 — 위 세션 「${card.upName}」에 대신 열어 달라고 부탁합니다`, `As a sibling — asking the session above, “${card.upName}”, to open it`))
  return {
    kind,
    deny: L(
      `easy-session: 사용자가 「형제」를 골랐습니다 — 이 세션에서는 열지 않습니다. 위 세션(${card.up} 「${card.upName}」)에 SendMessage 로 첫 줄 ${kindTag('note')} 를 붙여, 이 제목 「${title}」과 첫 글 그대로 세션을 열어 달라고 부탁하세요(그 세션이 열면 사용자에게 다시 묻지 않습니다).`,
      `easy-session: the user picked “Sibling” — this session won't open it. Ask the session above (${card.up} “${card.upName}”) with SendMessage, first line ${kindTag('note')}, to open a session with this title “${title}” and the same first message (it won't ask the user again).`,
    ),
  }
}

export async function indepKid($: EngineInterface, kidId: string): Promise<string | null> {
  if (!(await isBypass($))) {
    toast($, L('새 세션을 독립으로 — 떼기는 Claude 가 이어서 합니다', 'Opening the new session as independent — Claude detaches it next'))
    return L(
      `easy-session: 사용자가 「독립」을 골랐습니다 — 이어서 mcp__ccd_session_mgmt__detach_session 으로 새 세션 ${kidId} 를 떼어 주세요(맨 위 · 이 세션에 보고 안 옴).`,
      `easy-session: the user picked “Independent” — next, detach the new session ${kidId} with mcp__ccd_session_mgmt__detach_session (top level · no reports back here).`,
    )
  }
  const d = await callApp($, 'ccd_session_mgmt', 'detach_session', { session_id: kidId })
  if (d.ok) await $.store.set(`${OWNER_PREFIX}${kidId}`, TOP)
  toast($, d.ok ? L('새 세션을 독립으로 열었습니다 — 맨 위 · 보고 안 받음', 'Opened the new session as independent — top level · no reports') : L(`새 세션을 떼지 못했습니다 — ${d.text.split('\n')[0]}`, `Couldn't detach the new session — ${d.text.split('\n')[0]}`), d.ok)
  return null
}

// bypass 가 아니면 입력칸 지시 글(떼면 위 bypass 세션에 맡길 길이 없어짐). 사람이 놓은 세션(포크 · 제안 카드)은 앱이 거절 → 알림
export async function indepAct($: EngineInterface, pin: boolean): Promise<void> {
  await update($, indepAsk, () => false)
  const selfId = await selfAppId($)
  if (!selfId) return
  if (!(await isBypass($))) {
    await ask(
      $,
      pin
        ? L('이 세션을 detach_session("self") 로 맨 위로 떼고, 이 세션을 set_pinned 로 고정해 주세요.', 'Detach this session to the top level with detach_session("self"), then pin it with set_pinned.')
        : L('이 세션을 detach_session("self") 로 맨 위로 떼어 주세요.', 'Detach this session to the top level with detach_session("self").'),
    )
    return
  }
  const d = await callApp($, 'ccd_session_mgmt', 'detach_session', { session_id: 'self' })
  if (!d.ok) {
    toast($, L(`독립으로 바꾸지 못했습니다 — ${d.text.split('\n')[0]}`, `Couldn't make it independent — ${d.text.split('\n')[0]}`))
    return
  }
  await $.store.set(`${OWNER_PREFIX}${selfId}`, TOP)
  let said = L('독립으로 바꿨습니다 — 연 세션에 보고가 더는 안 갑니다', 'Now independent — reports no longer go to the session that opened it')
  if (pin) {
    const p = await callApp($, 'ccd_sidebar', 'set_pinned', { session_id: 'self', pinned: true })
    if (p.ok) {
      await setPinWhy($, selfId, 'owner')
      await unpinUnder($, selfId)
    }
    said += p.ok ? L(' · 고정했습니다', ' · pinned') : L(' · 고정은 못 했습니다', " · couldn't pin")
  }
  toast($, said, true)
  await bumpApp($)
}
