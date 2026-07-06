<!-- SPECKIT START -->
For additional context about technologies to be used, project structure,
shell commands, and other important information, read the current plan:
`specs/002-phase1-mvp/plan.md`

This feature (Phase 1 — MVP) implements:
- WebView office panel with single employee character
- 9 animation states (idle, commuting_in, working, coffee_break, error, celebrating, overtime, commuting_out, react_click)
- Hybrid inference engine for Copilot state estimation (lm.selectChatModels + editor event buffering + ChatParticipant + InlineCompletion)
- Spritesheet-based animation (Aseprite Pixel Art PNG)
- Display/hide toggle and configuration (animationSpeed, panelSize, characterName)
- 3-layer testing (vitest unit + @vscode/test-electron integration + manual E2E)

Key artifacts:
- Spec: `specs/002-phase1-mvp/spec.md`
- Plan: `specs/002-phase1-mvp/plan.md`
- Research: `specs/002-phase1-mvp/research.md`
- Data Model: `specs/002-phase1-mvp/data-model.md`
- Contracts: `specs/002-phase1-mvp/contracts/message-protocol.md`
- Quickstart: `specs/002-phase1-mvp/quickstart.md`
<!-- SPECKIT END -->
