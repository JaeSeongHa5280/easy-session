# Changelog

All notable changes to easy-session. Versions follow [Semantic Versioning](https://semver.org/). [한국어](CHANGELOG.ko.md)

**Update:** send Claude `Update this plugin: easy-session (claude plugin marketplace update easy-session, then claude plugin update easy-session@easy-session)`, or run those two lines in a shell, then restart Claude — see [Update](README.md#update).

## [0.1.44] — 2026-12-22

### Fixed
- **Dollar amounts use each session's own model** — the ❄ cost of waking a session and the estimate for accepting held reports now use the list price of that session's model. Up to 0.1.43 every session was priced as Opus, so Sonnet 5.6 and 5.5 sessions came out at twice the real cost and Fable 5.2 sessions too low. Amounts for Opus 5.6 and 5.5 sessions are the same as before. A model that isn't in the table yet uses the price of the newest model in its family.
- **Negative amounts on small sessions** — a cold session with less than 45,000 tokens of context could show an amount like `$-0.11`.

## [0.1.43] — 2026-12-22

### Changed
- **Checked with Claude Opus 5.6 and Sonnet 5.6** — all tests run on Claude Code 2.1.354, the version that adds both models. A 5.6 session shows as "Opus 5.6" or "Sonnet 5.6" on the ❄ card that suggests compacting first, and Claude Code still picks up `ultrathink` with both. Nothing on screen or in how it works changed from 0.1.42.
- **Which price the dollar amounts use** — now stated in the README. Amounts use Opus 5.6's rates (the same as Opus 5.5's) whatever model a session runs. Sonnet 5.6 and 5.5 cost half as much, so amounts for those sessions come out at twice the real cost.

## [0.1.42] — 2026-12-21

### Changed
- **Suggested-task cards are blocked** — when Claude tries to make a suggested-task card, easy-session refuses it. Pressing such a card made the app open the session right away, without the opening card, so you couldn't pick the relation or the pin. Instead Claude asks you in one line whether to do it in a new session, and if you say yes the opening card comes up.
- **Pinning and unpinning this session right away** — it now tries the app right away outside Bypass permissions too. When the desktop app sends it back in auto mode ("Have Claude make the call"), easy-session hands the request straight to Claude instead of the prompt box, and Claude pins it — no need to send anything, at the cost of one request to Claude.
- **The pin stays put when you change the relation** — on the opening card, switching between Child, Sibling, Handover and Independent no longer moves the **Pin when opening** switch. Before, unless you had pressed the switch yourself, it jumped to each relation's own default — for example, a switch that was on turned off when you picked Independent.

### Removed
- **The advisor features** — Claude Code's advisor shuts down on 2027-01-05, so every advisor feature in easy-session is gone: the advisor chip on the line above the input (the figure, the model choice, the count and cost), the fable confirm card, the Advisor tile in Session tools (nine tiles become eight), the advisor choice in Settings, the advisor rate-limit notice, and reading easy-compact's advisor file. The Settings group **Screen · advisor** is now **Screen**. The line above the input starts with Pin, `ultrathink` and Forward. If your saved list of items still has advisor, just that item drops out quietly. Advisor data written before (`advisor/` in the data folder) isn't deleted, and is no longer read or written; after `/clear` in a VS Code or terminal session it isn't copied either.

## [0.1.41] — 2026-12-10

### Fixed
- A session a suggested-task card started with this conversation carried over (a fork the app makes) didn't get the "Opened without the card" card. 0.1.40 took such a session for a fork you made yourself and didn't ask. Now only forks you make in the sidebar are skipped.

## [0.1.40] — 2026-12-10

### Added
- **Asks about a session that opened without the card** — a session opened without going through Claude, such as with **Start session** on a suggested-task card, never passes the opening card. When one appears under this session, a card above the input comes up about 20 seconds later. Pick **Child** or **Independent**, set the **Pin it** switch and press **Apply**; **Leave it** closes the card without changing anything. Forks you make yourself aren't asked about.

### Changed
- **Waiting on the opening card** — after 10 minutes without an answer, the card closes and Claude Code's question dialog asks instead. The desktop app ends a turn that has waited about 16 minutes with no output; when that happened, the session didn't open and the sidebar could keep a "session not found" row. The question dialog isn't ended this way (checked on 2026-12-10 with an 18-minute wait in the desktop app).
- **Claude is told when you open as Independent or Handover** — the result Claude reads gets one line: with Independent, that no reports come back to this session; with Handover, that the new session takes this session's place. Before, Claude could say the result would come back here even for an independent session.
- **Why it couldn't ask** — when neither the card nor the question dialog can be shown, a notice says why, and the result Claude reads carries the same reason.

### Fixed
- In a narrow panel, the text of a Now line wrapped at one or two characters wide. When the text gets narrow, the buttons now move to the next line, on the right.

## [0.1.39] — 2026-12-09

### Changed
- **The card for opening a new session** — the relation buttons (Child, Sibling, Handover, Independent) now only pick instead of opening right away. The suggested one is picked already, and a line under them explains the one picked. A **Pin when opening** switch on the bottom row settles whether the new session gets pinned, and **Open** opens it as picked.
  - The switch starts where Settings' *Pin automatically* and *Pin only the top session* put it. Handover starts on when this session is pinned; Independent starts off. Handover with the switch off doesn't move the pin; Independent with it on pins the session after detaching it.
  - Picking Sibling passes the pin choice along with the request to the session above.
- **Cancel** — **Cancel** on the card doesn't open the session and tells Claude to ask you what to do. In the phone's question dialog, Cancel is an option when there are three relations or fewer; with four, type "Cancel" as your own answer. The ✕ in the card's header is gone.
- **Waiting** — the card no longer opens the session by itself after 10 minutes without an answer. It stays until you answer, and Claude's turn waits too. Stopping the turn closes the card as a cancel.

### Fixed
- The four buttons on the new-session card were stacked with no gap between rows and ran into each other in the desktop app.
## [0.1.38] — 2026-12-05

### Added
- **Asks how to open a new session** — when Claude is about to open a new session, a card above the input asks how it relates to this one before it opens: **Child** (under this session — this session takes its result), **Sibling** (under the session above — that session opens it), **Handover** (takes this session's place) or **Independent** (at the top of the session tree — no session takes its result). Only the choices that fit are shown, and the suggested one is the primary button (Handover when the new title is a next round, Independent when this session has ended, Child otherwise). ✕, or no answer for 10 minutes, opens it as 0.1.37 did. When Claude opens several sessions in one turn, only the first asks.
  - Sibling doesn't open it here: it asks the session above to open it. If the session above opens one with the same title within 30 minutes, it doesn't ask again.
  - Independent detaches the new session in the app and puts it at the top — right away when this session is in Bypass permissions, otherwise Claude detaches it.
  - When you're reading on your phone, it asks in Claude Code's question dialog instead of the card. A run with nobody to answer doesn't ask and opens a child (Independent when this session has ended).
- **Make this session independent** — the panel's **Detach** is now **Independent** (Change in the Role tile, and the Close row of the Archive tile). Pressing it puts a confirm card in that tile: *Make this session independent?* — it detaches it in the app and moves it to the top of the session tree; reports stop going to the session that opened it, and it can't be undone. *Pin it?* **Yes** · **No** on the same card settles the pin in the same step, and ✕ leaves it as it is. In Bypass permissions it happens right away; in other modes it puts an instruction in the prompt box. The line above the input can have an **Independent** chip too (Settings — off at first, shown only in a session with a session above).

### Changed
- **Chip names on the line above the input** — the icon chips (Session panel, Pin, Independent, `ultrathink` and the commands) now show their names from the start (Pin shows *Pin* or *Unpin*). **Show chip names** in Settings → On the line above the input, or the **Aa** chip at the end of the line, switches to icons only — for every session. With icons only, a name shows when you hover. The advisor, Forward and Screen chips, which show a value, always keep their names.
- **Two groups on the line above the input** — the chips are in two groups: actions (Session panel, Pin, Independent, `ultrathink`, commands) and values (advisor, Forward, Screen, Aa). When the line is too long it wraps between the groups first, onto two lines.
- **No "…" at the end of chips above the input** — the pressable area of a chip was wider than the chip, so a small "…" showed at its end; it now matches the panel's command chips.
- **Why an advisor call failed** — in the panel's advisor tile, *Failed* gets a reason: rate limit, overloaded, timed out, uses spent, too long or unavailable. Once the panel has read the log, hovering the advisor chip above the input adds *N failed*.
- **Advisor rate-limit notice** — when the advisor hits its rate limit (`too_many_requests`), the session gets one notice: Claude is going on without advice, and you can switch it to opus or turn it off in the advisor chip above the input. Nothing switches by itself. When the server doesn't call the advisor at all, nothing is logged, so there's no notice.
- **Send buttons in a narrow panel** — when the kind picker and **Send** · **Cancel** wrap onto two lines (mostly in English), the buttons stay at the right end.

## [0.1.37] — 2026-12-05

### Added
- **What one advisor call costs** — the advisor chip above the input adds an estimate for one call with the advisor model you picked: *2× · $3.10 · ~$1.37 per call*. With no calls yet it shows only *~$1.37 per call*. The advisor reads the whole conversation without the cache every time it's called, so one call costs more as the context grows. easy-compact (2.2.0 or later) works it out from the current context — reading it uncached plus about 10k tokens of answer — and hovering shows how. It isn't shown when the advisor doesn't apply to this session's model. Without easy-compact, or before 2.2.0, nothing changes.

## [0.1.36] — 2026-12-03

### Added
- **Pin only the top session** (Settings → New child sessions — off at first) — when it's on, only the top of a session tree stays pinned. If a session above is pinned, new child sessions aren't pinned automatically. Pinning, unpinning, ending or archiving a session unpins every session below it, whoever pinned them (from the panel, Archive all, an archive Claude makes, or an end line on the board). Pins you change by hand in the sidebar are followed within seconds while a Bypass-permissions session is open in a window. Turning it on clears, once, the pins of sessions whose session above is pinned. Up to 0.1.35 a child pinned automatically stayed pinned until it wrote its end line on the board, so pins piled up in the sidebar.

## [0.1.35] — 2026-11-27

### Changed
- **"Not done" and "All" on the Below tile** — rows below that ended or show Done and have nothing to handle (held reports, needs input, looks done) start hidden. Switch with **Not done N** and **All N** at the top of the tile (your choice is kept). Rows with something to handle never fold into "More". Rows keep the order they were opened in.
- **Accept or reject every held report from below** — when two or more sessions below have held reports, the top of the tile has **Accept everything** and **Reject everything** (asks once before deleting) with the accept estimate. Up to 0.1.34 you opened **⋯** on each row.
- **⋯ is a gray button, Go moved into ⋯** — every row below shows **⋯** as a gray button. **Go** is on the "Go to" line at the top of the opened **⋯**. The role icon at the start of the row is gone (orchestrators below get an "Orchestrator" tag).
- **Counts say what they count** — the Below tile's bottom line reads "N held" ("N need input" when a session below waits). The cumulative received count of 0.1.34's "N · in N" is gone. A row's "N received" now reads "N held".
- **Lighter with many sessions below** — **⋯** on a row shows the three latest held reports, plus a "N more" line. Rows are lighter too. With 16 sessions below, opening **⋯** on a row with many reports used to pass the drawing limit and close; it now opens.

## [0.1.34] — 2026-11-26

### New
- **Say whether a message wants an answer** — a message between sessions now starts its first line with one of three kinds: **Notice** (send and done — the default), **Reply wanted** (asks the receiving session to reply once) and **Back-and-forth** (the two sessions go back and forth, up to 3 sends without you). Until 0.1.33 a message had no kind, so Claude would wait for an answer even to a message that only meant to tell. In the panel, pick the kind under the send box; it goes back to Notice after each send. What easy-session sends or asks Claude to send for you with a send signal or ➤ starts with [Notice], and the hint for sending up tells Claude to add a kind.
- **Claude's sends need a kind** — with session rules on, in a desktop app session, a `SendMessage` or `send_message` by Claude is refused with what to do when its first line has no kind, when a Notice also asks to be told when the receiver goes idle (`notify_when_idle`), or when it would be the fourth Back-and-forth to one session before you write again.
- **The receiving side is told the kind** — Claude in the session that gets the message has one line for it: for a Notice, don't reply to the sender unless you ask; for Reply wanted, reply once with [Notice]. Sent messages show their kind, and a Back-and-forth shows the count, like *Back-and-forth 2/3*.

## [0.1.33] — 2026-11-24

### Changed
- **A clearer note when the advisor can't be switched** — when this conversation is tied to another advisor model, the note now reads "Can't switch to Opus 5.5 — this conversation is tied to Fable 5.2; you can switch after /compact or /clear". In 0.1.32 it read "This conversation keeps Fable 5.2 until /clear or /compact, so nothing changed", as if easy-session had chosen not to switch. The card that asks before fable now says the same.

## [0.1.32] — 2026-11-24

### Changed
- **Fewer buttons to press** — each panel row keeps one gray button for its main action; the rest are text buttons. A Below row's actions are split into two lines, **Messages** and **Wrap up**, and the row's "Accept N" button became **N received ›** on the second line, which opens them for **Accept all**. **Detach** is a red-bordered warning button.
- **The card before Archive or End opens under the row you pressed** (0.1.31 showed it at the top of the Below tile). Its head reads "Before you end — <title>", so what it asks comes first, and the count of leftover messages is taken again each time it draws.
- **A *Held* line in the Above tile** — when reports of yours are still waiting in the receiving box of the session above, it shows how many.
- **A top-level solo session that opens sessions below** — **Now** asks "make this the main session?" with **Make main**, and the role tile shows **Make main** at the top too (0.1.31 asked "make this an orchestrator?", which surprised by making it the main).
- **The advisor is per session** — from Claude Code 2.1.330, the advisor easy-session changes applies to that session only. The default in your settings file stays as it is; type `/advisor <model>` in the input yourself to change it. The cell above the input and Settings show the value set for the session. A change that can't apply to this conversation until /clear or /compact (between models, in a conversation that already has the advisor on) is set back to the previous value with a note — two `/advisor` lines are left in the conversation.
- **The panel's first draw leaves archived sessions for later** — it draws without reading the records of archived sessions, then reads them once and draws again. Archived rows below can be missing for a moment on that first draw.

### Fixed
- **Picking an advisor didn't stick, and the note was garbled** — on Claude Code 2.1.330 the picked value didn't stay in the cell, and the note read like "Set the advisor to Opus 5.5 for this session — run /advisor …".
- **Hover tips piled up and stayed** — the tips on the line above the input and in the panel now work as in easy-compact: no tip left behind after a press, no tips stacked on each other.
- **End and Archive on a Below row looked like they did nothing** — the card they open showed at the top of the tile, out of sight (see "under the row you pressed" above). Each press now leaves one line in `diag/pane-events.json` in the data folder (not shown on screen).

## [0.1.31] — 2026-11-23

### New
- **No more messages dropped over permission modes** — when the receiving session is in Bypass permissions or plan mode and this one isn't, the app holds a message Claude sends and drops it after a few minutes. Now **Send** in the Above tile shows three choices in place of the send box there: **Send as a card**, **Lower it to Auto, then send** (after its turn ends if it is working — if it can't be lowered within 30 minutes, the text stays as a card) and **Raise this session to Bypass**. When the receiver is a parent that holds reports in its panel, the text goes there as a card without asking. When Claude tries such a send itself, it is refused with what to do instead (write it in the last answer, set its own child session to Auto, or ask you).
- **Permission modes below · All below to Auto** — the Below tile shows a *Modes* line with the counts, and each row's mode and last activity. In a main or orchestrator session, **All below to Auto** at the right of that line sets the sessions below in Bypass permissions to Auto (after their turn if they are working; sessions put under this one only in the session tree are asked about once).
- **Tidy ended** — when sessions below have ended, the Below tile gets a **Tidy ended** box. In Bypass permissions **Tidy** unpins and archives them all at once; in any other mode it offers **Switch this session to Bypass** (the app's approval card once) or **Ask Claude row by row**.
- **Asks about leftover messages before archiving or ending** — before Archive, End or Archive all on another session, when messages are left with it (ones it sent that you haven't taken, ones you sent it that it hasn't read), a card asks first: **Take and archive**, **Delete and archive** or **Keep and archive**. What you chose is left as one line in the conversation.
- **Accept everything · Reject everything** — when a tile holds messages from two or more senders, a line at the top shows "N senders · M messages" with **Accept everything** (one turn) and **Reject everything** (it asks once — "Deletes M messages — can't be undone" — before deleting).
- **Add info on sessions you name** — Settings → Messages. When your own message names another session by its title, Claude gets one line on it (title, id, permission mode, working or idle, above or below, and more). Off at first.
- **Looks done** — a row in the Below tile whose session's last answer ends with both closing lines, Remaining and Decisions, saying none gets *Looks done* and **End**. The end is recorded only when you press it.
- **A top-level solo session that opens sessions below** — **Now** asks "make this an orchestrator? At the top, it becomes the main".

### Changed
- **Session rules (send check)** — when the receiving session has been idle for more than 60 minutes, the send stops once with a note that waking it re-reads everything from the start (the same send again goes through). A send by a title that two or more live sessions share is stopped with a request to use the `local_` id.
- **Messages of archived sessions** — kept messages from an archived session show *Archived* on their card, and a sent message to an archived session shows *Receiver archived*.
- **Delete all → Reject all** — the button at the head of a sender's held reports now matches the single **Reject**.

### Fixed
- **Panel stuck on "Nothing to show yet"** — when drawing the panel fails, it still draws "Sessions · Loading — drawing again shortly" and draws again soon. When the screen is attached but nothing was drawn, it draws again after 3, 6 and 12 seconds. The reasons go to `diag/pane-events.json` in the data folder (last 200 lines, not shown on screen).

Bug report 2026-11-20 applied — the session rules' idle-session and shared-title checks, **Now** when a top-level solo session opens sessions below, and one line in the guide on when a session counts as ended.

## [0.1.30] — 2026-11-20

### Changed
- **Korean wording** — code comments and the Korean changelog now use 「세션 트리」 (session tree) for the sessions above and below one another. The screen and behavior are the same as 0.1.29.

## [0.1.29] — 2026-11-20

### New
- **English interface** — Settings → Screen · advisor → **언어 · Language**: Auto, 한국어 or English. The panel, the line above the input, notices, confirmation cards and the lines easy-session adds for Claude (instructions in the prompt box, relation lines, the Screen line, rule lines) follow it. Auto takes the first of Claude Code's `language` setting (project, then user), the desktop app's language and your OS language — Korean when that one is Korean, English otherwise — and checks again every 30 seconds. The version drawer reads this changelog in the chosen language. easy-session still recognizes its own instructions written in either language. Kept as they are in both: title forms (`N차`), the board's end line (`끝:`), the Korean words behind the plain-words hints, and the `결정할 것:` line behind the Decision tag.
- **Version button in the panel** — the session panel's top row gets a version button at its right end (a dim `v0.1.29` most of the time). It opens a drawer with **Check for updates** and **Update**, and what changed in each newer version. It checks only when you press it; when its commands can't run, **Put in prompt box** hands the update to Claude. When a check fails, the reason gets the whole line and **Try again** and **Output ▸** go on the line below.
- **First-run card** — if you've never changed the new-child-session settings or child reports, Session tools in a desktop app session shows *Start with the recommended settings?* once. **Turn on recommended** turns on three: hold child reports in the panel, pin new child sessions and unpin them when they're done, and group them in the sidebar (detach and `ultrathink` in the first message stay off). **Keep the app's way** changes nothing. Either way it doesn't come back; until you press one, the app's way stays.
- **New child sessions preview** — Settings → New child sessions starts with **Preview · sidebar**: a small drawing of how the sidebar looks with the current values when a parent opens two children (the pinned area, the group, where detached ones go, child reports). It changes as you flip a switch.
- **.md locks** — Settings → .md locks. With **See and release .md locks** on (off at first), each lock in the locks folder (`<Claude config folder>/locks` at first) shows its target, time left, owner session and intent, with **Release**. Release doesn't delete the file; it sets the end time to now. When the owner session is archived or ended, its lock is released at the end of a turn — no need to ask in the chat.
- **Deeper session trees** — when a row in the Below tile has sessions under it, it gets **› N below** (*N need input* when one waits). Press it to open them as indented rows.
- **Main row in the Above tile** — when the main isn't the session directly above, the Above tile gets a Main row with **Send** and **Go**.
- **`>>up` signal** — end your message with `>>up` (or `>>위`) and the answer goes to the session directly above when the turn ends.
- **Pin and unpin for auto-mode sessions** — when an auto-mode session should pin a new child, or unpin one that ended, a Bypass-permissions session above it in the same session tree does it at the end of that session's turn. With none above, nothing changes.
- **"may be held" line** — when the receiving session's permission mode differs from the sender's, the instruction and notice for Send, Forward and `>>` get one more line. Nothing is blocked.

### Changed
- **Main** — the main is the orchestrator at the top of its session tree. Each session tree has its own, so one computer can have several. `>>main`, Forward's Main, the role chip and the relation lines all use this. A main with no sessions below goes back with **Step down** in the Role card.
- **The prompt box sends only upward** — Forward picks Above or Main, and the signals are `>>up` and `>>main` (`>>위` · `>>메인`). `>>name` isn't sent; a one-line notice says so. For any other session, ask Claude to send it.
- **Where detached sessions go** — a session you detach yourself, from the panel or the sidebar, goes to the top of easy-session's session tree too. A new child detached automatically stays under its parent. When a detached session hands over, the next round takes over its place at the top.
- **Tile badges** — pressing the orange number on a tile's corner opens that tile too.
- **Archive tile** — the current state (Pin, Remote Control, Ended) is switches, and actions (Clean up, Tidy title, Archive, Detach) are buttons. When the Remote Control state can't be read, its switch is dimmed with *Can't read the state*. Turning Ended on asks once. The Tidy up tile in VS Code and a terminal works the same way.
- **Child reports value** — the Korean name of Hold in the panel got shorter, as it was cut off in a narrow panel.
- **"Session tree"** — the relation lines, Settings explanations and the handover instruction say "session tree" throughout.
- **fable confirmation card** — updated to Fable 5.2 rates: twice Opus 5.5 (list price $8 input · $40 output per million tokens). On a subscription it uses more of the 5-hour allowance than Opus 5.5.
- **`/fork` and `/rewind` chips** — in the desktop app, `/fork` reads *Fork this conversation into a new session*. `/rewind` doesn't go in while the prompt box has text; it says to clear the prompt box first.
- **Clean up instruction** — a pin added automatically is removed by a Bypass-permissions session; for an auto-mode session, one above it in the same session tree does it. With no such session the pin stays.
- **First-draw time log** — how long the panel takes to draw the first time goes in the data folder, `diag/first-draw.json` (the last 50 lines, not shown on screen), to measure why the panel can be slow when you click another session.
- **VS Code `ultrathink` chip** — a filled button (the VS Code theme's button color) while it's in your prompt.
- **Tell where the sender is** — in VS Code and a terminal, its Settings explanation adds *Desktop app only — changing it here applies to desktop sessions*.

### Fixed
- **Archiving a session that handed over** — when an auto-mode session tries to archive itself after handing over while the new session is still attached, it's stopped and told to `detach_session` first, since archiving would archive the attached session too. Bypass-permissions sessions detach first and archive, as before.
- **Finding the sender** — when a received message named its sender only by app session id, the sender wasn't found and the relation line was left out. Fixed.

## [0.1.28] — 2026-11-19

0.1.27 was never published, so its changes are listed here too.

### New
- **VS Code** — the line above the input and the session panel now show in the Claude Code extension's chat panel in VS Code (checked with extension 2.1.326). A VS Code session is outside the desktop app's session tree, so what needs the desktop app is dimmed with the reason in the wide panel beside the chat, and left out in the 12-line box above the input. In that box the panel is a list, one line per tile; press a line to open it right under.
- **Terminal** — `claude` in a terminal gets the line above the input with the 세션 패널 (session panel) button, and the panel in text: tiles as text buttons, choices as a row of buttons, switches as [켬] (on) and [끔] (off).
- **Sessions outside the desktop app** — VS Code and terminal sessions open now show in the 다른 세션 (other sessions) tile under 데스크톱 앱 밖 · 지금 열린 세션 (outside the desktop app · open now), tagged VS Code or 터미널 (terminal), with 보내기 (send); 가기 (go) stays for desktop app sessions. In a VS Code or terminal session, that tile lists the desktop app sessions open now in their tree order, tagged 메인 (main) or 오케 (orchestrator).
- **Sending from VS Code and a terminal** — 보내기 (send) sends right away in any permission mode. When the session can't be reached, an instruction for Claude goes in the prompt box instead. Messages a VS Code or terminal session sent show 도착 (arrived).
- **Remote Control and export in VS Code and a terminal** — they run Claude Code's own `/remote-control` and `/export` when the session has those commands, right away in any permission mode. Export saves the conversation as a text file (`conversation-<date-time>.txt`) in your Downloads folder. Without those commands, a one-line request goes in the prompt box.
- **Session rules** — Settings → 메시지 (messages) → 세션 규칙(보내기 확인 · Claude 안내) (session rules — send check and notes for Claude), on at first. When Claude in a desktop app session sends to an ended or archived session, or to a third different session in one answer, the send is stopped so Claude asks you first; the same send after you answer goes through. Claude also gets short rule lines with your messages, in every session: a handed-over session's first answer only reads the handover notes and reports, a main or orchestrator session decides and delegates instead of doing the work itself, and instructions go one level down. In a desktop app session, asking in plain words to hand over, to open something or to send up adds a one-line hint.
- **`ultrathink` in the first message** — Settings → 새 자식 세션 (new child sessions) → 첫 글에 ultrathink, off at first. When this session opens a new session, or hands its work over to one, `ultrathink` goes at the start of what it sends.

### Changed
- **Session tools tab** — the 이 세션 (this session) group comes first: 명령 (commands), 어드바이저 (advisor) and 고정 · 보관 (pin · archive — the old 현재 세션 tile). Then 세션 메시지 (session messages) and 관리 (manage). No tile is open at first; a tile opens as a card right under its row and closes when you press it again (› and ˅). Inside a card each row has a label and its buttons, and the explanations moved behind **?**. 고정 · 보관 has three rows: 표시 (show — pin, Remote Control), 정리 (clean up — clean up, tidy title) and 닫기 (close — end, archive, detach).
- **Tile lines** — 보낸 N · 받은 N (sent · received) counts messages from the app's delivery records (받은 used to count held messages); 하위 세션 (below) shows N개 · 받은 N; 역할 · 인계 (role · handover) shows the context %. The line under the title shows only the role chip and 위 · (above ·) with the title of the session above. The role chip opens and closes the 역할 · 인계 card, and 보기 (view) in the 지금 (now) box only opens.
- **Labels** — 받기 N on a row below is now 수락 N (accept), a group of held messages says 받은 글 N (received), the progress board rows are 파일 (file) and 새 줄 (new lines), a sub session's board line says 위 세션 것 (the session above's), and 가기 (go) is a filled button.
- **Handover** — the instruction 인계 (hand over) puts in the prompt box asks the new session to spend its first turn reading the handover notes, report what it does and which sessions are running or ended, and then wait for you.
- **Notices in VS Code** — one line at the bottom of the panel, or at the end of the line above the input when the panel is closed, instead of a toast; ✓ only when something worked. It goes away at your next press. `ultrathink`'s rainbow letters use colors VS Code shows.
- **Messages from VS Code and terminal sessions** — with 보낸 세션 관계 알리기 (tell where the sender is) on, Claude is told the sender is a VS Code or terminal session outside the desktop app, instead of that it wasn't found in the session list.

### Fixed
- **A side session's next round** — when a side session opened its own next round, the panel put the two the other way round from the sidebar. While both are open, the new round now sits under the old one, tagged 이전 차수 (previous round) and 다음 차수 (next round). Handovers of main and orchestrator sessions work as before: the new round takes over the place and the sessions below.

## [0.1.26] — 2026-11-18 · first public release

### New
- **Line above the input** — the 세션 패널 (session panel) button, plus pin, `ultrathink`, advisor (model picker with this session's call count, and its cost when easy-compact is installed), 전달 (forward — to the session above, below or beside this one), 화면 (screen) and command chips (`/btw`, `/fork`, `/rewind`, `/recap`, export). You pick which ones in Settings.
- **`ultrathink` on the working line** — while a turn sent with `ultrathink` runs, the chat's working line starts with `ultrathink · `.
- **Session panel, 세션 도구 (session tools) tab** — a role chip (메인 main · 오케 orchestrator · 서브 sub · 단독 solo) with how many sessions sit above, below and beside; a 지금 (now) box for what waits for you (sessions needing input, held reports and messages, new board lines); and nine tiles in three groups — 세션 메시지 (above · siblings · other sessions), 관리 (below · progress board · role and handover) and 도구 (commands · advisor · this session). One tile opens at a time, tiles your role doesn't use are dimmed, and an orange number on a tile's corner counts what waits there.
- **Sessions below** — state tags (ended, needs input, idle 7+ days, attached), receive their held reports, archive, go, and for main and orchestrator sessions a ⋯ with send, ask to clean up, end, merge work, archive and detach. Archive all runs in one go in Bypass permissions only (it skips sessions open on screen and unpins first); in other modes, archive row by row.
- **Report form** — puts a five-part report request in the prompt box (done, in progress, blocked, decisions waiting, next); the answer goes to the session above, or to the chat for a top session.
- **This session** — pin, Remote Control on or off, clean up (main and orchestrator sessions get three extra steps first: sessions below, work, report), tidy title, end, archive, detach.
- **Send signal** — end a message with `>>main` or `>>name` and that turn's last answer goes to that session; ➤ sends only the text you typed. A Bypass-permissions session sends it directly; other modes go through Claude's SendMessage or a card in the receiving session's panel.
- **Settings tab** — what the line above the input shows (with a live preview), 화면 and advisor, new child sessions (auto-pin, unpin when ended, sidebar group, auto-detach, hold child reports in the panel), telling Claude where a message came from, and leftovers.
- **Leftovers to the Recycle Bin** — the scratch folders that archived sessions left behind, minus the ones a `.md` file mentions, moved to the Windows Recycle Bin after you confirm.
- **Wake-cost card** — when you send to a session whose cache has gone cold and compacting it first is cheaper, both prices show before anything is sent.
- **Works with easy-compact** — the advisor count and cost match easy-compact's, and easy-session's line stays on top of the rows above the input.
