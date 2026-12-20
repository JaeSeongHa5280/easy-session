// 새 세션 열기 관계(0.1.38 M6 · 0.1.39 고르기 · 고정 · 취소) · 이 세션을 독립으로(M7) — register.tsx 에서 나눔(공개본 한 파일 256 KiB 한도). 노트 register.md#openRel · register.md#indep
// 그림은 open-card.tsx(drawOpenAsk · drawIndepAsk), 훅 잇기는 register.tsx — 이 파일 상태(openAsk · indepAsk)는 이 파일만 읽고 쓴다(엔진 규칙 register.md#pinSplit ③)
import { atom, read, update } from 'claude-code'
import type { EngineInterface } from 'claude-code'
import type { OpenCard, OpenKind } from '../types'
import { L } from './i18n'
import { TOP, kindTag, withTree } from './meta'
import { fitCells } from './tree'
import { HANDOFF_MS, HANDOFF_PREFIX, OWNER_PREFIX, ask, autoPinOn, bumpApp, callApp, isBypass, isHandoffTitle, log, newChild, refreshApp, refreshEnded, selfAppId, storeLinks, toast } from './register'
import { pinnedOver, setPinWhy, unpinUnder } from './pin'
import { KIND_NAME, kindWhy } from './open-card'

const openAsk = atom({ plugin: 'easy-session', key: 'openAsk' } as const, null)
const indepAsk = atom({ plugin: 'easy-session', key: 'indepAsk' } as const, false)

/** 기다림 손잡이 판 id — [열기] · [취소]를 누르면 이 판을 그 값으로 닫는다(훅은 $.ui.open wait 동안 시계가 멈춤 — 엔진 시험으로 잼) */
export const OPEN_PANE = 'es-open'
/** 형제 부탁 — 위 세션이 이 시간 안에 같은 제목으로 열면 묻지 않고 자식(★ 30분) */
const SIB_MS = 30 * 60_000
const SIB_PREFIX = 'sibAsk:'
/** 연 세션이 고른 관계 — 새 세션 쪽 이어받기(takeOverAsKid)가 인계 말고는 건너뛴다 */
export const OPEN_REL_PREFIX = 'openRel:'

/** 띠 카드 기다림 한도(0.1.40) — 앱(18.57950)이 출력 없는 차례를 986초에 끊는다(12-10 앱 로그 · 이 세션). 그 전에 질문 창으로 넘긴다.
 * 질문 창은 앱이 아는 입력 대기라 안 끊길 것으로 봄(추정 — 끊기 줄에 outstanding_host_request 칸 · 앞 판 18.35363 에선 54분 기다림을 잼) ★ 10분 */
export const OPEN_BAND_MS = 10 * 60_000
/** 판을 닫는 값 — 띠 카드에서 질문 창으로 넘김 */
const SWITCH = 'switch'
/** 띠 카드를 띄운 때 — 세션 3초 시계(openTick)가 한도를 본다. 훅의 $ 로 건 시계는 판 기다림 동안 도는지 못 잼(0.1.38 도 3초 시계로 셈) */
let waitAt: number | null = null
/** 카드 없이 열린 하위 찾기(0.1.40 마) — 열기 훅이 본 세션(재시작하면 기준 시각부터 다시) · 기준 시각 · 열기 훅이 만든 뒤 표시할 때까지 둘 틈 */
const seenKids = new Set<string>()
let scanFrom: number | null = null
const AFTER_GRACE_MS = 20_000
/** 열기 훅이 앱에 여는 중(next 를 기다림) — 그동안은 찾지 않는다(느린 열기가 20초를 넘어도 안 묻게) */
let opening = 0
export function openBusy(on: boolean): void {
  opening = Math.max(0, opening + (on ? 1 : -1))
}

/** 사람이 고른 것 — pin 이 없으면(질문 창 · 형제 부탁에 값 없음) 옛 꼴 고정 규칙 */
type Picked = { kind: OpenKind; pin?: boolean }
/** 못 물음 — why = 사람에게 보일 까닭(null = 화면이 없는 실행 — 알리지 않음) */
type NoAnswer = { none: string | null }

let bandPick: string | null = null
/** 떠 있는 카드 — 고르기 · 스위치가 이 값을 고치고 상태(openAsk — 그리기용)에 옮긴다. 기다리는 훅의 $ 는 자기가 쓴 상태만 다시 읽어
 * 다른 누름이 바꾼 값을 못 본다(0.1.39 시험으로 잼 — bandPick 이 모듈 변수인 까닭과 같음) */
let liveCard: OpenCard | null = null
/** 띠 카드 판을 기다리는 중인가 — 멈춘 차례(turn.complete)에서 취소로 닫는다(0.1.39 — 10분 시계를 뺀 대신) */
let isWaiting = false
/** 한 차례에 여러 번 열면 첫 번 답을 그대로(취소는 안 남김 — 다시 열면 다시 묻는다) */
let turnPick: Picked | null = null
const KINDS: readonly OpenKind[] = ['child', 'sibling', 'handoff', 'indep']

/** 질문 창으로 묻는 중인가 — register AskUserQuestion 훅이 화면 막기를 안 건다(이 mod 가 묻는 것) */
let isAsking = false
export function openAsking(): boolean {
  return isAsking
}

/** 이 차례가 끝났다(register turn.complete) — 다음 차례는 다시 묻는다. 카드가 아직 떠 있으면 멈춘 차례라 취소로 닫는다 */
export async function openTurnEnd($: EngineInterface): Promise<void> {
  turnPick = null
  if (isWaiting) await openPick($, 'cancel')
}

/** 세션이 (다시) 켜짐(register session.start) — 앞서 남은 카드를 지운다 · 카드 없이 열린 하위는 이때부터 센다 */
export async function openReset($: EngineInterface): Promise<void> {
  turnPick = null
  bandPick = null
  isWaiting = false
  waitAt = null
  liveCard = null
  scanFrom = null
  await update($, openAsk, () => null)
}

/** 열기 훅(start_session · hand_off_to_session)을 거쳐 열린 세션 — 카드 없이 열린 하위로 안 친다 */
export function openSeen(text: string): void {
  for (const id of text.match(/local_[0-9a-f-]{36}/g) ?? []) seenKids.add(id)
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

// 'open' · 'cancel' = 기다리는 판을 그 값으로 닫는다
export async function openPick($: EngineInterface, value: string): Promise<void> {
  const k = KINDS.find(x => x === value)
  if (k !== undefined || value === 'pin' || value === 'nopin') {
    const c = liveCard
    if (c === null) return
    liveCard = k !== undefined ? (c.kinds.includes(k) ? { ...c, pick: k } : c) : { ...c, pin: value === 'pin' }
    await update($, openAsk, () => liveCard)
    return
  }
  // 카드 없이 열린 하위 카드(0.1.40 마) — 기다리는 훅이 없다: [적용]이면 고른 대로, [그대로]면 닫기만
  const after = liveCard
  if (!isWaiting && after?.kid) {
    liveCard = null
    await update($, openAsk, () => null)
    if (value === 'open') await openAfterApply($, after.kid, after.pick, after.pin)
    return
  }
  bandPick = value
  await $.ui.close({ id: OPEN_PANE, value }).catch(() => {})
}

// 독립인데 bypass 가 아니라 Claude 가 뗄 일이면 그 지시를 입력칸 글로
async function openAfterApply($: EngineInterface, kid: string, kind: OpenKind, pin: boolean): Promise<void> {
  const note = await newChild($, `session_id: ${kid}`, kind, pin)
  if (typeof note === 'string' && !(await isBypass($))) await ask($, note)
}

export async function openTick($: EngineInterface): Promise<void> {
  if (isWaiting && waitAt !== null && (await $.clock.now()) - waitAt >= OPEN_BAND_MS) {
    waitAt = null
    await openPick($, SWITCH)
    return
  }
  await openAfterScan($)
}

// (추천 작업 카드 「세션 시작」 — 앱이 바로 엶, 12-10 잼)을 찾아 띠 카드로 묻는다. 한 세션에 한 번 · 카드가 떠 있으면 다음 바퀴
async function openAfterScan($: EngineInterface): Promise<void> {
  const now = await $.clock.now()
  if (scanFrom === null) {
    scanFrom = now
    return
  }
  if (isWaiting || liveCard !== null || opening > 0) return
  // 화면이 없으면(창에 안 띄운 세션) 보일 곳이 없다 — 붙으면 그때 묻는다
  const sf = await $.session.surfaces().catch(() => null)
  if (sf !== null && sf.length === 0) return
  const selfId = await selfAppId($)
  if (!selfId) return
  for (const m of (await refreshApp($)).values()) {
    if (m.parent !== selfId || m.isArchived || m.isFork || seenKids.has(m.id) || m.createdAt === null) continue
    if (m.createdAt < scanFrom || now - m.createdAt < AFTER_GRACE_MS) continue
    seenKids.add(m.id)
    const auto = await autoPinOn($)
    const pin = auto && !(await pinnedOver($, selfId))
    liveCard = { title: m.title, kinds: ['child', 'indep'], best: 'child', pick: 'child', pin, up: null, upName: null, isEnded: false, kid: m.id }
    await update($, openAsk, () => liveCard)
    return
  }
}

/** 고정 스위치 누름(switch.tsx → register ui.message) — 지금 값을 뒤집고 그 값을 돌려준다 */
export async function openPinFlip($: EngineInterface): Promise<boolean> {
  const on = liveCard?.pin !== true
  if (liveCard !== null) {
    liveCard = { ...liveCard, pin: on }
    await update($, openAsk, () => liveCard)
  }
  return on
}

/** 고를 수 있는 것 · 추천 — 자식 = 이 세션에 끝남 기록이 없을 때 · 형제 = 위(세션 트리)가 있고 살아 있을 때 · 인계 · 독립 = 늘.
 * 고정 처음 값 = 추천 관계의 규칙(0.1.39 ★): 자식 = 「저절로 고정」 켬이고 「고정은 위 세션만」에 안 걸림 · 인계 = 이 세션이 고정이었나 · 독립 = 끔. 관계를 바꿔도 안 바뀐다(0.1.42) */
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
  const pin = best === 'handoff' ? me?.isStarred === true : best === 'child' && (await autoPinOn($)) && !(await pinnedOver($, selfId))
  return { title, kinds, best, pick: best, pin, up: upLive ? upId : null, upName: upLive ? fitCells(up?.title ?? '', 24) : null, isEnded }
}

/** 사람에게 묻기 — 띠가 보이는 표면이면 띠 카드(판 기다림 — 10분, 넘으면 질문 창으로 · 0.1.40), 폰이 붙었거나 띠가 없으면 엔진 질문 창.
 * 'cancel' = 열지 않음 · none = 답을 못 받음(옛 꼴 — 까닭은 알림 · Claude 글로, 0.1.40 라) */
async function pickOf($: EngineInterface, card: OpenCard): Promise<Picked | 'cancel' | NoAnswer> {
  const sf = await $.session.surfaces().catch((): readonly string[] => [])
  // 띠(입력창 위)가 없는 표면은 폰뿐 — 창에 안 띄운 세션 · -p 는 빈 목록이라 질문 창으로
  let why: string | null = sf.length === 0 ? null : L('폰이 붙음', 'a phone is attached')
  let lead = ''
  if (sf.length > 0 && !sf.includes('mobile')) {
    // 카드 없이 열린 하위 카드가 떠 있었으면 이 물음 뒤 되살린다(0.1.40 마)
    const held = liveCard?.kid !== undefined ? liveCard : null
    bandPick = null
    liveCard = card
    await update($, openAsk, () => card)
    isWaiting = true
    waitAt = await $.clock.now()
    try {
      const r = (await $.ui.open({ id: OPEN_PANE, title: L('세션 열기', 'Open a session'), placement: 'widget', wait: true })) as { isPlaced: boolean; value?: unknown; reason?: unknown }
      const v = bandPick ?? (typeof r.value === 'string' ? r.value : null)
      if (v === 'open') {
        const c = liveCard ?? card
        return { kind: c.pick, pin: c.pin }
      }
      // [취소] · 멈춘 차례 · 누른 것 없이 판이 다른 길로 닫힘 = 취소(★ — [취소]가 생겨 「답 없음 = 엶」을 안 씀). 판을 놓을 표면이 없어 바로 돌아오면 질문 창으로
      if (v === SWITCH) {
        lead = L('입력창 위 카드에 10분 동안 답이 없어 여기서 다시 묻습니다. ', 'No answer on the card above the input for 10 minutes, so asking here. ')
        why = L('입력창 위 카드에 10분 동안 답이 없음', 'no answer on the card above the input for 10 minutes')
      } else if (v !== null || r.isPlaced) return 'cancel'
      else why = L(`입력창 위 카드를 못 띄움(${String(r.reason ?? '까닭 없음')})`, `couldn't show the card above the input (${String(r.reason ?? 'no reason')})`)
    } finally {
      waitAt = null
      isWaiting = false
      liveCard = held
      await update($, openAsk, () => held)
    }
  }
  const lines = card.kinds.map(k => `${KIND_NAME[k]} = ${kindWhy(k, card.upName)}`)
  // 질문 창 선택지는 넷까지(넘으면 창이 거절 — 0.1.39 시험으로 잼): 관계가 넷이면 「취소」는 직접 적기로. 관계 이름이 아닌 답 = 취소
  const hasRoom = card.kinds.length < 4
  const tail = hasRoom ? '' : L(' (취소하려면 직접 적기에 「취소」)', ' (to cancel, type “Cancel” as your own answer)')
  isAsking = true
  try {
    const got = await $.ui.ask(L(`${lead}새 세션을 어떻게 열까요? 「${card.title}」 — ${lines.join(' · ')}${tail}`, `${lead}How should the new session open? “${card.title}” — ${lines.join(' · ')}${tail}`), { options: [...card.kinds.map(k => KIND_NAME[k]), ...(hasRoom ? [L('취소', 'Cancel')] : [])], header: L('세션 열기', 'Open') })
    const kind = card.kinds.find(k => KIND_NAME[k] === got)
    if (kind !== undefined) return { kind }
    if (typeof got === 'string' && got.trim() !== '') return 'cancel'
    return { none: why === null ? null : L(`${why} · 질문 창 답이 비어 있음`, `${why} · empty answer in the question dialog`) }
  } catch (err) {
    return { none: why === null ? null : L(`${why} · 질문 창 거절(${String(err).slice(0, 80)})`, `${why} · question dialog refused (${String(err).slice(0, 80)})`) }
  } finally {
    isAsking = false
  }
}

/** 연 결과 — kind = null 은 묻지 않은 길(옛 꼴 그대로), pin = 사람이 고른 고정(없으면 옛 규칙), deny = 이 세션에서 열지 않음(형제 · 취소),
 * note = Claude 가 읽을 결과 덧글(묻지 못한 까닭 — 0.1.40 라) */
export type OpenRel = { kind: OpenKind | null; pin?: boolean; deny?: string; note?: string }

function unasked($: EngineInterface, kind: OpenKind | null, why: string): OpenRel {
  const how = kind === 'indep' ? L('독립', 'independent') : L('예전처럼(자식 · 제목이 다음 차수면 인계)', 'as before (a child, or a handover for a next-round title)')
  toast($, L(`새 세션 관계를 묻지 못했습니다 — ${why}. ${how}으로 엽니다`, `Couldn't ask how to open the new session — ${why}. Opening it ${how}`), false)
  return {
    kind,
    note: L(
      `easy-session: 사용자에게 새 세션 관계(자식 · 형제 · 인계 · 독립)를 묻지 못했습니다 — ${why}. ${how}으로 열었습니다. 사용자에게 이 까닭을 그대로 알려 주세요.`,
      `easy-session: couldn't ask the user how to open the new session (child, sibling, handover, independent) — ${why}. Opened it ${how}. Tell the user this reason as it is.`,
    ),
  }
}

/** 묻다가 오류(register start_session 훅의 잡기) — 예전처럼 열고 까닭을 알린다 */
export function openFail($: EngineInterface, err: unknown): OpenRel {
  log($, `열기 관계 묻기 실패 — ${String(err)}`)
  return unasked($, null, L(`묻다가 오류(${String(err).slice(0, 120)})`, `an error while asking (${String(err).slice(0, 120)})`))
}

function ownCard(title: string): OpenRel {
  return {
    kind: null,
    deny: L(
      `easy-session: 추천 작업 카드(initiation "own_initiative")는 막았습니다 — 그 카드를 누르면 앱이 바로 열어 easy-session 이 새 세션 관계(자식 · 형제 · 인계 · 독립)와 고정을 묻지 못합니다. 카드를 다시 만들지 말고, 「${title}」을 새 세션으로 할지 사용자에게 한 줄로 물어보세요(글로, 또는 마무리 상자 물음과 답 단추로 — 앱의 새 세션 단추(new_session)는 쓰지 마세요). 사용자가 열자고 하면 start_session 을 initiation "user_asked" 로 부르세요 — easy-session 이 열기 전에 묻습니다.`,
      `easy-session: suggested-task cards (initiation "own_initiative") are blocked — pressing one opens the session right away, so easy-session can't ask how to open it (child, sibling, handover, independent) or whether to pin it. Don't make the card again; ask the user in one line whether to do “${title}” in a new session (in text, or with the wrap-up question and a reply button — not the app's new-session action, new_session). If they say yes, call start_session with initiation "user_asked" — easy-session asks before opening.`,
    ),
  }
}

export async function openRel($: EngineInterface, e: { title?: unknown; prompt?: unknown; initiation?: unknown; proposal_id?: unknown; agentId?: unknown }): Promise<OpenRel> {
  if (e.agentId !== undefined) return { kind: null }
  if (e.initiation === 'own_initiative' && e.proposal_id === undefined) return ownCard(typeof e.title === 'string' ? e.title : '')
  const selfId = await selfAppId($)
  if (!selfId) return unasked($, null, L('이 세션을 앱 세션 목록에서 못 찾음', "couldn't find this session in the app's session list"))
  const title = typeof e.title === 'string' ? e.title : ''
  // 아래 세션이 「형제」로 부탁해 위인 이 세션이 여는 것 — 다시 묻지 않고 자식(부탁에 고정 값이 있으면 그 값)
  const sib = (await $.store.get(`${SIB_PREFIX}${selfId}`).catch(() => undefined)) as { title?: unknown; at?: unknown; pin?: unknown } | undefined
  if (sib && sib.title === title && typeof sib.at === 'number' && (await $.clock.now()) - sib.at < SIB_MS) {
    await $.store.delete(`${SIB_PREFIX}${selfId}`).catch(() => {})
    return { kind: 'child', pin: typeof sib.pin === 'boolean' ? sib.pin : undefined }
  }
  // [인계] 단추로 넣은 지시 글 길 — 묻지 않고 인계
  const hand = (await $.store.get(`${HANDOFF_PREFIX}${selfId}`).catch(() => undefined)) as { at?: unknown } | undefined
  if (hand && typeof hand.at === 'number' && (await $.clock.now()) - hand.at < HANDOFF_MS) {
    toast($, L('[인계] 단추로 시작한 열기라 묻지 않고 인계로 엽니다', 'Started from the Hand over button, so opening it as a handover without asking'))
    return { kind: 'handoff' }
  }
  const card = await cardOf($, selfId, title)
  const picked = turnPick !== null && card.kinds.includes(turnPick.kind) ? turnPick : await pickOf($, card)
  if (picked === 'cancel') {
    toast($, L(`세션 열기를 취소했습니다 — 「${fitCells(title, 30)}」`, `Cancelled opening the session — “${fitCells(title, 30)}”`))
    return {
      kind: null,
      deny: L(
        `easy-session: 사용자가 새 세션 「${title}」 열기를 취소했습니다 — 열지 않았습니다. 다시 열지 말고, 어떻게 할지 사용자에게 물어보세요.`,
        `easy-session: the user cancelled opening the new session “${title}” — it wasn't opened. Don't open it again; ask the user how to proceed.`,
      ),
    }
  }
  // 답을 못 받으면(-p · 질문 창 거절) 옛 꼴 = 자식(새 세션 제목이 다음 차수면 인계 — newChild 가 앱 제목으로 가림), 끝난 세션이면 독립.
  // 화면이 붙은 세션이면 까닭을 알린다(0.1.40 라)
  if ('none' in picked) return picked.none === null ? { kind: card.isEnded ? 'indep' : null } : unasked($, card.isEnded ? 'indep' : null, picked.none)
  turnPick = picked
  const { kind, pin } = picked
  if (kind !== 'sibling' || !card.up) return { kind, pin }
  await $.store.set(`${SIB_PREFIX}${card.up}`, pin === undefined ? { title, at: await $.clock.now() } : { title, at: await $.clock.now(), pin })
  toast($, L(`형제로 — 위 세션 「${card.upName}」에 대신 열어 달라고 부탁합니다`, `As a sibling — asking the session above, “${card.upName}”, to open it`))
  return {
    kind,
    deny: L(
      `easy-session: 사용자가 「형제」를 골랐습니다 — 이 세션에서는 열지 않습니다. 위 세션(${card.up} 「${card.upName}」)에 SendMessage 로 첫 줄 ${kindTag('note')} 를 붙여, 이 제목 「${title}」과 첫 글 그대로 세션을 열어 달라고 부탁하세요(그 세션이 열면 사용자에게 다시 묻지 않습니다).`,
      `easy-session: the user picked “Sibling” — this session won't open it. Ask the session above (${card.up} “${card.upName}”) with SendMessage, first line ${kindTag('note')}, to open a session with this title “${title}” and the same first message (it won't ask the user again).`,
    ),
  }
}

/** 독립 · 인계로 연 뒤 Claude 가 읽는 한 줄(0.1.40 가) — 앱은 「연 세션은 끝나면 보고가 온다」고 알려 두어, 고른 관계를 모르면 그대로 말한다(12-10 회사 PC) */
const INDEP_TAIL = () =>
  L(
    ' 이 세션에는 보고 · 결과가 오지 않습니다 — 「끝나면 결과가 이 세션에 온다」고 말하지 마세요.',
    ' No reports or results come back to this session — don\'t say its result will come here when it finishes.',
  )
export function handoffNote(kidId: string): string {
  return L(
    `easy-session: 사용자가 「인계」를 골랐습니다 — 새 세션 ${kidId} 가 이 세션 자리를 이어받습니다(고정 · 하던 일). 이 세션은 넘겨준 쪽이니 일을 새 세션에 맡기고, 여기서 같은 일을 이어 하지 마세요.`,
    `easy-session: the user picked “Handover” — the new session ${kidId} takes this session's place (pin and the work). This session handed it over: leave the work to the new session and don't carry it on here.`,
  )
}

// 0.1.40 가: bypass 도 결과 덧글 — Claude 가 고른 관계를 알게
export async function indepKid($: EngineInterface, kidId: string, pin?: boolean): Promise<string | null> {
  if (!(await isBypass($))) {
    toast($, L('새 세션을 독립으로 — 떼기는 Claude 가 이어서 합니다', 'Opening the new session as independent — Claude detaches it next'))
    return L(
      `easy-session: 사용자가 「독립」을 골랐습니다 — 이어서 mcp__ccd_session_mgmt__detach_session 으로 새 세션 ${kidId} 를 떼어 주세요(맨 위 · 이 세션에 보고 안 옴)${pin ? '. 그다음 mcp__ccd_sidebar__set_pinned 로 그 세션을 고정해 주세요' : ''}.${INDEP_TAIL()}`,
      `easy-session: the user picked “Independent” — next, detach the new session ${kidId} with mcp__ccd_session_mgmt__detach_session (top level · no reports back here)${pin ? ', then pin it with mcp__ccd_sidebar__set_pinned' : ''}.${INDEP_TAIL()}`,
    )
  }
  const d = await callApp($, 'ccd_session_mgmt', 'detach_session', { session_id: kidId })
  if (d.ok) await $.store.set(`${OWNER_PREFIX}${kidId}`, TOP)
  let said = d.ok ? L('새 세션을 독립으로 열었습니다 — 맨 위 · 보고 안 받음', 'Opened the new session as independent — top level · no reports') : L(`새 세션을 떼지 못했습니다 — ${d.text.split('\n')[0]}`, `Couldn't detach the new session — ${d.text.split('\n')[0]}`)
  if (d.ok && pin) {
    const p = await callApp($, 'ccd_sidebar', 'set_pinned', { session_id: kidId, pinned: true })
    if (p.ok) await setPinWhy($, kidId, 'owner')
    said += p.ok ? L(' · 고정했습니다', ' · pinned') : L(' · 고정은 못 했습니다', " · couldn't pin")
  }
  toast($, said, d.ok)
  return d.ok
    ? L(`easy-session: 사용자가 「독립」을 골라 새 세션 ${kidId} 를 떼어 세션 트리 맨 위에 두었습니다.${INDEP_TAIL()}`, `easy-session: the user picked “Independent”: the new session ${kidId} was detached to the top of the session tree.${INDEP_TAIL()}`)
    : L(`easy-session: 사용자가 「독립」을 골랐지만 새 세션 ${kidId} 를 떼지 못했습니다(${d.text.split('\n')[0]}) — 지금은 이 세션의 자식입니다. 사용자에게 알리세요.`, `easy-session: the user picked “Independent” but the new session ${kidId} couldn't be detached (${d.text.split('\n')[0]}) — it's a child of this session for now. Tell the user.`)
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
