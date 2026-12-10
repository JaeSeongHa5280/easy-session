// 새 세션 열기 관계 띠 카드(0.1.38 M6) · 「이 세션을 독립으로」 확인 카드(M7) 그리기 — panel.tsx 에서 나눔(공개본 한 파일 256 KiB 한도).
// 노트 panel.md#openAsk · panel.md#indepAsk. 누름 · 상태는 open.ts, 훅 잇기는 register.tsx
import type { EngineInterface } from 'claude-code'
import type { OpenCard, OpenKind } from '../types'
import { L } from './i18n'
import { fitCells } from './tree'

type Ui = ReturnType<EngineInterface['ui']['resolve']>

export const KIND_NAME: Record<OpenKind, string> = {
  get child() {
    return L('자식', 'Child')
  },
  get sibling() {
    return L('형제', 'Sibling')
  },
  get handoff() {
    return L('인계', 'Handover')
  },
  get indep() {
    return L('독립', 'Independent')
  },
}

/** 관계마다 한 줄 풀이 — 띠 카드 · 질문 창이 같이 쓴다. up = 위 세션 이름 */
export function kindWhy(k: OpenKind, up: string | null): string {
  if (k === 'child') return L('이 세션 밑 — 결과를 이 세션이 받아 이어 씁니다', 'Under this session — this session takes its result')
  if (k === 'sibling') return L(`위 세션${up ? ` 「${up}」` : ''} 밑 — 위 세션이 대신 엽니다`, `Under the session above${up ? ` “${up}”` : ''} — that session opens it`)
  if (k === 'handoff') return L('이 세션 자리를 이어받음 — 하던 일을 넘기고 멈출 때', "Takes this session's place — when you hand this work over and stop")
  return L('맨 위 — 아무도 결과를 받지 않습니다(다음 단계 일)', 'At the top — nobody takes its result (a next-stage job)')
}

/** 고정 스위치 key — register.tsx ui.message 가 받는다(앞머리는 panel.tsx QUICK_SWITCH 와 같아야 이지 컴팩트 훅이 넘긴다 — panel.md#onOff) */
export const OPEN_PIN_SWITCH = 'es-sw-open-pin'

/** 지금 고정 값 — 사람이 스위치를 안 건드렸으면 고른 관계의 처음 값(규칙) */
export function pinOf(card: OpenCard): boolean {
  return card.pin ?? card.pinBy[card.pick]
}

// [관계] 넷은 고르기만(고른 것 = 주 단추 · 처음 = 추천) · 고른 것 풀이 한 줄 · 「고정해서 열기」 스위치(pinCtl — panel onOff) + [취소] [열기].
// 띠 단추는 줄 높이보다 커서 줄마다 rowGap(0.1.38 은 간격 0 이라 단추가 겹침). pick = 관계 값('child' 등) · 'open' · 'cancel' · 'pin' · 'nopin'
// 0.1.40 마: card.kid 가 있으면 「카드 없이 열린 하위」 꼴 — 이미 열린 세션이라 물음 · 고정 이름 · 단추([그대로] [적용])만 다르다(노트 register.md#openAfter)
export function drawOpenAsk(ui: Ui, card: OpenCard, pick: (value: string) => void, pinCtl: unknown) {
  const { Box, Text, Button } = ui
  const why = kindWhy(card.pick, card.upName)
  const isAfter = card.kid !== undefined
  const mark = isAfter ? L('지금', 'as it is') : L('추천', 'recommended')
  return (
    <Box key="es-openask" flexDirection="column" rowGap={0.5} borderStyle="round" borderColor="suggestion" paddingX={1} paddingY={0.3}>
      <Box key="es-openask-head" columnGap={1} alignItems="center" minWidth={0}>
        <Box key="es-openask-q" flexShrink={0}>
          <Text bold>{isAfter ? L('카드 없이 열린 세션 — 어떻게 둘까요?', 'Opened without the card — how should it be?') : L('새 세션을 어떻게 열까요?', 'How should the new session open?')}</Text>
        </Box>
        <Box key="es-openask-t" flexShrink={1} minWidth={0}>
          <Text color="subtle" wrap="truncate-end">{L(`「${fitCells(card.title, 40)}」`, `“${fitCells(card.title, 40)}”`)}</Text>
        </Box>
      </Box>
      <Box key="es-openask-kinds" columnGap={1} rowGap={0.4} flexWrap="wrap" alignItems="center">
        {card.kinds.map(k => (
          <Button key={`es-openask-${k}`} variant={k === card.pick ? 'primary' : 'secondary'} label={KIND_NAME[k]} onPress={() => pick(k)} />
        ))}
      </Box>
      <Box key="es-openask-why" minWidth={0}>
        <Text color="subtle">{card.pick === card.best ? `${why} · ${mark}` : why}</Text>
      </Box>
      <Box key="es-openask-foot" columnGap={1} rowGap={0.4} flexWrap="wrap" alignItems="center">
        <Box key="es-openask-pin" columnGap={1} alignItems="center" flexGrow={1}>
          <Text color="subtle">{isAfter ? L('고정', 'Pin it') : L('고정해서 열기', 'Pin when opening')}</Text>
          {pinCtl as never}
        </Box>
        <Box key="es-openask-acts" columnGap={1} alignItems="center">
          <Button key="es-openask-cancel" variant="secondary" label={isAfter ? L('그대로', 'Leave it') : L('취소', 'Cancel')} onPress={() => pick('cancel')} />
          <Button key="es-openask-open" variant="primary" label={isAfter ? L('적용', 'Apply') : L('열기', 'Open')} onPress={() => pick('open')} />
        </Box>
      </Box>
    </Box>
  )
}

export function drawOpenPane(ui: Ui) {
  const { Box, Text } = ui
  return (
    <Box key="es-open-pane">
      <Text color="subtle">{L('입력창 위 카드에서 새 세션을 어떻게 열지 고르세요', 'Pick how to open the new session in the card above the input')}</Text>
    </Box>
  )
}

/** 독립 확인 카드 누름 — pick(고정할까) · close(✕ = 안 바꿈) */
export type IndepActs = { pick: (pin: boolean) => void | Promise<void>; close: () => void | Promise<void> }

export function drawIndepAsk(ui: Ui, isPinned: boolean, acts: IndepActs, el: string) {
  const { Box, Text, Button } = ui
  const body = L('앱에서 떼어 세션 트리 맨 위로 옮깁니다. 연 세션에 보고가 더는 안 가고 되돌릴 수 없습니다.', 'Detaches it in the app and moves it to the top of the session tree. Reports stop going to the session that opened it, and this can’t be undone.')
  const pinNote = isPinned ? L(' 떼면 앱이 고정을 뺍니다.', ' Detaching removes its pin in the app.') : ''
  return (
    <Box key={`es-indep-${el}`} flexDirection="column" borderStyle="round" borderColor="warning" paddingX={1}>
      <Box key={`es-indep-head-${el}`} columnGap={1} alignItems="center">
        <Box key={`es-indep-title-${el}`} flexGrow={1} flexShrink={1} minWidth={0}>
          <Text bold>{L('이 세션을 독립으로 바꿀까요?', 'Make this session independent?')}</Text>
        </Box>
        <Button key={`es-indep-x-${el}`} variant="secondary" dimColor label="✕" onPress={() => void acts.close()} />
      </Box>
      <Box key={`es-indep-body-${el}`}>
        <Text>{`${body}${pinNote}`}</Text>
      </Box>
      <Box key={`es-indep-q-${el}`} columnGap={1} alignItems="center" justifyContent="flex-end" flexWrap="wrap">
        <Text>{L('고정하시겠습니까?', 'Pin it?')}</Text>
        <Button key={`es-indep-yes-${el}`} variant="primary" label={L('예', 'Yes')} onPress={() => void acts.pick(true)} />
        <Button key={`es-indep-no-${el}`} variant="secondary" label={L('아니오', 'No')} onPress={() => void acts.pick(false)} />
      </Box>
    </Box>
  )
}
