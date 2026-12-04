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

// 줄마다 [관계] 단추 + 한 줄 풀이(고를 수 있는 것만 · 추천은 주 단추). pick = 관계 값('child' 등) 또는 'x'
export function drawOpenAsk(ui: Ui, card: OpenCard, pick: (value: string) => void) {
  const { Box, Text, Button } = ui
  return (
    <Box key="es-openask" flexDirection="column" borderStyle="round" borderColor="suggestion" paddingX={1}>
      <Box key="es-openask-head" columnGap={1} alignItems="center">
        <Box key="es-openask-title" flexGrow={1} flexShrink={1} minWidth={0} columnGap={1}>
          <Box key="es-openask-q" flexShrink={0}>
            <Text bold>{L('새 세션을 어떻게 열까요?', 'How should the new session open?')}</Text>
          </Box>
          <Box key="es-openask-t" flexShrink={1} minWidth={0}>
            <Text color="subtle" wrap="truncate-end">{L(`「${fitCells(card.title, 40)}」`, `“${fitCells(card.title, 40)}”`)}</Text>
          </Box>
        </Box>
        <Button key="es-openask-x" variant="secondary" dimColor label="✕" onPress={() => pick('x')} />
      </Box>
      {card.kinds.map(k => (
        <Box key={`es-openask-r-${k}`} columnGap={1} alignItems="center" minWidth={0}>
          <Button key={`es-openask-${k}`} variant={k === card.best ? 'primary' : 'secondary'} label={KIND_NAME[k]} onPress={() => pick(k)} />
          <Box key={`es-openask-w-${k}`} flexShrink={1} minWidth={0}>
            <Text color="subtle" wrap="truncate-end">
              {kindWhy(k, card.upName)}
            </Text>
          </Box>
        </Box>
      ))}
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
