// 사이드바 고정 · 그룹 — register.tsx 에서 나눔(0.1.36 M3 — 공개본 한 파일 256 KiB 한도). 노트 register.md#pinSplit
// 앱 도구 · 자료 폴더 같은 도우미는 register.tsx 에서 이름으로 불러온다(엔진 규칙 — $ 는 이 파일이나 모듈 안 파일에서 불러온 이름 함수에만 넘김, 0.1.36 시험에서 잼)
import type { EngineInterface, FsEntry } from 'claude-code'
import type { SessionMeta } from '../types'
import { L } from './i18n'
import { idOfFile, isKeyFile, jsonOf, asObj, parsePinAsks, pinAsksText, pinHelperOf, pinSnapOf, pinTopSweepOf, pinWatchStep, pinnedAboveOf, pinnedUnderOf, scopeOf, subtreeOf, withTree } from './meta'
import type { PinAsk, PinState, PinWhy } from './meta'
import { fitCells } from './tree'
import { AUTO_GROUP_KEY, PIN_WHY_PREFIX, appSelf, ask, bumpApp, callApp, dataDir, isBypass, log, refreshApp, selfAppId, storeLinks, toast } from './register'

async function storeOn($: EngineInterface, key: string): Promise<boolean> {
  return (await $.store.get(key).catch(() => undefined)) === 'on'
}

const appSid = (id: string, selfId: string | null): string => (id === selfId ? 'self' : id)
const firstLine = (text: string): string => fitCells(text.split('\n')[0] ?? '', 60)

// 같은 고정을 Claude 에게 맡긴 때 — 앱 메타가 따라오기 전 다시 누르면 두 번 보내지 않게(값 · 끼어들기)
let selfPinSent: { on: boolean; at: number } | null = null
const SELF_PIN_HOLD_MS = 20_000

export async function selfPin($: EngineInterface, on: boolean, askText: readonly string[], done: string, said: string): Promise<boolean> {
  const now = await $.clock.now()
  if (selfPinSent?.on === on && now - selfPinSent.at < SELF_PIN_HOLD_MS) {
    toast($, `${said}${L('이미 Claude 에게 맡겼습니다 — 곧 바뀝니다', 'Already handed to Claude — it changes shortly')}`)
    return false
  }
  const r = await callApp($, 'ccd_sidebar', 'set_pinned', { session_id: 'self', pinned: on })
  if (r.ok) {
    toast($, `${said}${done}`, true)
    return true
  }
  log($, `이 세션 고정 바로 부름 안 됨 — ${firstLine(r.text)}`)
  if (/Have Claude make the call|plugin's own code/i.test(r.text)) {
    const call = `mcp__ccd_sidebar__set_pinned(session_id "self", pinned ${on})`
    const text = L(
      `easy-session: 사용자가 easy-session 에서 이 세션의 ${on ? '고정을' : '고정 풀기를'} 골랐습니다. 데스크톱 앱이 auto 세션에선 플러그인 코드가 직접 못 하게 막아 대신 부탁합니다 — ${call} 를 한 번 불러 주세요. 하던 일이 있으면 그다음 이어 하세요.`,
      `easy-session: the user chose to ${on ? 'pin' : 'unpin'} this session in easy-session. The desktop app doesn't let a plugin's own code do it in auto mode, so easy-session asks you — call ${call} once. If you were in the middle of something, carry on after it.`,
    )
    const r2 = await $.prompt.submit({ text, wait: false }).catch(() => ({ drop: 'error' }))
    if (r2.drop === undefined) {
      selfPinSent = { on, at: now }
      toast($, `${said}${L('Claude 에게 바로 맡겼습니다 — 앱이 auto 세션에선 직접 못 하게 막습니다', 'Handed it to Claude — the app blocks plugins from doing it directly in auto mode')}`, true)
      return false
    }
    log($, `이 세션 고정을 Claude 에게 못 보냄 — ${r2.drop}`)
  }
  await ask($, askText, said)
  return false
}

// (DESIGN-features 3절) 저절로 고정 · 끝나면 풀기를 못 한다 → 자기 몫 파일 pin-asks/<이 세션>.json 에 부탁을 적고, 같은 세션 트리 위 가장 가까운 살아 있는 bypass 세션이 받아 한다
const PIN_ASK_DIR = 'pin-asks'
/** 3초 시계가 부탁 폴더를 다시 볼지 — 파일 이름 · 수정 시각 표시(바뀐 때만 받기를 돈다. 차례 끝은 늘) */
let pinAskSig = ''

export async function askPinHelp($: EngineInterface, selfId: string, ask: Omit<PinAsk, 'at'>): Promise<void> {
  const path = `${await dataDir($)}/${PIN_ASK_DIR}/${selfId}.json`
  const items = await $.fs.read(path).then(parsePinAsks, (): PinAsk[] => [])
  // 같은 세션 부탁은 새것 하나만(고정 뒤 풀기면 풀기가 남는다)
  await $.fs.write(path, pinAsksText([...items.filter(x => x.id !== ask.id), { ...ask, at: await $.clock.now() }]))
}

// 받는 세션이 보관됐거나 기록에 없으면 그 부탁은 버린다(다시 해도 안 됨). 앱 도구가 실패하면 남겨 다음 차례 끝에 다시
export async function takePinAsks($: EngineInterface, always = true): Promise<number> {
  const selfId = await selfAppId($)
  if (!selfId) return 0
  const dir = `${await dataDir($)}/${PIN_ASK_DIR}`
  const list = (await $.fs.list(dir).catch((): FsEntry[] => [])).filter(f => f.kind === 'file' && isKeyFile(f.name))
  const sig = list.map(f => `${f.name}:${f.mtimeMs}`).join('|')
  if (!always && sig === pinAskSig) return 0
  pinAskSig = sig
  if (list.length === 0) return 0
  const metas = await refreshApp($)
  if (metas.get(selfId)?.mode !== 'bypassPermissions') return 0
  const tree = withTree(metas, await storeLinks($))
  let n = 0
  for (const f of list) {
    const asker = idOfFile(f.name)
    const path = `${dir}/${f.name}`
    const items = parsePinAsks((await $.fs.read(path).catch(() => null)) ?? '')
    if (items.length === 0 || pinHelperOf(asker, tree) !== selfId) continue
    const gone: PinAsk[] = []
    for (const it of items) {
      const target = metas.get(it.id)
      if (!target || target.isArchived) {
        gone.push(it)
        continue
      }
      const res = await callApp($, 'ccd_sidebar', 'set_pinned', { session_id: it.id === selfId ? 'self' : it.id, pinned: it.what === 'pin' })
      if (!res.ok) continue
      await setPinWhy($, it.id, it.what === 'pin' ? (it.why ?? 'child') : null)
      gone.push(it)
      n++
    }
    if (gone.length === 0) continue
    // 그 사이 부탁한 세션이 새 줄을 적었을 수 있어 다시 읽고 한 줄만 뺀다
    const left = parsePinAsks((await $.fs.read(path).catch(() => null)) ?? '').filter(x => !gone.some(g => g.id === x.id && g.at === x.at && g.what === x.what))
    await $.fs.write(path, pinAsksText(left))
  }
  if (n > 0) {
    log($, `auto 세션 부탁으로 고정 · 풀기 ${n}개를 했습니다`)
    await bumpApp($)
  }
  return n
}

// 기록이 없는 고정(0.1.6 전 · 사이드바 손 고정)은 오케면 주인, 그 밖은 사람으로 보고 저절로 풀지 않는다(meta.md#sessionClean pinWhyOf)
export async function setPinWhy($: EngineInterface, id: string, why: PinWhy | null): Promise<void> {
  await (why === null ? $.store.delete(`${PIN_WHY_PREFIX}${id}`) : $.store.set(`${PIN_WHY_PREFIX}${id}`, why)).catch(() => {})
}

export async function pinWhys($: EngineInterface): Promise<Map<string, PinWhy>> {
  const out = new Map<string, PinWhy>()
  for (const key of await $.store.keys().catch((): string[] => [])) {
    if (!key.startsWith(PIN_WHY_PREFIX)) continue
    const v = await $.store.get(key).catch(() => undefined)
    if (v === 'owner' || v === 'child' || v === 'user') out.set(key.slice(PIN_WHY_PREFIX.length), v)
  }
  return out
}

// ── 사이드바 그룹으로(0.1.6 — 사용자 11-04 02:1x 「주인 그룹 + 없으면 만듦」). 노트: register.md#sessionClean ─────────────────
export type SideInfo = { group: string | null; pinned: boolean; title: string }

export async function sideInfo($: EngineInterface, id: string, selfId: string | null): Promise<SideInfo | null> {
  const r = await callApp($, 'ccd_session_mgmt', 'get_session', { session_id: appSid(id, selfId) })
  const j = r.ok ? jsonOf(r.text) : null
  if (!j) return null
  const g = asObj(j.group)
  return { group: typeof g?.id === 'string' ? g.id : null, pinned: j.pinned === true, title: typeof j.title === 'string' ? j.title : '' }
}

/** 이름이 같은 그룹이 있으면 그 id, 없으면 만든다 — 못 하면 null */
async function groupNamed($: EngineInterface, name: string): Promise<string | null> {
  const list = await callApp($, 'ccd_sidebar', 'list_groups', {})
  const groups = list.ok ? ((): unknown[] => { try { return JSON.parse(list.text) as unknown[] } catch { return [] } })() : []
  for (const g of groups) {
    const o = asObj(g)
    if (o && o.name === name && typeof o.id === 'string') return o.id
  }
  const made = await callApp($, 'ccd_sidebar', 'create_group', { name })
  return made.ok ? (/cg-[0-9a-f-]{36}/.exec(made.text)?.[0] ?? null) : null
}

/** 그룹에 넣는다 — 앱이 고정을 풀어서(도구 설명) 고정돼 있던 세션은 넣은 뒤 다시 고정한다 */
async function fileInto($: EngineInterface, ids: readonly string[], group: string, pinned: ReadonlySet<string>, selfId: string | null): Promise<void> {
  if (ids.length === 0) return
  const r = await callApp($, 'ccd_sidebar', 'move_sessions', { session_ids: ids.map(id => appSid(id, selfId)), group_id: group })
  if (!r.ok) {
    toast($, L(`사이드바 그룹에 못 넣었습니다 — ${firstLine(r.text)}`, `Couldn't put it in the sidebar group — ${firstLine(r.text)}`))
    return
  }
  for (const id of ids) if (pinned.has(id)) await callApp($, 'ccd_sidebar', 'set_pinned', { session_id: appSid(id, selfId), pinned: true })
}

// 다른 그룹에 둔 세션(사람이 넣은 주제 그룹)은 안 옮긴다 — 그룹 없는 세션만. 설정이 켜졌고 bypass 세션일 때만(앱 동작)
// 기준은 세션 트리 뿌리(패널 세션 트리로 가장 위 살아 있는 세션) — 곁가지가 자식을 열어도 곁가지 이름 그룹을 만들지 않는다(0.1.6 출고 뒤 advisor 가 잡음:
// 그룹 없는 메인 오케 세션 트리의 곁가지 「[관리 프로그램 칸 내용] …」가 자식을 열면 그 이름 그룹이 생겨 세션 트리가 갈라질 뻔했다)
export async function groupTree($: EngineInterface, ownerId: string, ids: readonly string[]): Promise<void> {
  if (!(await storeOn($, AUTO_GROUP_KEY)) || !(await isBypass($))) return
  const selfId = await selfAppId($)
  const s = await appSelf($)
  const tree = s ? withTree(s.metas, await storeLinks($)) : new Map<string, SessionMeta>()
  let root = ownerId
  const seen = new Set([ownerId])
  for (let at = tree.get(ownerId)?.parent ?? null; at !== null && !seen.has(at) && tree.has(at); at = tree.get(at)?.parent ?? null) {
    seen.add(at)
    if (tree.get(at)?.isArchived !== true) root = at
  }
  const top = await sideInfo($, root, selfId)
  if (!top) return
  const move: string[] = []
  const pinned = new Set<string>()
  let group = top.group
  let members = [ownerId, ...ids]
  if (group === null) {
    // 뿌리에 그룹이 없으면 뿌리 [범위] 이름 그룹을 찾거나 만들어 뿌리 · 그 세션 트리의 그룹 없는 살아 있는 세션을 다 넣는다(세션 트리가 갈라지지 않게)
    const name = scopeOf(top.title)
    group = name ? await groupNamed($, name) : null
    if (group === null) return
    move.push(root)
    if (top.pinned) pinned.add(root)
    members = [...members, ...[...subtreeOf(tree, root)].filter(id => tree.get(id)?.isArchived !== true)]
  }
  for (const id of new Set(members)) {
    if (id === root) continue
    const info = await sideInfo($, id, selfId)
    if (!info || info.group !== null) continue
    move.push(id)
    if (info.pinned) pinned.add(id)
  }
  await fileInto($, move, group, pinned, selfId)
}

/** 떼기 전에 잰 그룹 · 고정으로 되돌린다 — 떼면 그룹이 빠진다(11-03 20:09 잼). 설정이 켜졌을 때만 */
export async function regroupDetached($: EngineInterface, before: ReadonlyMap<string, SideInfo>): Promise<void> {
  if (!(await storeOn($, AUTO_GROUP_KEY))) return
  const selfId = await selfAppId($)
  const byGroup = new Map<string, string[]>()
  for (const [id, s] of before) if (s.group !== null) byGroup.set(s.group, [...(byGroup.get(s.group) ?? []), id])
  const pinned = new Set([...before].filter(([, s]) => s.pinned).map(([id]) => id))
  for (const [group, ids] of byGroup) await fileInto($, ids, group, pinned, selfId)
}

/** 스위치를 켤 때 한 번 — 이 세션의 세션 트리(이 세션이 주인인 묶음)를 그룹으로 */
export async function groupOwnTree($: EngineInterface): Promise<void> {
  const s = await appSelf($)
  if (!s) return
  const tree = withTree(s.metas, await storeLinks($))
  const ids = [...subtreeOf(tree, s.selfId)].filter(id => id !== s.selfId && tree.get(id)?.isArchived !== true)
  await groupTree($, s.selfId, ids)
}

// ── 고정은 세션 트리 위쪽 하나만(0.1.36 M3 — 사용자 12-03 고르기 카드 셋: 위 하나만 · 아래는 상관없이 전부 · 손 고정도). 노트 register.md#pinTop ──
// 처음 값 끔(앱 그대로 — 정본 9절 「처음 값은 엔진 그대로」). 순수 셈은 meta.md#pinTop
export const PIN_TOP_KEY = 'pinTop'

export async function pinTopOn($: EngineInterface): Promise<boolean> {
  return storeOn($, PIN_TOP_KEY)
}

const sessionsWord = (n: number): string => (n === 1 ? 'session' : 'sessions')

/** ① 새 자식을 저절로 고정하지 않을까 — 스위치가 켜졌고 연 세션(selfId)이나 그 위가 고정 */
export async function pinnedOver($: EngineInterface, selfId: string): Promise<boolean> {
  if (!(await pinTopOn($))) return false
  const tree = withTree(await refreshApp($), await storeLinks($))
  const me = tree.get(selfId)
  return (me?.isStarred === true && !me.isArchived) || pinnedAboveOf(selfId, tree) !== null
}

// 바로 푸는 것은 bypass 세션만, 아니면 위 bypass 세션에 부탁(없으면 알림). 푼 수(부탁 · 알림은 0)
export async function unpinUnder($: EngineInterface, id: string): Promise<number> {
  if (!(await pinTopOn($))) return 0
  const selfId = await selfAppId($)
  if (!selfId) return 0
  const links = await storeLinks($)
  const tree = withTree(await refreshApp($), links)
  const succ = links.succ.get(id)
  const targets = pinnedUnderOf(id, tree, succ ? [succ] : [])
  const k = targets.length
  if (k === 0) return 0
  if (!(await isBypass($))) {
    if (pinHelperOf(selfId, tree) === null) {
      toast($, L(`아래 세션 고정 ${k}개는 사이드바에서 풀어 주세요 — 권한 무시 세션에서만 저절로 풉니다`, `Unpin the ${k} ${sessionsWord(k)} below in the sidebar — that happens automatically only in a Bypass session`))
      return 0
    }
    for (const t of targets) await askPinHelp($, selfId, { what: 'unpin', id: t, why: null })
    toast($, L(`아래 세션 고정 ${k}개 풀기를 위 권한 무시 세션에 맡겼습니다`, `Left unpinning ${k} ${sessionsWord(k)} below to a Bypass session above`))
    return 0
  }
  let n = 0
  for (const t of targets) {
    const r = await callApp($, 'ccd_sidebar', 'set_pinned', { session_id: appSid(t, selfId), pinned: false })
    if (!r.ok) continue
    await setPinWhy($, t, null)
    n++
  }
  if (n > 0) {
    toast($, L(`아래 세션 고정 ${n}개도 풀었습니다`, `Also unpinned ${n} ${sessionsWord(n)} below`), true)
    await bumpApp($)
  }
  return n
}

export async function pinTopSweep($: EngineInterface): Promise<void> {
  if (!(await isBypass($))) {
    toast($, L('지금 쌓인 고정 정리는 권한 무시 세션에서 켤 때만 합니다 — 사이드바에서 풀어 주세요', 'Clearing the pins already stacked up happens only when you turn this on in a Bypass session — unpin them in the sidebar'))
    return
  }
  const selfId = await selfAppId($)
  const links = await storeLinks($)
  const tree = withTree(await refreshApp($), links)
  let n = 0
  for (const t of pinTopSweepOf(tree, links.succ)) {
    const r = await callApp($, 'ccd_sidebar', 'set_pinned', { session_id: appSid(t, selfId), pinned: false })
    if (!r.ok) continue
    await setPinWhy($, t, null)
    n++
  }
  toast($, n > 0 ? L(`고정 정리: 위가 고정된 세션 ${n}개의 고정을 풀었습니다`, `Pin cleanup: unpinned ${n} ${sessionsWord(n)} whose session above is pinned`) : L('고정 정리: 풀 고정이 없습니다', 'Pin cleanup: nothing to unpin'), n > 0)
  if (n > 0) await bumpApp($)
}

let pinBase = new Map<string, PinState>()
let pinPrev = new Map<string, PinState>()

export function resetPinWatch(): void {
  pinBase = new Map()
  pinPrev = new Map()
}

export async function watchPins($: EngineInterface): Promise<void> {
  if (!(await pinTopOn($))) {
    resetPinWatch()
    return
  }
  const cur = pinSnapOf(await refreshApp($))
  const step = pinWatchStep(pinBase, pinPrev, cur)
  pinBase = step.base
  pinPrev = cur
  if (step.flips.length === 0 || !(await isBypass($))) return
  for (const id of step.flips) await unpinUnder($, id)
}
