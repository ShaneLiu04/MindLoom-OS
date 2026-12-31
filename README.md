<p align="center"><a href="docs/film/mindloom.zh-CN.mp4"><img src="docs/film/mindloom.zh-CN.webp" width="100%" alt="The MindLoom OS explainer: one sentence becomes a three-page report, the architecture builds up layer by layer, and each of the four runtimes is shown at work"></a></p>
<p align="center"><strong><a href="docs/film/mindloom.zh-CN.mp4">▶ Watch the full explainer (3 min 34 s, music only, on-screen text in Chinese)</a></strong><br><sub>0:18 The experience · 0:49 Architecture · 1:14 Intent · 1:38 Content · 2:03 Agent · 2:25 Surface · 2:40 More of the desktop · 2:52 One sentence, end to end · 3:08 On-device performance<br>Real recordings with waits trimmed. Sample data; the spoken input was synthetic.</sub></p>
<p align="center">
  <strong>English</strong> · <a href="README.zh-CN.md">简体中文</a> ·
  <a href="#why-it-matters">Value</a> · <a href="#the-experience">Experience</a> · <a href="#architecture">Architecture</a> · <a href="#what-is-new-here">Technology</a> · <a href="#quick-start">Quick start</a> ·
  <a href="#build-a-capability">SDK</a> · <a href="#what-to-expect">Limits</a> · <a href="#contributing">Contribute</a>
</p>
<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-Apache--2.0-1d1d1f" alt="Apache 2.0"></a>
  <img src="https://img.shields.io/badge/Node.js-22.13%2B-1d1d1f" alt="Node.js 22.13+">
  <img src="https://img.shields.io/badge/Windows-native_desktop-0066d6" alt="Windows desktop">
  <img src="https://img.shields.io/badge/Linux-experimental-86868b" alt="Linux experimental">
</p>

# MindLoom OS

**An AI-native agentic OS for work you have to stand behind.** Say what you need and the interface forms around the sentence. Every fact in it leads back to a line in your own files. When one of those lines changes, MindLoom tells you which of your decisions depended on it.

![One spoken sentence becomes a three-page report with a chart, milestones and a film clip. Page two turns into a table, a line is shortened, and the file opens in PowerPoint](docs/demos/32-report.gif)

**[Watch with sound](docs/demos/32-report.mp4).** "Turn Xingzhou's half year into a three-page report, with that forest clip." The pages form while you are still talking, and each correction changes one page. A model on this computer understands every sentence. No mouse and no typing: `F9` starts it, and one press of Enter lets the file out.

| Today | With MindLoom |
| --- | --- |
| You collect material, then build the slides yourself | You say what you need. The report forms, and every figure leads back to its row |
| You read everything, then start writing | It reads and writes. You change its course at any time, and every sentence has a source |
| You learn the commands | You say it your own way. When it could mean two things, it asks |
| The assistant answers and you hope it is right | Each spoken fact lights up its file and line |
| Tomorrow you start by finding your place | "Pick up what I left half done yesterday" |
| You wait for it to finish talking | You talk over it. It stops, answers, and can pick up where it left off |
| The number changes next week and nobody notices | The decision that relied on it comes back for review |
| Changing anything means finding the right button | It reads the change back. "Confirm" does it, "undo" takes it back |
| "Allow access" is forever | Say so, and one file is closed along with the results that depend on it |

## Why it matters

Only a small part of a project review needs your judgment. The rest goes into finding reports, copying figures, checking notes and fixing layouts. MindLoom gives that work to the system.

| For | Value |
| --- | --- |
| **People who answer for their conclusions** | Less copying and re-checking. Material, progress and evidence stay together, and a changed figure comes back to you |
| **Developers** | One capability can serve many interfaces. You write the computation; the system supplies permission, interaction and review |
| **Device and system makers** | Intent, content and interface stay at the system level. Data is processed on the device, and the model can be changed |

## The experience

All of these are controlled by voice and recorded at original speed.

### 1. Hand it over and keep talking

![A task is handed over and redirected halfway while other questions are answered. It reports when done, every sentence leads to its source, then it is shortened and kept](docs/demos/36-work.gif)

**[Watch with sound](docs/demos/36-work.mp4)**

"Go through the review minutes and the test data, find the risks, and write one page for my boss." It reads in the background while you go on talking. "Leave Yunfan out, focus on the delay" changes its course at once, and a question about something else is still answered. When the page is ready, it waits for you to finish before saying so.

Every sentence is marked as a **fact** or a **judgement** and lists the file and line it rests on. A sentence whose figures, dates or direction do not match the source never reaches you. If your files say nothing about a subject, it tells you so instead of writing something anyway.

### 2. Good morning

![The next morning it lists what changed overnight and which result is affected. One word updates it, and a habit is remembered](docs/demos/37-morning.gif)

**[Watch with sound](docs/demos/37-morning.mp4)**

Say "good morning" and it tells you which line of which file changed, what is new, and which of yesterday's results is now out of date. "Do it again" updates it. Say "from now on, lead with the conclusion" and it reads that back, then remembers it only after you confirm. Each habit can be paused or forgotten in the control center.

### 3. Say it your own way

![Everyday phrasing instead of commands: a dip, a gap, a vague "compare" that gets a question back, a threshold and a half-remembered line of film](docs/demos/33-own-words.gif)

**[Watch with sound](docs/demos/33-own-words.mp4)**

"How come September went down?" "If it falls under ninety, let me know." None of these are commands. A local model turns each sentence into an operation, and the screen shows in blue what it understood. When you only say "compare", it asks which two.

The model chooses the operation. It does not supply the figures, and it cannot say yes for you.

### 4. Pick up where you stopped

![The next day the same report returns with updated figures and an unconfirmed note. Yesterday's and today's versions are compared, with two corrected rows highlighted](docs/demos/34-next-day.gif)

**[Watch with sound](docs/demos/34-next-day.mp4)**

"Pick up what I left half done yesterday" brings back the same pages in the same order, along with the note you never confirmed. Two rows were corrected overnight, so the pages already use the new figures. "Compare it with yesterday's version" puts both side by side and marks what moved.

### 5. Ask from any program

![A sentence is selected in another program. A small capsule opens at the edge of the screen, finds that 92% should be 86.4%, and later opens the calculator](docs/demos/35-anywhere.gif)

**[Watch with sound](docs/demos/35-anywhere.mp4)**

Press `Ctrl+Alt+J` in any program. A small capsule appears and your window stays in front. "Check the sentence I selected" finds that the draft says 92% where the file says 86.4%, on line 8. The selection is read only when you ask about it. "Open the calculator" simply opens it.

### 6. Talk over it

![A nod does not stop the reply. An interruption does. "Continue" returns to the unfinished sentence. A note is read back, confirmed, then undone](docs/demos/28-talk.gif)

**[Watch with sound](docs/demos/28-talk.mp4)**

Say "right, OK" and it carries on. Ask a question and it stops to answer. Say "continue" and it returns to the sentence you cut off. Anything it is about to write is read back first: "confirm" does it, "undo" takes it back, and hearing its own voice say the word does not count.

### 7. Ask for what you remember

![A forest shot is found from its description and the recording answers. The next shot, a spoken word and a photo each lead to another moment, and one clip is kept](docs/demos/29-media.gif)

**[Watch with sound](docs/demos/29-media.mp4).** The files are named `C001.mp4`, `C002.mp4` and `P001.jpg`. Nobody says or types a name.

"What did they say in the forest video?" opens the film at 0:07 and **plays the original recording** instead of paraphrasing it. You can also search for something someone said, or use a photo to find the film it resembles.

### Up close, by hand

Everything also works with a mouse and keyboard. These recordings show the detail behind the conversation.

<table>
<tr>
<td width="50%"><img src="docs/demos/15-board.gif" alt="A project review becomes a briefing. After a restart, one corrected row is reviewed and updated in place"><br><strong>A board of live references.</strong> When a figure is corrected, the old one is hidden until you review the new row.</td>
<td width="50%"><img src="docs/demos/16-17-goals.gif" alt="With the browser closed, a measurement crosses a threshold. After a restart one draft is waiting"><br><strong>Goals that outlive the window.</strong> Chrome is closed when the number moves. One draft is waiting on return.</td>
</tr>
<tr>
<td><img src="docs/demos/12-13-history.gif" alt="Original and corrected evidence side by side, then from the measurement back to both decisions"><br><strong>Decisions keep their evidence.</strong> See what you knew then beside what the file says now.</td>
<td><img src="docs/demos/27-closed-loop.gif" alt="A query, a capability, a goal, a checkpoint and a watch are linked. Revoking one source invalidates all of them"><br><strong>One revocation, every dependent.</strong> Each process stops, says why, and cannot be resumed.</td>
</tr>
</table>

### More of the desktop

<table>
<tr>
<td width="50%"><img src="docs/demos/18-20-activity.gif" alt="A new video arrives, a matching shot is found and two references are approved"><br><strong>New footage finds its brief.</strong> Watch a folder for a scene, review the match, approve it.</td>
<td width="50%"><img src="docs/demos/06-writing.gif" alt="One passage is rewritten while the rest of the draft stays intact"><br><strong>Rewrite one passage.</strong> A local model proposes; the rest of the draft is untouched.</td>
</tr>
<tr>
<td><img src="docs/demos/04-brief.gif" alt="A saved query becomes an editable PowerPoint"><br><strong>Leave with a real file.</strong> Editable PowerPoint, Word and Markdown, with sources.</td>
<td><img src="docs/demos/06-clip.gif" alt="A timed clip and its transcript are placed in a Word document"><br><strong>Quote a moment of video.</strong> Keyframe, transcript and timecode, in Word.</td>
</tr>
<tr>
<td><img src="docs/demos/23-unified.gif" alt="A selected evidence line is handed to the board and then to discovery"><br><strong>Carry words between tools.</strong> Select once, then search, note or watch.</td>
<td><img src="docs/demos/21-22-native.gif" alt="A capability is installed, granted one file, used and removed"><br><strong>Install a capability.</strong> It gets one version of one file, and nothing else.</td>
</tr>
</table>

<details>
<summary><strong>Every recording and how to reproduce it</strong></summary>

| Demo | Watch | Script | Needs |
| --- | --- | --- | --- |
| **Voice only:** work handed over while you talk | [GIF](docs/demos/36-work.gif) · [MP4](docs/demos/36-work.mp4) | [36](scripts/demos/36-work.py) | voice, understanding, reading |
| **Voice only:** overnight changes and a habit | [GIF](docs/demos/37-morning.gif) · [MP4](docs/demos/37-morning.mp4) | [37](scripts/demos/37-morning.py) | voice, understanding, reading |
| **Voice only:** a report from one sentence | [GIF](docs/demos/32-report.gif) · [MP4](docs/demos/32-report.mp4) | [32](scripts/demos/32-report.py) | voice, vision, planner |
| **Voice only:** your own words | [GIF](docs/demos/33-own-words.gif) · [MP4](docs/demos/33-own-words.mp4) | [33](scripts/demos/33-own-words.py) | voice, vision, planner |
| **Voice only:** the next day | [GIF](docs/demos/34-next-day.gif) · [MP4](docs/demos/34-next-day.mp4) | [34](scripts/demos/34-next-day.py) | voice, vision, planner |
| **Voice only:** from any program | [GIF](docs/demos/35-anywhere.gif) · [MP4](docs/demos/35-anywhere.mp4) | [35](scripts/demos/35-anywhere.py) | voice, planner, Electron |
| **Voice only:** one long take | [GIF](docs/demos/30-voice.gif) · [MP4](docs/demos/30-voice.mp4) | [30](scripts/demos/30-voice.py) | voice, vision, planner |
| **Voice only:** taking turns, confirm and undo | [GIF](docs/demos/28-talk.gif) · [MP4](docs/demos/28-talk.mp4) | [28](scripts/demos/28-talk.py) | voice, planner |
| **Voice only:** film, photos and speech | [GIF](docs/demos/29-media.gif) · [MP4](docs/demos/29-media.mp4) | [29](scripts/demos/29-media.py) | voice, vision, planner |
| **Voice only:** coming back | [GIF](docs/demos/31-return.gif) · [MP4](docs/demos/31-return.mp4) | [31](scripts/demos/31-return.py) | voice, planner |
| Work board | [GIF](docs/demos/15-board.gif) | [15](scripts/demos/15-board.py) | |
| Standing goals | [GIF](docs/demos/16-17-goals.gif) | [16–17](scripts/demos/16-17-goals.py) | |
| Evidence history | [GIF](docs/demos/12-13-history.gif) | [12–13](scripts/demos/12-13-history.py) | |
| Closed loop | [GIF](docs/demos/27-closed-loop.gif) | [27](scripts/demos/27-closed-loop.py) | |
| Discovery | [GIF](docs/demos/18-20-activity.gif) | [18–20](scripts/demos/18-20-activity.py) | voice, vision |
| Capability SDK 2 | [GIF](docs/demos/25-capabilities.gif) | [25](scripts/demos/25-capabilities.py) | |
| Native desktop | [GIF](docs/demos/21-22-native.gif) | [21–22](scripts/demos/21-22-native.py) | Electron |
| Shared commands | [GIF](docs/demos/23-unified.gif) | [23](scripts/demos/23-unified.py) | |
| Sources · briefing | [GIF](docs/demos/04-sources.gif) · [GIF](docs/demos/04-brief.gif) | [04](scripts/demos/04-sources.py) | |
| Media canvas · slides | [GIF](docs/demos/05-media.gif) · [GIF](docs/demos/05-evidence.gif) | [05](scripts/demos/05-media.py) | voice, vision |
| Clip to Word | [GIF](docs/demos/06-clip.gif) | [06](scripts/demos/06-clip.py) | voice, vision |
| Studio writing · sources | [GIF](docs/demos/06-writing.gif) · [GIF](docs/demos/06-sources.gif) | [06](scripts/demos/06-studio.py) | writer |
| Budget edit | [GIF](docs/demos/01-workspace.gif) | [01](scripts/demos/01-workspace.py) | |
| Panel: voice checks · image | [GIF](docs/demos/24-duplex.gif) · [GIF](docs/demos/21-visual.gif) | [24](scripts/demos/24-duplex.py) · [21](scripts/demos/21-visual.py) | Electron, voice |
| Earlier name and interface: panel · background task · screen region | [GIF](docs/demos/02-intent.gif) · [GIF](docs/demos/03-tasks.gif) · [GIF](docs/demos/26-perception.gif) | [02](scripts/demos/02-intent.py) · [03](scripts/demos/03-tasks.py) · [26](scripts/demos/26-perception.py) | Electron, Java, voice |

All recordings use isolated sample data. The eight voice recordings run in real time and use a synthetic voice. Seven run in a browser, and their scripts fail if a single mouse event occurs. In 34, yesterday is a service whose clock was set back 24 hours. In 35, the calculator window was moved into view. The others add captions, shorten waits and may skip file pickers, so they do not show speed.

</details>

## Architecture

An operating system has always managed applications, files and windows. MindLoom adds three things on top: **what you mean, what you know, and the interface that forms around the task.**

<p align="center"><a href="docs/assets/paradigm.png"><img src="docs/assets/paradigm.png" width="100%" alt="From app-centric to intent-centric: separate app windows on the left, a real MindLoom report on the right"></a></p>

| Abstraction | Conventional system | MindLoom OS |
| --- | --- | --- |
| Entry point | Apps, menus, desktop icons | Intent bar, voice, selected text |
| Organizing a task | You pick the software and order the steps | The system reads the intent and arranges the capabilities |
| Data | Files and folders | Originals, indexes, structured facts |
| Software capability | Tied to its own interface | Discoverable, callable, composable |
| Presentation | Designed in advance | Assembled for the task |
| System state | Processes, windows, files | Goals, evidence, decisions, progress |

<p align="center"><a href="docs/assets/runtime.png"><img src="docs/assets/runtime.png" width="100%" alt="Architecture: Intent, Agent and Surface runtimes above; Content Runtime, model cache and surface state below; trust and governance underneath"></a></p>

Models and agents can be replaced. Your material, permissions and progress stay with the system. Each runtime has one job:

<table>
<tr>
<td width="50%"><img src="docs/demos/runtime-intent.gif" alt="Compare, says the person, and the system asks which two"><br><strong>Intent: work out what you want.</strong> A model turns the sentence into one operation and the system checks it. If it is ambiguous, it asks. A new request replaces the old one.</td>
<td width="50%"><img src="docs/demos/runtime-content.gif" alt="A shot is found from its description and the recording answers"><br><strong>Content: understand it beforehand.</strong> Documents, tables, photos and film are indexed while the computer is idle. A question recalls, then checks the original.</td>
</tr>
<tr>
<td><img src="docs/demos/runtime-agent.gif" alt="A review is read back and written only after the spoken confirmation"><br><strong>Agent: act within limits.</strong> A change is read back in full and waits for your yes. A stale result cannot replace a newer request, and old approvals expire.</td>
<td><img src="docs/demos/runtime-surface.gif" alt="Page two becomes a table and the other pages stay as they were"><br><strong>Surface: let the task shape the interface.</strong> Charts, tables and film are assembled from trusted components. Change one part and the rest stays put.</td>
</tr>
</table>

**No model writes interface code**, and facts spoken in Talk are assembled from your rows rather than generated. The model may only reword a line you ask it to, within the limits described below.

### One sentence, through the whole system

The same sentence passes through five steps, and what each step produces can be inspected. Work done once stays in two caches and is reused.

<p align="center"><a href="docs/assets/journey.png"><img src="docs/assets/journey.png" width="100%" alt="A sentence passes through the intent bar, understanding, content fusion, assembly and the live result, with two caches below and a trust layer beside it"></a></p>

### Understanding moves to idle time

<p align="center"><a href="docs/assets/content.png"><img src="docs/assets/content.png" width="100%" alt="Content layer: recall and checking in front, the cognitive store and model cache in the middle, change detection and incremental understanding behind"></a></p>

Opening a file for the first time when you ask about it is too late. MindLoom processes changes while the computer is idle, so a question only has to recall and check. In a [five-source check](scripts/measure-cache.mjs), editing one CSV re-parsed one file and the chart showed the new value. In a [local writer run](docs/writer-cache.md), changing the end of a prompt reused 187 tokens and computed 7.

Indexes, summaries and surfaces inherit the permissions of the file they came from. When it changes or is revoked, they expire with it.

### Actions you can check and take back

A change is read back in full and waits for your confirmation. When a source is updated, deleted or revoked, the conversations, reports, boards, watches and decisions that used it are all dealt with.

<p align="center"><a href="docs/assets/execution.png"><img src="docs/assets/execution.png" width="100%" alt="Six steps in the life of a change, and how five kinds of results respond when one source changes"></a></p>

[Conversation design](docs/roadmap.md#full-duplex-conversation) · [Model and system roles](docs/roadmap.md#model-led-conversation) · [Content design](docs/autos-content-design.md) · [Media pipeline](docs/autos-media-design.md)

## What is new here

Skydive showed how natural a computer feels when it acts while you speak. The next question is why, once the machine understands, the answer should go back into an app someone designed in advance. MindLoom is an open attempt to build both halves together: the understanding, and the interface that forms around it.

| Mechanism | How it works | Seen in the recordings |
| --- | --- | --- |
| **The model decides, the system checks** | A sentence becomes one short line such as `page 2 table`. The same table of operations is the grammar for a local model and the gate for a remote one. [Code](agentic-os/server/intent-ops.js) | Your own words, shown back in blue |
| **It reads while you speak** | The model takes in your words as they arrive, and its instructions stay loaded. When you stop, only the end is left to read. [Code](agentic-os/server/mind-worker.js) | The report forms mid-sentence |
| **One quick model, one thorough one** | A 4B model understands you within a second or two. A 15B model reads in the background; it activates 2.5B parameters at a time, so an ordinary CPU can run it. When you speak, the reading gives way. [Code](agentic-os/server/works.js) | It answers other questions while writing |
| **Checked before you see it** | Every sentence the model writes must name its lines. Figures, dates and direction are compared with the source and mismatches are dropped. Anything the source does not state directly is marked as a judgement. [Code](agentic-os/server/reader.js) | File and line beside each sentence |
| **A rewrite cannot change a fact** | A shortened line is refused if it gains a figure, turns a rise into a fall, moves a figure to another month or invents a cause. [Code](agentic-os/server/mind.js) | "Shorten the line on page one" |
| **The surface is a function of the sentence** | Each utterance is a pure change to the current scene. Half a sentence can be drawn as a draft and undone, because drawing it saves nothing. [Code](agentic-os/server/talk-answer.js) | Chart up 1.0 s into a 2.1 s question; film up 1.2 s into 2.6 s |
| **Lower the voice, then decide** | Sound ducks the reply at once. Words decide what it was: a nod, an echo of its own voice, "stop", or a new request. A cough does not end an answer. [Code](agentic-os/public/duplex.js) | Quieter at 0.2 s, silent at 0.5 s; film silent at 0.9 s |
| **"This" is data** | "This clip" is the shot being shown. Pointing is optional: it resolves to a row or shot on the surface, and the server rejects anything else. [Code](agentic-os/public/surface.js) | "Put this clip on the board", "Which video is this in?" |
| **Originals answer for themselves** | Film sound and synthesized speech share one volume control, so a recording can be quoted, lowered and interrupted like a voice. [Code](agentic-os/server/talk-media.js) | The forest clip |
| **Facts have identities** | A fact carries its file, line and content hash. A changed or revoked source invalidates answers, cards, goals and decisions that used it. [Code](agentic-os/server/closed-loop.js) | Corrected metric, revoked source |
| **Understanding happens ahead of time** | Text, pictures and speech are indexed in the background and yield to you. With the model warm and five media files, a picture query took 10–15 ms. [Code](agentic-os/server/compute.js) | Results before the sentence ends |
| **A change needs two sentences** | One to ask, one to confirm after the full read-back. Half a sentence, an echo or a request older than 60 seconds cannot confirm. Granting access and exporting files still take your hand. [Code](agentic-os/server/talk-answer.js) | "Confirm", then "undo" |

**How well does it understand?** On 30 everyday sentences written after its instructions were fixed, the local Qwen3 4B chose the right operation for 28. On the 53 used while writing them, it was right for 52. On the last 20 open requests, such as "read this for me" or "change direction", written after the checks were fixed, it was right for all 20. The median was about 2 seconds per sentence. This is a small Chinese test set, and you can [read it](agentic-os/eval/intent-cases.js) and [run it](agentic-os/eval/intent.mjs).

Timings come from single runs on one Windows PC using only the CPU, with a synthetic voice fed in as the microphone.

### Beside other open projects

[MiniSkydive](https://github.com/MiG-NJU/MiniSkydive), [Open Skydive](https://github.com/Valen-Team/open-skydive) and [Opensky](https://saadkamal.github.io/opensky/) let an agent operate the apps you already have. We learned from their streaming speech, interruption and approval steps. MindLoom works on what those apps leave scattered: intent, evidence, permission and unfinished work. If you need something to click through other software for you, use one of them. MindLoom does not do that. [Engineering comparison](docs/skydive-engineering.md)

## Quick start

On Windows, with Node.js 22.13+ and npm, from the repository root:

```powershell
npm.cmd --prefix agentic-os ci
npm.cmd --prefix agentic-os run native
```

This needs no API key, model or Java. Afterwards, [Start-MindLoom.cmd](Start-MindLoom.cmd) opens the same desktop. For a browser instead, use `run system` and open [localhost:7667](http://127.0.0.1:7667/).

**Try this first.** Prepare the two models below, press `F9` and say `把星舟半年进展做成三页汇报`. Then say `第二页换成表格`. You can also type in **Talk**. Conversation currently understands Chinese; the main menus are available in English.

### Voice

Prepare the speech model once (about 240 MB), then restart MindLoom:

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r agentic-os\media\requirements.txt
.\.venv\Scripts\python.exe scripts\prepare-media.py --voice
```

Replies are spoken with the Chinese voice installed in Windows. Without one they stay on screen. The microphone closes when you press `F9` again, leave the page or hide the window.

| Say | What happens |
| --- | --- |
| `把星舟做成三页汇报` · `第二页换成表格` · `这句短一点` | Make a report · change one page · reword one line |
| `接着昨天的` · `和昨天那版比一下` | Return to where you stopped · compare versions |
| `停` · `继续` | Stop · return to the unfinished sentence |
| `记到画布，…` · `把这段放进画布` | Draft a note · draft a clip |
| `低于百分之九十就提醒我` | Draft a standing goal for the metric on screen |
| `确认` · `取消` · `撤销` | Accept · drop · take back the last change |
| `看看画布` · `有什么要我看的` | The board · reviews that are waiting |
| `收回回归测试的授权` | Close that file. Reopening it is done by hand |

### Understanding

```powershell
.\.venv\Scripts\python.exe scripts\prepare-planner.py
```

This downloads Qwen3 4B (2.9 GB, Apache-2.0). It runs on the CPU and uses about 0.6 GB of private memory plus the mapped file. The first start prepares its instructions and can take about 40 seconds. Without a model, Talk still understands a set of fixed phrases.

### Reading

```powershell
.\.venv\Scripts\python.exe scripts\prepare-reader.py --eyes
```

This downloads MiniCPM5 15B (9.1 GB) and the engine that runs it, for reading, judging and writing. `--eyes` adds MiniCPM-V 4.7 (1.7 GB), which describes photos and film while the computer is idle. Both run on this computer only. 32 GB of memory is recommended; with too little, the model is not loaded and everything else keeps working. Without it, open requests become a search.

**Prefer an external model?** Open **Control center → Understanding** and enter any HTTPS service that speaks the Chat Completions format, or a local one over HTTP. The key is encrypted for your Windows account and is never sent back to the page. The service receives what you say, project and metric names, months, film file names, page types, and a sentence you ask to rewrite. It never receives file contents, recordings or pictures.

**MiniCPM-o 5.5, full duplex:** if you have a machine that can run `llama-omni-server`, choose MiniCPM-o 5.5 in the same place. It hears the sound itself, decides when you have finished, and proposes operations through the same checks. While the microphone is open, your recording goes to the address you entered, so use your own machine or network. This adapter follows the published protocol and has only been tested against a stand-in server.

**MiniCPM-o 4.5:** you can also connect a [MiniCPM-o 4.5](https://github.com/OpenBMB/MiniCPM-o) server you run. MindLoom uses its turn-based mode. Its full-duplex mode returns speech but no transcript or tool calls, so its answers could not be tied to your files. This adapter follows the published protocol and has only been tested against a stand-in server.

### Photos and film

```powershell
.\.venv\Scripts\python.exe scripts\prepare-media.py
```

This adds Chinese-CLIP and Whisper. Add your own photos and videos to the workspace folder and ask for what is in them.

<details>
<summary><strong>Your own files, the writing model, the Windows panel and Java</strong></summary>

- **Your files:** choose a folder from the tray menu, and only that folder is authorized. Or set `AGENTICOS_WORKSPACE` and `AGENTICOS_DATA` to two separate absolute folders before starting. For the browser version run `node agentic-os/server/index.js --system`. Choosing a folder authorizes indexing, so start with a small one.
- **Writing model:** `.\.venv\Scripts\python.exe scripts\prepare-writer.py`, then see the [writing guide](docs/studio.md).
- **From any app:** `Ctrl+Alt+J` opens the voice capsule. The tray menu opens the file and image panel. There you can compare two reports with `Ctrl+Shift+O`, bring in selected text with `Ctrl+Shift+V`, or check an image with `Ctrl+I`. [Panel guide](docs/native-desktop.md)
- **Inside MindLoom:** `Ctrl+K` finds pages, pending reviews and capabilities.
- **Java runtime (optional):** background budget approvals and richer Office/PDF parsing need a separately built backend. [Setup](agentic-os/README.md) · [Workspace settings](docs/system.md)
- **Coming from AutOS?** This project was called AutOS. Data folders, `AUTOS_*` variables and `.autos.json` packages keep their names, so existing work opens as before.

</details>

## Build a capability

A capability is a JSON file that describes a read-only transformation. MindLoom supplies the permission check, the display and the review step. No third-party code runs.

![A grouped summary capability shows its boundaries, returns two groups with source lines, and becomes unavailable after revocation](docs/demos/25-capabilities.gif)

```sh
node agentic-os/scripts/sdk.mjs validate sdk/examples/follow-up.autos.json
node agentic-os/scripts/sdk.mjs run sdk/examples/follow-up.autos.json sdk/examples/review.md
```

The sample returns two unfinished items, on lines 3 and 5. [SDK contract](sdk/README.md) · [Grouped summary](sdk/examples/quality-groups.autos.json) · [Speech cues](sdk/examples/interview.autos.json)

## What to expect

MindLoom OS is a working prototype that runs above Windows. It is not a kernel, and it is an independent project with no connection to OpenAI.

**What stays with you**

- Indexing, retrieval, speech and the demos above run on your machine. The local service listens on loopback only.
- Notes, goals, indexes and recent conversations, including the figures they showed, are stored in SQLite as plain text. Use a trusted, single-user computer.
- Revoking a source removes what depends on it. Notes you saved and files you exported stay. [Export rules](docs/export-control.md) · [Web pages](docs/web-sources.md)

**What is not proven yet**

- Real microphones, room echo, accents, noise and several speakers. Use headphones if your speakers are loud.
- Camera footage. The sample films are original illustrations with synthetic narration. [Fixtures](docs/media-fixtures.md)
- Speed on a CPU. The screen responds while you speak, but a spoken reply usually starts one to two seconds after you stop. Long requests and rewording can take four to seven. A faster external model shortens this.
- Whether a judgement is right. The system checks figures, dates, direction and line numbers. It cannot check whether an inference makes sense, and it may miss something important, so judgements are marked and left to you. The model can also misread a sentence, which is why it shows what it understood.
- Reading speed. On a 4-core computer with 32 GB, reading three or four short files and writing a page usually takes about a minute, and longer the first time while the model loads. Only the most relevant parts of each file are read, so a long document may not be covered completely.
- Picture descriptions come from a small model and can be wrong. They are only used to help you find a picture.
- External services and MiniCPM-o. All three adapters were tested against stand-in servers, not against a vendor.
- Selected text in every program. Windows text boxes work; programs that hide their selection from accessibility tools do not.
- GPU and NPU performance, and spoken replies outside Windows.
- Goals are only checked while the local service is running.

**Linux** builds are experimental: a [bootable image](docs/linux-image.md) and an [X11 session](docs/linux-session.md) passed install, upgrade and rollback tests in QEMU under the earlier AutOS name. They have not been tested on physical machines. [Acceptance results](docs/acceptance.zh-CN.md)

**Next:** trials with real voices, read-only MCP connectors, and more event sources for goals. [Roadmap](docs/roadmap.md)

## Contributing

The most useful report is a small **synthetic** example where a result does not match its source, with the command, the expected result and your OS. Leave out private files and credentials.

```sh
python -m pip install pytest
python -m pytest
npm --prefix agentic-os test
npm --prefix agentic-os run check
```

If MindLoom changes how you would like to work with a computer, a star helps others find it. A reproducible workflow helps even more. [Runtime guide](agentic-os/README.md)

## License

**[Apache License 2.0](LICENSE)** permits commercial use, modification and redistribution under its terms. Keep applicable notices and mark modified files. See [NOTICE](NOTICE). Separately obtained backends, model weights and third-party materials keep their own licenses.
