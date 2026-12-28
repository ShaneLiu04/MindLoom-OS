# MindLoom, Open Skydive and Opensky: source comparison

MindLoom is an independent desktop research project. This comparison concerns the two public implementations below, not OpenAI's internal implementation. We inspected the source at the pinned commits, not just the project pages. Neither reference implementation is bundled, installed or executed by MindLoom.

## Open Skydive · Valen Team

Reviewed [cc2df15](https://github.com/Valen-Team/open-skydive/tree/cc2df15feb91a208e3a26856192dd4387dd3fad4) · [Apache-2.0](https://github.com/Valen-Team/open-skydive/blob/cc2df15feb91a208e3a26856192dd4387dd3fad4/LICENSE) · [user documentation](https://valen-team.github.io/open-skydive/).

The [session controller](https://github.com/Valen-Team/open-skydive/blob/cc2df15feb91a208e3a26856192dd4387dd3fad4/src/session.mjs#L268-L312) separates the current task from conversation history and clears pending work when interrupted. Its [review flow](https://github.com/Valen-Team/open-skydive/blob/cc2df15feb91a208e3a26856192dd4387dd3fad4/src/session.mjs#L375-L417) resolves a specific pending decision, not any future operation. [Local commands](https://github.com/Valen-Team/open-skydive/blob/cc2df15feb91a208e3a26856192dd4387dd3fad4/src/local.mjs) and short-lived follow-ups keep common interactions cheap.

MindLoom applies those ideas to content rather than screen coordinates:

- **A01:** a budget preview is read-only. The UI shows the proposed cost and total before the user commits. The service recomputes the change against the original hash, version and intent. Dismissal writes no revision. The existing direct programmatic edit API remains available; this is not a blanket guarantee for arbitrary API callers.
- **A03:** confirmation covers the actual names, amounts, limit, source and Java plan. Replacing a plan or deciding in another tab invalidates the old prompt. A rejected plan must not enter the engine's replan branch. See [queue](../agentic-os/server/tasks.js) and [tests](../agentic-os/tests/tasks.test.js).
- **A06:** a new proposal for a section retires its older review token. An older tab cannot approve that stale candidate. See [Studio tests](../agentic-os/tests/studio.test.js).

## Opensky · Saad Kamal and contributors

Reviewed [4283454](https://github.com/saadkamal/opensky/tree/4283454d73fbd5906810eba85300636d83fa2001) · [MIT](https://github.com/saadkamal/opensky/blob/4283454d73fbd5906810eba85300636d83fa2001/LICENSE) · [engineering notes](https://saadkamal.github.io/opensky/inside-opensky/).

The [command recognizer](https://github.com/saadkamal/opensky/blob/4283454d73fbd5906810eba85300636d83fa2001/app/commands.js) normalizes aliases, while [conversation routing](https://github.com/saadkamal/opensky/blob/4283454d73fbd5906810eba85300636d83fa2001/app/conversation.js) requires an explicit follow-up instead of guessing. The [turn handler](https://github.com/saadkamal/opensky/blob/4283454d73fbd5906810eba85300636d83fa2001/app/chat-completions.js#L81-L121) cancels the previous turn and checks it again after asynchronous work.

- **A02:** `Budget limit 3000` followed by `Actually 3600` is local. A bare number, a different operation, a new file grant or a gap longer than 15 seconds cannot silently reuse the old operation. `Stop` clears the grant. See [desktop context](../agentic-os/desktop/context.js).
- **A04–A05:** a replacement question or explicit stop supersedes the pending query, not the last saved view. Slow providers can finish work internally, but stale results cannot publish a new canvas or overwrite its saved plan. `Esc` also pauses media when no query or dialog is active. See [canvas tests](../agentic-os/tests/canvas.test.js).

## Duplex voice references

Reviewed [MiG-NJU/MiniSkydive](https://github.com/MiG-NJU/MiniSkydive) at the public `main` branch (Apache-2.0), [Rikinshah787/open-skydive](https://github.com/Rikinshah787/open-skydive), and the real-time voice-agent framework documentation of [Pipecat](https://github.com/pipecat-ai/pipecat), [LiveKit Agents](https://github.com/livekit/agents) and [Moshi](https://github.com/kyutai-labs/moshi). These projects are references only; MindLoom neither bundles nor executes their code.

- **MiniSkydive** implements continuous listening with local VAD events (`speech_start`, periodic `speech_partial`, `speech_end`). During a partial utterance it only permits explicitly safe actions (`say`, `open_app`, `open_url`, pointer moves/clicks, scroll, wait and overlay drawing) and blocks `type` / `press return` until the final transcript. Its tests prove one line can execute before the next line finishes streaming, and that a second utterance extends the same prefix. MindLoom adopts the explicit partial/early/final structure and safe-action guardrails, but limits partial work to **read-only operations on an already granted local snapshot**; MindLoom never simulates desktop clicks or types from partial speech.
- **Rikinshah787/open-skydive** couples live voice with screen context and uses "newest instruction wins": speaking again supersedes the active task, short words pause/stop, and risky sends/posts/payments/deletes wait for approval. MindLoom already separates intent turns in the desktop context and replay-safe canvas; the duplex increment adds an abort of in-flight read-only previews on a new utterance, plus per-utterance and epoch guards that drop late results.
- **Pipecat / LiveKit Agents** model voice as a frame pipeline with turn detection, interruptions and asynchronous tool calls; **Moshi** models two simultaneous audio streams for full-duplex dialogue. MindLoom keeps its local-first process model instead of adding a remote WebRTC stack: an explicit `F9` session owns one microphone stream, one local VAD loop and one open Whisper turn, with no always-on wake word, no continuous screen capture and no speech synthesis reply in this increment.
- **MiniCPM-o 4.5** ([demo and protocol](https://github.com/OpenBMB/MiniCPM-o-Demo), reviewed December 2026) handles listening and speaking in one 9B model and decides once per second whether to talk. Its published full-duplex events carry model text and audio, but no user transcript, tool call or mid-session context update, so an answer could not be tied to a row. The project documents CUDA and Apple Metal for real-time use; our test machine has neither. MindLoom therefore keeps its own turn-taking and can use MiniCPM-o in turn-based mode to understand a sentence.
- **MindLoom-specific boundary:** partial text may only propose local read-only results while the user is still speaking and must be visibly marked `提前核查 · 仍在倾听`; it cannot change grants, recent correction context, files, subscriptions, exports or navigation. A final transcript reuses the same read-only provider and updates the 15-second correction window; non-local instructions remain a filled intent with the reviewed-text handoff rail and explicit confirmation.

See [duplex voice rules](roadmap.md#duplex-voice-session) and [the real Electron recording](demos/24-duplex.gif).

## Desktop-agent comparison and next increments

A later review of the same repositories, plus Rikinshah787/open-skydive, Pipecat, LiveKit Agents and Moshi, sharpens the remaining gap between MindLoom and Steer/GUI-control agents:

- **MiniSkydive** now combines streaming SenseVoice partials, fast/deep modes, computer memory across apps, screen ink overlays, Android access and MCP/Skill distribution. MindLoom should borrow the low-latency streaming primitive and explicit continuity, not continuous screen capture or raw GUI actions.
- **Valen-Team/open-skydive** (v0.6–v0.7 notes) adds local Sherpa-ONNX/Whisper+Silero packs, optional local TTS prompts with headphone interruption, display/region crops, local control-tree reading, Dual verification, saved workflows and MCP/cloud realtime connections. MindLoom adopts its permission disclosure, crop bounds and cancellation discipline, while keeping evidence rows and revocable grants as the core.
- **Rikinshah787/open-skydive** adds phone/Tailscale live calls, realtime voice backchannels, decision models and approve/cancel cards. Remote/mobile remains a lower-priority local-network companion for MindLoom, never a default cloud-audio path.
- **MindLoom boundaries:** the first A11 third increment is implemented: a warm SenseVoice-Small int8 PCM streaming worker (Whisper fallback), opt-in local system TTS summary playback with microphone pause for echo safety, and a one-shot display/region capture overlay with local RapidOCR and handoff actions. Still outside the verified boundary: headphone-mode voice barge-in during speech playback, continuous screen history, MCP connectors and the unified watch bus. See [streaming voice, region OCR and local speech](roadmap.md#streaming-voice-region-ocr-and-local-speech) and [comparison and next increments](roadmap.md#comparison-and-next-increments).

## Reproduce the comparison

Use `npm.cmd --prefix agentic-os run tour` after setup. The tour is local and uses separate sample directories. The browser recordings use real input events with English captions and highlights; A02 uses native keyboard events and captures only the two demo windows. The GIFs intentionally shorten wait times. No latency or accuracy comparison with either upstream project is implied.

Run the numbered scripts in [scripts/demos](../scripts/demos/) sequentially with the setup documented in the [runtime guide](../agentic-os/README.md). A05 finishes real background indexing before it starts Chrome. It refuses to record the sample as a success if the speech cues are missing.
