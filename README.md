<p align="center"><img src="docs/assets/autos.svg" width="72" alt="AutOS"></p>
<h1 align="center">AutOS · AI-Native Agentic OS</h1>
<p align="center"><strong>Give your desktop a goal. Keep the evidence behind every decision.</strong></p>
<p align="center">
  <strong>English</strong> · <a href="README.zh-CN.md">简体中文</a> ·
  <a href="#quick-start">Quick start</a> · <a href="#product-tour">Demos</a> ·
  <a href="#build-a-capability">SDK</a> · <a href="#architecture">Architecture</a> ·
  <a href="#linux">Linux</a> · <a href="#contributing">Contribute</a>
</p>
<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-Apache--2.0-00796b" alt="Apache 2.0"></a>
  <img src="https://img.shields.io/badge/Node.js-22.13%2B-315573" alt="Node.js 22.13+">
  <img src="https://img.shields.io/badge/Windows-native_desktop-315573" alt="Windows desktop">
  <img src="https://img.shields.io/badge/Linux-experimental-52677b" alt="Linux experimental">
</p>

**AutOS is a local-first operating environment for work that spans applications.** Ask for a project review, inspect a chart down to its source row, and keep a watch on the metric. If the data changes, the system can bring you a draft for review while the original decision stays tied to the evidence you saw.

![A project review becomes an editable briefing. After a restart, one changed CSV row is reviewed and updated in place.](docs/demos/15-board.gif)

**Watch the number change from 86.4% to 91.2%.** The board hides the outdated result until the user reviews the new row. Their note, layout and release criterion survive the restart. A better number does not grant permission to ship.

Skydive-style desktop interaction raises a useful design question: when software already exposes structured data, why make an agent recover it from pixels? AutOS separates **what a tool can do** from **how you work with its results**. The same source can feed a chart, a document, a standing goal and a decision record. The runtime checks the source version and the user's permission at each handoff.

AutOS runs above an existing OS. The Windows host is the primary desktop experience; Linux builds are experimental. This is an independent project, not an OpenAI product.

## Quick start

From the repository root on Windows, with Node.js 22.13+ and npm:

```powershell
npm.cmd --prefix agentic-os ci
npm.cmd --prefix agentic-os run native
```

After installation, [Start-AutOS.cmd](Start-AutOS.cmd) launches the same session. Electron starts a local service on a free loopback port. **The first walkthrough needs no API key, model weights or Java runtime.** Home and the command menu support English; several tools still use Chinese labels. Use the exact sample commands below.

### Your first project review

1. On Home, select **Review Xingzhou** or enter `分析星舟项目进展`. Select the September dip and verify `69.8%` in [the sample CSV](agentic-os/canvas-examples/实验室/回归测试.csv).
2. Press `Ctrl+K`, choose **Work board**, and select `加入当前查询来源`. Check the source list before confirming. This adds source references, not a frozen copy of the query's date filter.
3. Select September on the board and click `关联此行`. The matching [review minutes](agentic-os/canvas-examples/会议/评审纪要.md) are a suggestion. Select the lines that actually support your decision, write a short rationale and save the checkpoint.
4. Return to the board. Add a note, type `brief`, and drag the dotted handle to arrange the briefing. `演示画布` hides editing controls. Press `Esc` to return.

**Two ways in.** `Ctrl+Alt+J` opens the Windows panel from another application (`Ctrl+Alt+K` is the fallback). `Ctrl+K` inside the workspace brings up destinations, pending reviews and authorized extensions. Use the arrows and Enter to select, or Esc to close. Search text does not silently become an extension call.

<details>
<summary><strong>Choose your environment:</strong> browser, your own files, local models or Java</summary>

- **Browser:** run `npm --prefix agentic-os run system` instead of `run native`, then open [Home](http://127.0.0.1:7667/). To attach the Windows panel to this service, run `npm --prefix agentic-os run desktop -- --system` separately. The two launch modes use separate example stores. Links to port 7667 in this guide refer to the web profile only.
- **Your files:** set `AGENTICOS_WORKSPACE` and `AGENTICOS_DATA` to separate, non-nested absolute directories before starting the native host. For the web host use `node agentic-os/server/index.js --system` without `--examples`. Choosing a source folder authorizes indexing. Start with a small, dedicated folder, not your home directory.
- **Local models:** stop the host and run only the preparation steps you need. The first downloads require internet access. For speech alone use `--asr-only` on the media command.

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r agentic-os\media\requirements.txt
.\.venv\Scripts\python.exe scripts\prepare-media.py
.\.venv\Scripts\python.exe scripts\prepare-writer.py
```

- **Optional Java runtime:** budget approvals and enhanced Office/PDF ingestion require a compatible, separately built backend. [Adapter setup](agentic-os/README.md) · [Model and workspace settings](docs/system.md)
- **Minimal sample:** `node agentic-os/server/index.js --examples` runs the [travel editor](http://127.0.0.1:7660/) without npm dependencies. This is a standalone example, not the unified desktop.

</details>

## Product tour

All recordings share one presentation: 1280×720, the `AutOS / <demo>` footer, English captions and the same pointer and click treatment. They use isolated sample data; file pickers may be omitted and waits shortened. These are workflow demonstrations, not speed or accuracy benchmarks.

| Demo | Milestone | What it shows | Runtime | Watch | Reproduce |
| --- | --- | --- | --- | --- | --- |
| Workspace edit | A01 | Preview, approve, undo and restart recovery | Chrome | [GIF](docs/demos/01-workspace.gif) | [script](scripts/demos/01-workspace.py) |
| Windows panel | A02 | Global hotkey, scoped file grant and 15-second correction | Windows + Electron | [GIF](docs/demos/02-intent.gif) | [script](scripts/demos/02-intent.py) |
| Background approval | A03 | Close every window; a Java worker plans and waits for approval | Java Craft runtime | [GIF](docs/demos/03-tasks.gif) | [script](scripts/demos/03-tasks.py) |
| Sources | A04 | Multi-source canvas, row evidence and live CSV update | Chrome | [GIF](docs/demos/04-sources.gif) | [script](scripts/demos/04-sources.py) |
| Briefing | A04 | Pin a query, switch project and export an editable PPTX | Chrome | [GIF](docs/demos/04-brief.gif) | [script](scripts/demos/04-sources.py) |
| Media search | A05 | Local CLIP + Whisper search across photos, video and speech | Chrome + local models | [GIF](docs/demos/05-media.gif) | [script](scripts/demos/05-media.py) |
| Evidence slides | A05 | Photo, clip and chart into PPTX; revoke the source | Chrome + local models | [GIF](docs/demos/05-evidence.gif) | [script](scripts/demos/05-media.py) |
| Clip to Word | A06 | Timecoded video transcript and keyframe into DOCX | Chrome + local models | [GIF](docs/demos/06-clip.gif) | [script](scripts/demos/06-clip.py) |
| Studio writing | A06 | Local Qwen continuation, single-sentence rewrite and undo | Chrome + writer model | [GIF](docs/demos/06-writing.gif) | [script](scripts/demos/06-studio.py) |
| Studio sources | A06 | Restart recovery, illustrations and DOCX/Markdown export | Chrome + writer model | [GIF](docs/demos/06-sources.gif) | [script](scripts/demos/06-studio.py) |
| Evidence history | A12–13 | Correction impact, read-only history and new judgment | Chrome | [GIF](docs/demos/12-13-history.gif) | [script](scripts/demos/12-13-history.py) |
| Work board | A15 | Review to briefing, drag/resize, restart and one-row update | Chrome | [GIF](docs/demos/15-board.gif) | [script](scripts/demos/15-board.py) |
| Standing goals | A16–17 | Threshold goal while closed, restart review and decision | Chrome | [GIF](docs/demos/16-17-goals.gif) | [script](scripts/demos/16-17-goals.py) |
| Discovery | A18–20 | Folder watch, forest scene, time-aligned speech and approval | Chrome + local models | [GIF](docs/demos/18-20-activity.gif) | [script](scripts/demos/18-20-activity.py) |
| Visual voice | A21 | Reviewed spoken description matches an image locally | Electron + ASR/CLIP | [GIF](docs/demos/21-visual.gif) | [script](scripts/demos/21-visual.py) |
| Native desktop | A21–22 | Capability install, grant, invoke, restart and revoke | Electron | [GIF](docs/demos/21-22-native.gif) | [script](scripts/demos/21-22-native.py) |
| Unified commands | P0 | One command catalog, reviewed-text rail, board draft and clue | Chrome | [GIF](docs/demos/23-unified.gif) | [script](scripts/demos/23-unified.py) |
| Duplex voice | A11 | Read-only checks while speaking and spoken correction | Electron + local ASR | [GIF](docs/demos/24-duplex.gif) | [script](scripts/demos/24-duplex.py) |
| Capability SDK 2 | A22 | Explicit permissions, grouped summary, pin and revocation cascade | Chrome | [GIF](docs/demos/25-capabilities.gif) | [script](scripts/demos/25-capabilities.py) |
| Streaming perception | A11 | Resident SenseVoice partial, optional local TTS and region OCR | Electron + local ASR/OCR | [GIF](docs/demos/26-perception.gif) | [script](scripts/demos/26-perception.py) |
| Closed loop | IntentProcess | Query, capability, goal, history and watch processes; one revocation invalidates dependents | Chrome | [GIF](docs/demos/27-closed-loop.gif) | [script](scripts/demos/27-closed-loop.py) |

† Background approval needs the separately built Java Craft backend. The source script is included; the GIF keeps the earlier capture with the unified footer.

### Carry reviewed words between tools

![Select an evidence line, hand it to the work board as an unsaved note, then reuse the same words as a discovery clue](docs/demos/23-unified.gif)

The dock, headers, `Ctrl+K` palette and command bars share one catalog of names. Select an evidence line, transcript or reviewed note and the same rail offers **Search sources**, **Use as visual clue** and **Send to work board**. The board opens an unsaved draft in the same browser session; nothing is written until you save it. Discovery receives the reviewed text as a clue and still asks for folder, brief and confirmation. The global panel offers the same next actions after dictation, a temporary selection or an image description.

[Command language and handoffs](docs/roadmap.md#unified-command-language-and-handoffs) · [Reproduce the recording](scripts/demos/23-unified.py)

### Follow a goal after you close the window

Enter `持续关注星舟项目首条命中率低于90%`. With the bundled data, the latest value is 86.4%, so confirming this rule produces a draft immediately. You choose the source, threshold, lifetime and trigger budget. Save a review preference if you want the next draft to put evidence first.

![While Chrome is closed a local measurement crosses a threshold. After restart the user reviews one draft and records a decision.](docs/demos/16-17-goals.gif)

The recording uses a separate latency fixture. Chrome exits before P95 changes from **184 to 236 ms**. The test reads SQLite before reopening the UI: one draft exists and the board is untouched. After a service restart, the same draft awaits review. Approving it creates an independent note; an optional decision is recorded in the same transaction. [Run the experiment](scripts/demos/16-17-goals.py) · [Goal lifecycle](docs/roadmap.md#standing-goals)

### Find the decision affected by a correction

December's corrected value is not a new month. The original 184 ms and corrected 236 ms refer to the same observation. AutOS flags the linked decision, shows the **unchanged 200 ms rule** beside it and lets a reviewer append a new judgment. A read-only historical view never replays a job.

![Compare the original and revised evidence, then follow a measurement back to two decisions](docs/demos/12-13-history.gif)

Only explicitly selected facts count as dependencies. A shared project and month suggest a connection, not causation. [Evidence rules](docs/roadmap.md#evidence-history) · [Reproduce the recording](scripts/demos/12-13-history.py)

### Speak while the system checks

![An explicit duplex voice session checks the authorized budget while the speaker is still talking, then accepts a spoken correction without another keypress](docs/demos/24-duplex.gif)

Press `F9` or **边听边做 F9** in the global panel for an explicit duplex session. The button and status stay visible; pressing `F9` again, typing, losing focus, `Esc`, a 15-second utterance or the 60-second session limit stops the microphone. Local voice activity detection splits utterances, so the next sentence needs no new keypress. While you are still speaking, partial words may run only **read-only checks on an already granted snapshot**, marked `提前核查 · 仍在倾听`; no write, subscription, export, navigation or new grant is allowed. New speech aborts the previous check and late results cannot replace the current view. The final utterance commits the read-only result and keeps the 15-second correction window (`make that 3600`, `改成三千六百`, `改查 运河`); writes and navigation still use explicit confirmation and the reviewed-text rail. No always-on wake word, screen capture, speech reply or remote audio is involved.

[Duplex voice rules](docs/roadmap.md#duplex-voice-session) · [Reproduce the recording](scripts/demos/24-duplex.py)

### Stream, speak and capture one region locally

![A resident SenseVoice worker prepares the budget check while speaking, optional local speech reads the result, and a one-shot selected screen region becomes OCR evidence](docs/demos/26-perception.gif)

The duplex worker now stays warm across sessions and utterances: SenseVoice-Small int8 handles partials from 16 kHz PCM chunks (Whisper tiny is the fallback) and partial results arrive in about 0.25 s while the microphone pre-rolls 400 ms to avoid clipping the first syllable. **朗读 关/开** opts into local system speech for result summaries; speech pauses microphone capture to prevent echo and stops on `Esc`, blur or reset. **局部画面** (`Ctrl+Shift+G`) captures the current display, shows a frozen fullscreen selection overlay, crops one explicit region and runs local RapidOCR; OCR lines stay read-only, show pixel bounds and counts, and can be handed to search, discovery or the board. No continuous screen recording, wake word or cloud audio is involved. [Streaming and OCR rules](docs/roadmap.md#streaming-voice-region-ocr-and-local-speech) · [Reproduce the recording](scripts/demos/26-perception.py)

### Follow one closed loop across runtimes

![A query, a capability run, a standing goal, a decision checkpoint and a discovery watch become linked processes; revoking one source invalidates all of them with a reason](docs/demos/27-closed-loop.gif)

Every action that uses workspace evidence now records an intent process: goal, origin, status, referenced source ids and hashes, output summary and lifecycle events. **闭环进程** (also in the dock and `Ctrl+K`) lists processes from search, capability runs, standing goals, discovery watches and decision checkpoints. Evidence references and targets stay separate; **继续工作** re-enters the owning page with the current grant and re-checks current data instead of replaying an old answer. Revoking a source, changing a file version, stopping a goal/watch, deleting a checkpoint or revoking/uninstalling a capability marks dependent processes invalidated with a reason and disables resume. Source files are never modified and late actions cannot revive an invalidated process. [Closed-loop rules](docs/roadmap.md#closed-loop-intent-process-ledger) · [Reproduce the recording](scripts/demos/27-closed-loop.py)

### Speak, select and revise without losing context

<details>
<summary><strong>Compare two reports without uploading them</strong> · Windows panel, no model needed</summary>

Press `Ctrl+Shift+O` and select [baseline](docs/metrics-baseline.md) and [current](docs/metrics-current.md) in order. Within 15 seconds, enter `regressions only`. Latency rose while throughput fell. `unmatched only` separates changed units, additions and missing values. Press `Alt+5` to compare the release decisions, then `Alt+4` to return to numbers. The same two snapshots support both views. [Supported formats](docs/roadmap.md#metric-reports)

For a passage from another app, use `Ctrl+Shift+V`. On supported Windows controls, explicitly request the previous window's selection within 30 seconds. Review it or paste plain text. Use A alone for search, A and B for comparison, or send A as an **unsaved** board draft. `Esc` clears the grant. [Selection handoff](docs/roadmap.md#windows-selection-handoff)

</details>

<details>
<summary><strong>Check an image by voice</strong> · local Whisper and Chinese CLIP</summary>

![A spoken description is reviewed before matching an image. A revised description changes the score.](docs/demos/21-visual.gif)

Use `Ctrl+I` for a JPEG or PNG. Hold `F8` to speak, review the final transcript, then press Enter. A partial transcript is a preview, not a command. Editing the description retires the previous match. In system mode you can carry the reviewed **text only** into a discovery preview. The image is not subscribed or indexed. The demo uses a synthetic microphone. Similarity is not a probability or open-ended visual question answering.

[Native guide](docs/native-desktop.md) · [Voice and image recording](scripts/demos/21-visual.py)

</details>

<details>
<summary><strong>Bring new footage to an interview brief</strong> · authorized folder, seven-day watch</summary>

![Discover a forest scene in an incoming video, review its matching speech and add two references to the board](docs/demos/18-20-activity.gif)

Enter `订阅画面：绿色树林里的小路`, select a folder and a brief, then add a new file. In the sample, visual matching locates **00:07–00:14**. Whisper independently identifies what was said in that interval. Review the original before both references are added together. No automatic upload or continuous screen capture.

[Watch rules](docs/roadmap.md#activity-runtime) · [Original video](agentic-os/media-examples/C001.mp4) · [Media search demo](docs/demos/05-media.gif) · [Reproduce discovery](scripts/demos/18-20-activity.py)

</details>

<details>
<summary><strong>Turn evidence into an editable deliverable</strong> · Studio, Word and PowerPoint</summary>

![Propose a change to one passage and keep the rest of the draft intact](docs/demos/06-writing.gif)

In Studio, choose *A Light Across the Bay → The night crossing → Field notes*. Review a rewrite, edit it or discard it before saving. The source stays intact. A pinned query follows changes; an export captures a specific revision.

[Writing guide](docs/studio.md) · [Word](docs/demos/06-field-notes.docx) · [Markdown](docs/demos/06-field-notes.md) · [PowerPoint](docs/demos/04-brief.pptx) · [Slides with media](docs/demos/05-evidence.pptx) · [Chinese document with timecode](docs/demos/06-clip.docx)

See the [demo index](#product-tour) above for every recording and its reproduction script.

</details>

Recordings use isolated sample data. Captions and pointer markers were added, file pickers may be omitted and waits are shortened. These are workflow demonstrations, not speed or accuracy benchmarks.

## Build a capability

**An extension supplies a transformation. AutOS supplies the permission check, renderer and review step.** In **能力中心**, install the [quality-check example](agentic-os/public/quality.autos.json), grant `实验室/回归测试.csv` and use `Ctrl+K` to select it. You can also enter `运行能力：检查检索质量` in the global panel. Rows below 75% appear with line numbers. Pin the result, restart, then revoke the grant. The old card becomes unavailable.

![Install, authorize, invoke and uninstall a capability on the native desktop](docs/demos/21-22-native.gif)

API 2 adds explicit permissions (`["snapshot.read"]` only), an explicit `sideEffect: "none"` boundary, grouped summaries and value ordering, with provider metadata shown before install and grant. Import [the grouped summary example](sdk/examples/quality-groups.autos.json), grant one CSV, run `汇总低命中率项目`, pin the reviewed result, then revoke access to see the old card become unavailable.

![A grouped summary capability declares explicit boundaries, produces two project groups with evidence lines, pins to the board and becomes unavailable after revocation](docs/demos/25-capabilities.gif)

Try an external package without installing it:

```sh
node agentic-os/scripts/sdk.mjs validate sdk/examples/follow-up.autos.json
node agentic-os/scripts/sdk.mjs run sdk/examples/follow-up.autos.json sdk/examples/review.md
```

The sample returns the two unchecked items on lines 3 and 5. API 1 supports bounded CSV/TSV comparisons, text extraction and time-stamped speech cues. API 2 adds explicit read-only boundaries, grouped summaries and ordering; neither version runs third-party scripts, network calls or writes. [SDK contract](sdk/README.md) · [Grouped summary example](sdk/examples/quality-groups.autos.json) · [Speech example](sdk/examples/interview.autos.json) · [Native desktop recording](scripts/demos/21-22-native.py) · [Capability API 2 recording](scripts/demos/25-capabilities.py)

## Architecture

**Four runtimes share one task.** Intent resolves scope and corrections. Content prepares authorized evidence. Agent coordinates bounded execution and review. Surface binds results to components that can trigger another action. If a request is superseded, its late response cannot replace the active view. A shared **intent process ledger** (`agentic-os/server/closed-loop.js`) links goals, evidence versions, outputs and invalidation reasons across the runtimes; it records and revalidates, but never executes a write or replays an approval.

[![Intent, Content, Agent and Surface runtimes and their feedback paths](docs/assets/runtime.svg)](docs/assets/runtime.svg)

### Reuse work without freezing the answer

- **Content:** in the [five-source offline check](scripts/measure-cache.mjs), editing one CSV invalidated one parse. Four sources were reused and the chart picked up the new value.
- **Layout:** the viewer cache stores compatible component order separately from the evidence. A briefing can reuse the arrangement while verifying new rows.
- **Inference:** in a [local CPU writer run](docs/writer-cache.md), changing a prompt's final word reused 187 prefix tokens and evaluated 7 new input tokens. The model still generated an answer. Set `AUTOS_KV_CACHE=1` to opt in.

[![Content ingestion, retrieval, evidence checks and cache lifetime](docs/assets/content.svg)](docs/assets/content.svg)

[Content design](docs/autos-content-design.md) · [Media pipeline](docs/autos-media-design.md) · [Interaction research](docs/skydive-engineering.md) · [Artwork source](scripts/readme-art.py)

## What runs locally

- **Data:** local services listen on loopback. SQLite stores indexes, notes, goals and revisions in plaintext. Use a trusted single-user machine; this is not an encrypted vault.
- **Consent:** temporary selections are not silently indexed. Deleting or revoking a source removes dependent checkpoints, including attached board snapshots. Independent notes and previously exported copies remain. [Export policy](docs/export-control.md) · [Web snapshots](docs/web-sources.md)
- **Compute:** foreground requests can defer or interrupt media indexing. Under memory pressure the system can release the worker and retry the file from the beginning. CPU is the tested path. GPU/NPU performance, continuous video understanding and general autonomous execution are not established.
- **Continuity:** the local service must be running to observe changes. It does not work while powered off. A paused Java task survives a Node restart only if its worker is still alive.

## Product direction

The next release is about making these workflows feel like one product. The priorities are a consistent command language and visual system, smoother transitions between speech, selection and media, and a broader SDK with explicit access boundaries. **The test is whether a user can change tools without losing evidence, edits or control.** The first increments are implemented above: one command catalog, shared chrome, a reviewed-text handoff rail, duplex read-only voice checks, a resident SenseVoice streaming worker with optional local TTS and one-shot region OCR, the SDK 2 declarative capability bus with explicit boundaries, and a cross-runtime closed-loop intent process ledger with revocation/version invalidation. The next candidates are compared with MiniSkydive, open-skydive and OpenSky in the roadmap: read-only MCP/Skill connectors on a replaceable provider bus, unified event-source watches, deeper latency benchmarks/OCR layouts and read-only accessibility/compute deepening. Third-party runtime isolation, package signing and production accounts remain outside the verified boundary.

[Engineering roadmap](docs/roadmap.md) · [Comparison and next increments](docs/roadmap.md#comparison-and-next-increments) · [Reproduce the board demo](scripts/demos/15-board.py) · [Sample provenance](docs/media-fixtures.md)

## Linux

The web examples remain user-space applications. A separate experimental [Linux image](docs/linux-image.md) boots the local Node and SQLite runtime on x86-64 QEMU. The acceptance run exercises a fresh virtual disk, a saved query across reboot, an upgrade and a deliberately failing trial with rollback. No physical disk or host bootloader is modified.

The [X11 session](docs/linux-session.md) runs in Openbox. The [A21 disk trial](docs/native-desktop.md#linux-x11) boots an installed X11 system, verifies native app switching and capability persistence, then tests upgrade and rollback. It uses a light xterm client in Xvfb. Earlier [Chromium guest validation](docs/linux-graphics.md) and the serial image are separate tests, not a bare-metal graphical installer. See [cross-platform contracts](docs/linux-contracts.md) and [acceptance results](docs/acceptance.zh-CN.md). Image binaries are local build products, not part of the Apache-licensed source package.

## Contributing

Found a reproducible mismatch between a result and its source? Include the smallest **synthetic** example, the command, the expected result and your OS. Do not attach private documents or credentials. Run the relevant checks from the repository root:

```sh
python -m pip install pytest
python -m pytest
npm --prefix agentic-os test
npm --prefix agentic-os run check
```

The [runtime guide](agentic-os/README.md) covers optional Java integration tests and [the demo scripts](scripts/demos/) reproduce the recordings. If AutOS helps you finish a real task, star this repository or contribute a workflow others can reproduce.

## Design references and license

[Opensky](https://saadkamal.github.io/opensky/) informed our approach to interruptible interaction. AutOS extends that idea across the system: a correction supersedes a pending query, a changed source invalidates its approval, and a job can outlive its window. See the [engineering comparison](docs/skydive-engineering.md) and [AutOS kernel contracts](src/autos).

**[Apache License 2.0](LICENSE)** permits commercial use, modification and redistribution under its terms. Retain applicable notices and mark modified files. See [NOTICE](NOTICE). Separately obtained backends, model weights and third-party materials retain their own licenses.
