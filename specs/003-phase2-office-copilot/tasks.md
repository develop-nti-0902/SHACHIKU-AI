---

description: "Phase 2 implementation tasks — Office & Copilot Integration"
---

# Tasks: Phase 2 — オフィス再現 & Copilot 統合改善

**Input**: Design documents from `specs/003-phase2-office-copilot/`

**Prerequisites**:
- plan.md ✅ — Implementation plan with 3 sub-phases
- spec.md ✅ — 3 User Stories (P1), 21 Acceptance Scenarios, 6 Edge Cases
- research.md ✅ — 6 technical investigation topics
- data-model.md ✅ — Entities: Zone, TimeOfDay, MonitorSignal, OfficeBackground, etc.
- contracts/message-protocol.md ✅ — Extension↔WebView message protocol

**Tests**: Tests ARE required per US3 (Phase 1 Lessons Learned) and spec.md requirements. Test tasks are included in each user story phase.

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (US1, US2, US3)
- Include exact file paths in descriptions

## Path Conventions

All source files are under `extensions/shachiku-ai/`.

```
extensions/shachiku-ai/
├── media/             # WebView assets (HTML, CSS, JS, sprites, bg)
├── src/               # Extension host TypeScript source
└── tests/
    ├── unit/          # Vitest unit tests
    └── integration/   # @vscode/test-electron integration tests
```

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Project configuration and asset preparation for Phase 2 features

- [X] T001 [P] Add Phase 2 settings (`shachiku-ai.timeBasedLighting`, `shachiku-ai.officeTheme`) to `contributes.configuration` in `extensions/shachiku-ai/package.json`
- [X] T002 [P] Create `media/bg/` directory and prepare placeholder PNG assets (`window.png`, `plant.png`) for background decoration elements in `extensions/shachiku-ai/media/bg/`
- [X] T003 Create `src/officeBackground.ts` source stub with class skeleton and interface definitions in `extensions/shachiku-ai/src/officeBackground.ts`
- [X] T004 Create `src/zoneManager.ts` source stub with class skeleton and zone type definitions in `extensions/shachiku-ai/src/zoneManager.ts`

**Checkpoint**: Phase 2 configuration ready, background asset directory created, source stubs in place

---

## Phase 2: Foundational — Lessons Learned / テスト基盤改善 (Blocking)

**Purpose**: **CRITICAL** — Phase 1 Lessons Learned (SPECIFICATION.md §11) mandatory fixes. MUST complete before any user story work begins.

**Tests are REQUIRED**: US3 and FR-801〜FR-804 explicitly mandate these tests.

- [X] T005 [P] Implement WebView rendering integration test (HTML parse check, required DOM elements exist) via `@vscode/test-electron` in `extensions/shachiku-ai/tests/integration/webViewRendering.test.ts`
- [X] T006 [P] Implement `ready` → `_syncAllSettings` message handshake sequence integration test via `@vscode/test-electron` in `extensions/shachiku-ai/tests/integration/messageProtocol.test.ts`
- [X] T007 [P] Implement panel `hide` → `show` lifecycle state restoration integration test via `@vscode/test-electron` in `extensions/shachiku-ai/tests/integration/lifecycle.test.ts`
- [X] T008 Enhance message passing protocol send/receive round-trip integration test via `@vscode/test-electron` in `extensions/shachiku-ai/tests/integration/messageProtocol.test.ts`
- [X] T009 [P] Add `setInterval`/`setTimeout` start and dispose unit test with fake timers for InferenceEngine, Animator, PanelManager in `extensions/shachiku-ai/tests/unit/inferenceEngine.test.ts`
- [X] T010 [P] Add initial state notification unit test (verify state emitted before first timer tick) with fake timers in `extensions/shachiku-ai/tests/unit/panel.test.ts`
- [X] T011 Add double `dispose()` safety unit test (verify no errors on repeated dispose) in `extensions/shachiku-ai/tests/unit/edgeCases.test.ts`
- [ ] T012 Expand overall test coverage to 80%+ line coverage across all `src/` TypeScript files (add missing test cases as needed)

**Checkpoint**: Foundation ready — integration tests pass, timer lifecycle verified, coverage ≥ 80%

---

## Phase 3: User Story 1 — オフィス背景再現 (Priority: P1) 🎯 MVP

**Goal**: 開発者は社畜AI のオフィスパネルに、ピクセルアート調のオフィス環境（窓・デスク・PC・給湯室・出口・観葉植物）が再現され、社員が状態に応じてゾーン移動する様子を目視確認できる。

**Independent Test**: Extension を起動すると統合 Canvas にオフィス背景（窓・デスク・給湯室・出口）が描画され、社員が「出勤→デスク作業→給湯室休憩→退勤」の行動に応じてゾーン間を移動するアニメーションを確認できる。

**Acceptance Scenarios**: AS1〜AS9 (spec.md §US1)

### Implementation for User Story 1

- [X] T013 [P] [US1] Implement `OfficeBackground` class with element definitions (floor, wall, window, desk, PC, documents, coffee_cup, water_cooler, entrance, exit, plant, clock) and draw methods in `extensions/shachiku-ai/src/officeBackground.ts`
- [X] T014 [P] [US1] Implement Canvas 2D programmatic drawing for basic elements (desk, PC, documents, coffee cup, water cooler, entrance/exit doors, floor, walls, clock) with pixel-art style in `extensions/shachiku-ai/src/officeBackground.ts`
- [X] T015 [P] [US1] Implement `ZoneManager` class with zone definitions (`desk`, `break_area`, `entrance`, `exit`), coordinate system, and `AnimationState` → `ZoneId` mapping in `extensions/shachiku-ai/src/zoneManager.ts`
- [X] T016 [US1] Refactor `canvas.js` to 2-layer Canvas rendering (background layer + character layer) with dirty flag management for background redraw optimization in `extensions/shachiku-ai/media/canvas.js`
- [X] T017 [US1] Implement employee zone movement animation (linear interpolation Lerp + walking motion) triggered by state transitions in `extensions/shachiku-ai/media/canvas.js`
- [X] T018 [US1] Implement time-of-day detection (`morning`/`afternoon`/`evening`/`night`) and HSL-based color filter overlay for programmatic elements in `extensions/shachiku-ai/src/officeBackground.ts`
- [X] T019 [US1] Implement PC screen state-linked effects (editor glow pulse for `working`, red blink for `error`, normal for `idle`) in `extensions/shachiku-ai/media/canvas.js`
- [X] T020 [US1] Integrate `OfficeBackground` and `ZoneManager` into `panel.ts` — add zone state to messages, background settings sync, and `webview.asWebviewUri()` resolution for `media/bg/` assets in `extensions/shachiku-ai/src/panel.ts`
- [X] T021 [US1] Add `shachiku-ai.timeBasedLighting` and `shachiku-ai.officeTheme` settings read/write in panel with immediate WebView reflection in `extensions/shachiku-ai/src/panel.ts`
- [X] T022 [P] [US1] Write `ZoneManager` unit tests (zone definitions, coordinate validation, `AnimationState`→`ZoneId` mapping, edge cases) in `extensions/shachiku-ai/tests/unit/zoneManager.test.ts`
- [X] T023 [P] [US1] Write `OfficeBackground` unit tests (element definitions, dirty flag, time-of-day filter, color palette correctness) in `extensions/shachiku-ai/tests/unit/officeBackground.test.ts`
- [X] T024 [US1] Write office background integration test (Canvas rendering validation in WebView, zone state messages) in `extensions/shachiku-ai/tests/integration/webViewRendering.test.ts`

**Checkpoint**: US1 fully functional — office background renders, zone movement animates, time-of-day lighting works, settings toggle works

---

## Phase 4: User Story 2 — Copilot 統合改善 (Priority: P1)

**Goal**: 開発者は社畜AI の社員が、従来のエディタ編集推論よりも正確に Copilot の動作状態を反映するようになる。マルチシグナル統合（ChatParticipant + Task API + Status Bar + エディタ推論）により状態検知精度が向上する。

**Independent Test**: Copilot Chat リクエスト送信 → 即座に `working` 状態遷移 → 完了後 `celebrating` 遷移を確認。ビルドタスク実行 → `working`(ビルド中)→`celebrating`(成功)/`error`(失敗) のアニメーション遷移を確認。

**Acceptance Scenarios**: AS1〜AS8 (spec.md §US2)

### Implementation for User Story 2

- [X] T025 [P] [US2] Investigate VS Code public API for Copilot Status Bar state monitoring. If public API exists, implement `StatusBarMonitor` (confidence 0.9). If not, document unavailability and skip. in `extensions/shachiku-ai/src/inferenceEngine.ts`
- [X] T026 [P] [US2] Implement ChatParticipant Track 1 UX enhancement: status bar resident icon with `@shachiku-ai.monitor` auto-insertion on click, tooltip display, and command palette shortcut in `extensions/shachiku-ai/src/extension.ts`
- [X] T027 [US2] Implement ChatParticipant Track 2: investigate non-public API options for @mention-less interception. Document findings in `specs/003-phase2-office-copilot/research.md`. Do NOT implement non-public API calls.
- [X] T028 [US2] Enhance `TaskStateMonitor` with task type classification (build/test/other), detailed animation mapping (task start→`working` with status text per FR-705, success→`celebrating`, failure→`error`), and verify state transition latency ≤ 1s (SC-605) in `extensions/shachiku-ai/src/inferenceEngine.ts`
- [X] T029 [US2] Implement `MonitorSignal` type definition, `MonitorKind` enum extension (`status_bar`), and `SignalHistory` management (last 50 signals ring buffer) in `extensions/shachiku-ai/src/inferenceEngine.ts`
- [X] T030 [US2] Implement multi-signal weighted average integration in `InferenceEngine.integrateSignals()`: confidence-based scoring, zero-confidence monitor exclusion, final state selection in `extensions/shachiku-ai/src/inferenceEngine.ts`
- [X] T031 [US2] Implement monitor auto-fallback mechanism: detect failed/unavailable monitors and gracefully continue with remaining monitors in `extensions/shachiku-ai/src/inferenceEngine.ts`
- [X] T032 [US2] Implement ChatParticipant interception success rate internal metrics (developer console logging only, no user-facing UI) in `extensions/shachiku-ai/src/inferenceEngine.ts`
- [X] T033 [P] [US2] Write multi-signal integration unit tests (weighted average calculation, confidence priority, all-monitor-failure edge case) with mock monitors in `extensions/shachiku-ai/tests/unit/inferenceEngine.test.ts`
- [X] T034 [P] [US2] Write `StatusBarMonitor` unit tests with mock API (both API-available and API-unavailable scenarios) in `extensions/shachiku-ai/tests/unit/inferenceEngine.test.ts`
- [X] T035 [US2] Write ChatParticipant interception integration test (request→working→complete→celebrating lifecycle, metrics output) in `extensions/shachiku-ai/tests/integration/messageProtocol.test.ts`

**Checkpoint**: US2 fully functional — multi-signal integration works, ChatParticipant UX enhanced, Task API fully mapped, weighted average verified

---

## Phase 5: Polish & Cross-Cutting Concerns

**Purpose**: Performance optimization, cross-platform validation, documentation sync, final quality gate

- [X] T036 [P] Implement idle-time frame rate reduction (background layer only at 15fps, full 60fps during animation) for CPU optimization in `extensions/shachiku-ai/media/canvas.js`
- [X] T037 [P] Add background asset URI resolution via `webview.asWebviewUri()` and inject through `window.__bgUris` in `extensions/shachiku-ai/src/panel.ts`
- [X] T038 Add status bar icon tooltip text and initial startup notification (one-time) for `@shachiku-ai.monitor` usage guidance in `extensions/shachiku-ai/src/extension.ts`
- [X] T039 [P] Update `index.html` with background layer CSS classes and 2-layer Canvas container structure in `extensions/shachiku-ai/media/index.html`
- [X] T040 [P] Update `style.css` with background layer positioning and z-index styles in `extensions/shachiku-ai/media/style.css`
- [X] T041 [P] Update `animator.ts` with zone movement trigger hooks (state change→zone transition coordination) in `extensions/shachiku-ai/src/animator.ts`
- [X] T042 Update `contracts/message-protocol.md` with all new Phase 2 message types (zone state, time-of-day, background settings, multi-signal status) in `specs/003-phase2-office-copilot/contracts/message-protocol.md`
- [X] T043 Verify `tsc --noEmit` produces 0 errors across entire `extensions/shachiku-ai/` project
- [ ] T044 [P] Perform macOS manual validation per `quickstart.md` Scenarios 1-7 and document results in `docs/validation-log.md`
- [ ] T045 [P] Perform Windows manual validation per `quickstart.md` Scenarios 1-7 and document results in `docs/validation-log.md`
- [X] T046 [P] Implement performance baseline measurement helper for CPU/memory profiling comparison in `extensions/shachiku-ai/tests/unit/officeBackground.test.ts`
- [X] T047 [US2] Write SC-603 verification test: send 100 test requests via ChatParticipant and validate interception rate ≥ 90% in `extensions/shachiku-ai/tests/unit/inferenceEngine.test.ts`
- [X] T048 [US2] Write SC-604 latency measurement test: validate Status Bar detection latency ≤ 3s (if API available) in `extensions/shachiku-ai/tests/integration/lifecycle.test.ts`
- [X] T049 [US2] Write SC-605 latency measurement test: validate Task API → animation state transition ≤ 1s in `extensions/shachiku-ai/tests/unit/inferenceEngine.test.ts`
- [X] T050 [P] Write SC-611 CPU measurement test: compare Phase 1 vs Phase 2 CPU usage (background rendering enabled/disabled) in `extensions/shachiku-ai/tests/unit/officeBackground.test.ts`
- [X] T051 [P] Validate `@vscode/test-electron` is configured for all integration tests in `extensions/shachiku-ai/vitest.config.ts`
- [X] T052 Final quality gate: run full test suite (`npm test`), verify coverage ≥ 80%, confirm all DoD criteria (DoD-001〜DoD-009) are satisfied

**Checkpoint**: All Phase 2 features complete, performance optimized, cross-platform validated, quality gate passed

---

## Dependency Graph

```
Phase 1 (Setup)
    │
    ▼
Phase 2 (Foundational — Lessons Learned / Testing)
    │
    ├──────────────────────┐
    ▼                      ▼
Phase 3 (US1 — Office)    Phase 4 (US2 — Copilot)
    │                      │
    └──────────┬───────────┘
               ▼
      Phase 5 (Polish & Cross-Cutting)
```

### Critical Path Notes

- **Phase 2 MUST complete before US1/US2** — testing infrastructure is prerequisite for quality verification
- **US1 (Office) and US2 (Copilot) can be implemented in parallel** — they touch different source files:
  - US1: `officeBackground.ts`, `zoneManager.ts`, `canvas.js` (major), `panel.ts` (minor), `media/bg/`
  - US2: `inferenceEngine.ts` (major), `extension.ts`, `panel.ts` (minor)
- **Within each phase**: tasks marked `[P]` can run in parallel
- **T036〜T041 (Polish)**: can run in parallel after US1/US2 merge

## Parallel Execution Examples

### Phase 1 — Setup (all parallel)
```bash
# Task T001
# (edit package.json settings)
# Task T002
mkdir -p extensions/shachiku-ai/media/bg/
# Task T003 + T004 can proceed simultaneously
```

### Phase 3 — US1 parallel tasks
```bash
# Task T013 + T014 + T015 (parallel — different files/classes)
code extensions/shachiku-ai/src/officeBackground.ts  # T013+T014
code extensions/shachiku-ai/src/zoneManager.ts       # T015

# Task T022 + T023 (parallel — different test files)
code extensions/shachiku-ai/tests/unit/zoneManager.test.ts         # T022
code extensions/shachiku-ai/tests/unit/officeBackground.test.ts    # T023
```

### Phase 4 — US2 parallel tasks
```bash
# Task T025 + T026 + T028 (parallel — different concerns)
code extensions/shachiku-ai/src/inferenceEngine.ts  # T025, T028, T029, T030, T031, T032
code extensions/shachiku-ai/src/extension.ts         # T026

# Task T033 + T034 (parallel — different test scenarios)
code extensions/shachiku-ai/tests/unit/inferenceEngine.test.ts  # T033+T034
```

### Phase 5 — Polish parallel tasks
```bash
# Tasks T036, T037, T039, T040, T041 — all parallel (different files)
code extensions/shachiku-ai/media/canvas.js      # T036
code extensions/shachiku-ai/media/index.html     # T039
code extensions/shachiku-ai/media/style.css      # T040
code extensions/shachiku-ai/src/panel.ts         # T037
code extensions/shachiku-ai/src/animator.ts      # T041

# Tasks T044 + T045 — parallel platform validation
# (macOS + Windows manual testing)
```

## Implementation Strategy

### MVP Scope (Phase 3 — US1 only)
The minimum viable deliverable is **Phase 1 + 2 + 3**:
1. Phase 1: Setup (T001-T004)
2. Phase 2: Foundational testing (T005-T012)
3. Phase 3: Office background with zone movement (T013-T024)

This delivers office background rendering, zone-based character positioning, and time-of-day lighting — the core visual upgrade.

### Incremental Delivery Order
1. **Iteration 1** (Week 1): Phase 1 + Phase 2 — testing infrastructure, coverage 80%
2. **Iteration 2** (Week 2-3): Phase 3 — office background, zones, time-of-day
3. **Iteration 3** (Week 4-5): Phase 4 — multi-signal integration, ChatParticipant UX, Task API
4. **Iteration 4** (Week 6): Phase 5 — polish, optimization, cross-platform validation

Parallel tracks within each iteration are identified with `[P]` markers above.

---

## Task Summary

| Phase | Tasks | Count | Story | Parallel Opportunities |
|-------|-------|-------|-------|----------------------|
| 1 — Setup | T001-T004 | 4 | — | T001∥T002, T003∥T004 |
| 2 — Foundational | T005-T012 | 8 | — (US3) | T005∥T006∥T007, T009∥T010 |
| 3 — Office (US1) | T013-T024 | 12 | [US1] | T013∥T014∥T015, T022∥T023 |
| 4 — Copilot (US2) | T025-T035 | 11 | [US2] | T025∥T026∥T028, T033∥T034 |
| 5 — Polish | T036-T052 | 17 | — | T036∥T037∥T039∥T040∥T041, T044∥T045∥T046∥T050∥T051 |
| **Total** | **T001-T052** | **52** | | |

### Story Breakdown

| Story | Tasks | Count | Independent Test |
|-------|-------|-------|-----------------|
| US1 — Office Background | T013-T024 | 12 | Extension launches with office background Canvas, employee moves between zones per state |
| US2 — Copilot Integration | T025-T035, T047-T049 | 14 | Chat request→working, Task→celebrating/error, multi-signal weighted average correct, SC metrics verified |
| US3 — Testing (Foundational) | T005-T012 | 8 | `npm test` all PASS, coverage ≥ 80%, integration tests exist |
| Setup | T001-T004 | 4 | — |
| Polish | T036-T046, T050-T052 | 14 | — |

### Format Validation Checklist

- [ ] All tasks use `- [ ]` markdown checkbox prefix
- [ ] All tasks have sequential Task IDs (T001-T052)
- [ ] Parallel tasks marked with `[P]` after Task ID
- [ ] User story tasks marked with `[US1]` or `[US2]` label
- [ ] Setup/Foundational/Polish tasks have NO story label
- [ ] All task descriptions include exact file paths
