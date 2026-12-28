<p align="center"><img src="docs/assets/autos.svg" width="72" alt="AutOS"></p>
<h1 align="center">AutOS · 智行 OS｜AI 原生智能体操作系统</h1>
<p align="center"><strong>把目标交给系统，把每次判断的依据留在手里。</strong></p>
<p align="center">
  <a href="README.md">English</a> · <strong>简体中文</strong> ·
  <a href="#快速开始">快速开始</a> · <a href="#产品演示">产品演示</a> ·
  <a href="#开发软件能力">开发者 SDK</a> · <a href="#系统架构">系统架构</a> ·
  <a href="#linux">Linux</a> · <a href="#参与贡献">参与贡献</a>
</p>
<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-Apache--2.0-00796b" alt="Apache 2.0"></a>
  <img src="https://img.shields.io/badge/Node.js-22.13%2B-315573" alt="Node.js 22.13+">
  <img src="https://img.shields.io/badge/Windows-native_desktop-315573" alt="Windows 原生桌面">
  <img src="https://img.shields.io/badge/Linux-experimental-52677b" alt="Linux 实验构建">
</p>

**AutOS 是本地优先的 AI 原生智能体操作系统原型。** 做项目复盘时，你可以从一句目标开始，在同一张画布里看趋势、查原文、写判断，再把需要持续关注的指标交给后台。资料变化后，系统会把待复核的内容带回来，同时保留你当时看到的依据。

![AutOS 工作画布：核对指标、组织汇报、重启服务，再审核单行更正](docs/demos/15-board.gif)

**留意图里的 86.4% 和 91.2%。** 示例表格被更正后，画布先隐藏失效数值。你核对新行并确认，系统只更新这一张卡片。重启前写下的发布门槛、批注与布局都保留了。达到门槛也不会自动批准上线。

Skydive 展示了智能体操作现有软件的方式。AutOS 探索的是另一层设计：**软件提供计算能力，操作系统按任务组织内容与界面。** 有结构化数据时，智能体可以直接读取获准使用的字段；人则通过趋势图、时间轴和原文做判断。换一种视图，不必重新导入一遍资料。

AutOS 构建在现有操作系统之上。Windows 原生桌面是主要体验，Linux 仍为实验构建。项目独立开发，与 OpenAI 无隶属关系。

## 快速开始

准备 Node.js 22.13+ 和 npm，在 Windows 仓库根目录执行：

```powershell
npm.cmd --prefix agentic-os ci
npm.cmd --prefix agentic-os run native
```

安装依赖后，也可双击 [Start-AutOS.cmd](Start-AutOS.cmd)。桌面会自动启动本地服务，使用空闲回环端口。**以下体验不需要 API 密钥、模型权重或 Java。**

### 第一次项目复盘

1. 在首页点「复盘星舟项目」，或输入 `分析星舟项目进展`。点击九月低点，回到[示例 CSV](agentic-os/canvas-examples/实验室/回归测试.csv)核对 **69.8%**。
2. 按 `Ctrl+K` 选择「工作画布」，点击「加入当前查询来源」。核对清单再确认。画布绑定来源版本，不沿用查询的日期筛选。
3. 点九月的柱子，选择「关联此行」。系统会推荐同期[评审纪要](agentic-os/canvas-examples/会议/评审纪要.md)。只勾选真正支持判断的行，写下理由，保存检查点。
4. 回到画布添加笔记，输入「切换到汇报」。拖动卡片的点阵手柄，调整指标与批注的宽度。点「演示画布」隐藏编辑控件，按 `Esc` 返回。

**两个入口，适合两种场合。** 在其他应用中按 `Ctrl+Alt+J` 唤起 Windows 面板，快捷键冲突时备用 `Ctrl+Alt+K`。在工作空间内按 `Ctrl+K` 查找操作、待审事项及已授权扩展。方向键选择，回车打开，`Esc` 取消。普通搜索不会自动执行同名扩展。

<details>
<summary><strong>按需配置：</strong>网页模式、个人资料、本地模型与 Java 引擎</summary>

- **网页模式**：把 `run native` 替换为 `run system`，打开[首页](http://127.0.0.1:7667/)。此时若需要 Windows 面板，再另开终端运行 `npm.cmd --prefix agentic-os run desktop -- --system`。原生与网页模式默认使用不同的示例库。文档中的 7667 端口链接仅适用于网页模式。
- **自己的资料**：把 `AGENTICOS_WORKSPACE` 和 `AGENTICOS_DATA` 设为两个独立、互不嵌套的绝对路径，再启动原生桌面。网页模式使用 `node agentic-os/server/index.js --system`，不要带 `--examples`。选择工作区即授权本地索引，建议先用小型专用目录，不要选择整个用户目录。
- **本地模型**：先停止服务，按需要运行以下准备命令。首次下载需联网。只用听写时，在媒体准备命令后加 `--asr-only` 即可，不需要写作模型。

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r agentic-os\media\requirements.txt
.\.venv\Scripts\python.exe scripts\prepare-media.py
.\.venv\Scripts\python.exe scripts\prepare-writer.py
```

- **可选 Java 引擎**：后台预算审批与增强 Office/PDF 解析需要另外构建兼容的后端。[适配器配置](agentic-os/README.md) · [工作区设置](docs/system.md) · [完整指南](GUIDE.zh-CN.md)
- **最小示例**：只用 Node 运行 `node agentic-os/server/index.js --examples`，打开[旅行编辑示例](http://127.0.0.1:7660/)。这是独立示例，不包含统一桌面。

</details>

## 产品演示

全部实录采用同一套画面：1280×720、`AutOS / <演示>` 页脚、英文解说与一致的指针/点击标记。资料均为隔离样本；文件选择器可能省略、等待时间已压缩，属于工作流演示，不是速度或准确率基准。

| 演示 | 里程碑 | 内容 | 运行环境 | 观看 | 复现 |
| --- | --- | --- | --- | --- | --- |
| 工作区编辑 | A01 | 预览、确认、撤销与重启恢复 | Chrome | [GIF](docs/demos/01-workspace.gif) | [脚本](scripts/demos/01-workspace.py) |
| Windows 面板 | A02 | 全局快捷键、单文件授权与 15 秒内纠正 | Windows + Electron | [GIF](docs/demos/02-intent.gif) | [脚本](scripts/demos/02-intent.py) |
| 后台审批 | A03 | 关闭所有窗口，Java 工作者规划并等待审批 | Java Craft 运行时 | [GIF](docs/demos/03-tasks.gif) | [脚本](scripts/demos/03-tasks.py) |
| 多源资料 | A04 | 多源画布、原文行核对与 CSV 实时更新 | Chrome | [GIF](docs/demos/04-sources.gif) | [脚本](scripts/demos/04-sources.py) |
| 生成汇报 | A04 | 固定查询、切换项目并导出可编辑 PPTX | Chrome | [GIF](docs/demos/04-brief.gif) | [脚本](scripts/demos/04-sources.py) |
| 媒体检索 | A05 | 本地 CLIP + Whisper 检索照片、视频与语音 | Chrome + 本地模型 | [GIF](docs/demos/05-media.gif) | [脚本](scripts/demos/05-media.py) |
| 媒体证据汇报 | A05 | 图片、片段与图表进入 PPTX，撤权后失效 | Chrome + 本地模型 | [GIF](docs/demos/05-evidence.gif) | [脚本](scripts/demos/05-media.py) |
| 视频到 Word | A06 | 带时间码的转写与关键帧写入 DOCX | Chrome + 本地模型 | [GIF](docs/demos/06-clip.gif) | [脚本](scripts/demos/06-clip.py) |
| 创作室写作 | A06 | 本地 Qwen 续写、单句改写与撤销 | Chrome + 写作模型 | [GIF](docs/demos/06-writing.gif) | [脚本](scripts/demos/06-studio.py) |
| 创作室素材 | A06 | 重启恢复、插图编排与 DOCX/Markdown 导出 | Chrome + 写作模型 | [GIF](docs/demos/06-sources.gif) | [脚本](scripts/demos/06-studio.py) |
| 证据与时间 | A12–13 | 更正影响、只读历史回看与追加判断 | Chrome | [GIF](docs/demos/12-13-history.gif) | [脚本](scripts/demos/12-13-history.py) |
| 工作画布 | A15 | 复盘转汇报、拖拽缩放、重启与单行更新 | Chrome | [GIF](docs/demos/15-board.gif) | [脚本](scripts/demos/15-board.py) |
| 持续意图 | A16–17 | 关窗后阈值触发、重启复核与决定记录 | Chrome | [GIF](docs/demos/16-17-goals.gif) | [脚本](scripts/demos/16-17-goals.py) |
| 主动发现 | A18–20 | 目录订阅、树林片段、同期语音与入板审批 | Chrome + 本地模型 | [GIF](docs/demos/18-20-activity.gif) | [脚本](scripts/demos/18-20-activity.py) |
| 图文语音 | A21 | 核对语音描述后本地匹配图片 | Electron + ASR/CLIP | [GIF](docs/demos/21-visual.gif) | [脚本](scripts/demos/21-visual.py) |
| 原生桌面 | A21–22 | 能力安装、授权、调用、重启与撤销 | Electron | [GIF](docs/demos/21-22-native.gif) | [脚本](scripts/demos/21-22-native.py) |
| 统一操作语言 | P0 | 命令目录、已核对文字交接、画布草稿与画面线索 | Chrome | [GIF](docs/demos/23-unified.gif) | [脚本](scripts/demos/23-unified.py) |
| 双工语音 | A11 | 说话中只读核查与口头纠正 | Electron + 本地 ASR | [GIF](docs/demos/24-duplex.gif) | [脚本](scripts/demos/24-duplex.py) |
| 能力 SDK 2 | A22 | 显式权限、分组摘要、固定与撤销级联 | Chrome | [GIF](docs/demos/25-capabilities.gif) | [脚本](scripts/demos/25-capabilities.py) |
| 流式感知与局部画面 | A11 | 常驻 SenseVoice partial、可选本地朗读与局部画面 OCR | Electron + 本地 ASR/OCR | [GIF](docs/demos/26-perception.gif) | [脚本](scripts/demos/26-perception.py) |
| 闭环进程 | IntentProcess | 查询、能力、持续意图、检查点与订阅进程，一次撤权级联失效 | Chrome | [GIF](docs/demos/27-closed-loop.gif) | [脚本](scripts/demos/27-closed-loop.py) |

† 后台审批需要另行构建的 Java Craft 后端。脚本已保留；GIF 沿用较早的画面并统一了页脚格式。

### 把已核对文字交给下一步

![选中一条证据原文，以未保存草稿交给工作画布，再把同一段文字用作画面线索](docs/demos/23-unified.gif)

左侧 dock、页头、`Ctrl+K` 面板和各页输入框共用一套命令名称。选中一条证据、转写或已保存笔记时，同一组操作提供 **查找资料**、**作为画面线索** 和 **送到工作画布**。工作画布在当前会话中打开未保存草稿，确认保存后才写入笔记。主动发现只预填画面线索，目录、关联文档与授权仍分别确认。全局面板在听写、临时选区或图片描述核对后也给出同样的下一步操作。

[操作语言与文字交接](docs/roadmap.md#unified-command-language-and-handoffs) · [复现录制](scripts/demos/23-unified.py)

### 让系统持续关注一项指标

输入 `持续关注星舟项目首条命中率低于90%`。内置资料的最新值是 86.4%，确认后会立即生成一份草稿。目标绑定具体来源、阈值、期限和触发预算。你可以明确告诉系统，下次复核要先列证据，再给建议。

![AutOS 持续意图：完全退出浏览器，后台生成草稿，重启后审核，再记录决定](docs/demos/16-17-goals.gif)

实录使用另一组延迟测试数据。Chrome 完全退出后，P95 从 **184 ms 变为 236 ms**。重新打开页面前，测试直接读取 SQLite，确认已经产生一份草稿，画布仍为空。重启服务后，待审的还是同一份。确认后才写入独立笔记；如果同时填写决定，系统会在同一事务中保存判断依据。[复现实验](scripts/demos/16-17-goals.py) · [目标生命周期](docs/roadmap.md#standing-goals)

### 从一条更正的数据，追到受影响的决定

十二月的数值被更正，不等于新增了一月份的数据。184 ms 和 236 ms 是同一期的两版记录。AutOS 标出依赖旧值的决定，同时保留没有变化的 **200 ms 评审门槛**。你可以追加新的判断，再从指标反查两版决定。

![AutOS 证据时间线：对照新旧原文、回看历史画布，再从指标反查决定](docs/demos/12-13-history.gif)

同项目、同月份只代表可能相关。只有你确认的事实才算决策依据。回看历史画布不会重放任务。[保留与撤权规则](docs/roadmap.md#evidence-history) · [复现实录](scripts/demos/12-13-history.py)

### 边说边做，只读核查不等说完

![显式双工语音会话在说话过程中提前核对已授权预算，随后无需再次按键即可口头纠正](docs/demos/24-duplex.gif)

在全局面板按 `F9` 或点击「边听边做 F9」显式开始双工会话；按钮与状态持续可见。再按 `F9`、改为键盘输入、失焦、`Esc`、单句 15 秒或会话 60 秒都会停麦。本地音量活动检测自动切句，下一句无需重新按键。仍在说话时，partial 文字只会在**已授权快照**上执行只读核查，界面标明「提前核查 · 仍在倾听」；不写文件、不订阅、不导出、不导航、不申请新权限。新语音会中止上一核查，迟到结果不能覆盖当前视图。final 提交只读结果并保留 15 秒纠正窗口（`make that 3600`、`改成三千六百`、`改查 运河`）；写入与导航仍走显式确认和 P0 的已核对文字交接条。不包含常驻唤醒词、持续录屏、语音合成回话或云端实时音频。

[双工会话规则](docs/roadmap.md#duplex-voice-session) · [复现录制](scripts/demos/24-duplex.py)

### 常驻流式语音、可选朗读与局部画面 OCR

![常驻 SenseVoice worker 在说话中提前准备预算核查，可选本地朗读结果摘要，并让一次性局部画面变成 OCR 证据](docs/demos/26-perception.gif)

双工 worker 现在跨会话与语句保持温热：SenseVoice-Small int8 直接解码 16 kHz PCM 分块（缺失时回退 Whisper tiny），约 0.25 秒给出 partial，并保留 400 ms 预录音避免句首被裁。**朗读 关/开** 可选开启系统本地语音播报结果摘要；播报时暂停麦克风采集防止回声，`Esc`、失焦或重置立即停止。**局部画面**（`Ctrl+Shift+G`）截取当前显示器、显示冻结的全屏选区遮罩，只裁剪一次显式选区并运行本地 RapidOCR；OCR 文字只读展示像素范围与行数，并可交接为查找资料、画面线索或工作画布草稿。不包含持续录屏、唤醒词或云端音频。[流式与 OCR 规则](docs/roadmap.md#streaming-voice-region-ocr-and-local-speech) · [复现录制](scripts/demos/26-perception.py)

### 跨运行时追踪同一个闭环

![一次查询、能力运行、持续意图、决定检查点与画面订阅成为关联进程，撤销一个来源后全部带原因失效](docs/demos/27-closed-loop.gif)

每次使用工作区证据的动作现在都会记录一条意图进程：目标、来源、状态、引用的来源标识与哈希、输出摘要和生命周期事件。**闭环进程**（也在 dock 与 `Ctrl+K` 中）汇总检索、能力运行、持续意图、主动发现订阅和决定检查点。证据引用与操作对象分开保存；**继续工作** 只在当前授权下重新进入所属页面并核对最新数据，不重放旧答案。撤销来源、文件版本变化、停止目标或订阅、删除检查点、撤销或卸载能力都会将依赖进程标记为已失效并写明原因，同时禁用继续。源文件不会被修改，迟到的动作也不能让失效进程恢复。[闭环规则](docs/roadmap.md#closed-loop-intent-process-ledger) · [复现录制](scripts/demos/27-closed-loop.py)

### 从语音、选区和媒体开始工作

<details>
<summary><strong>对比两份报告，不必上传文件</strong> · Windows 面板，无需模型</summary>

按 `Ctrl+Shift+O`，依次选择[基线](docs/metrics-baseline.md)和[当前报告](docs/metrics-current.md)。15 秒内输入「只看退化项」：延迟上升，吞吐下降。「只看待核对」会单列单位变化、新增和缺失。按 `Alt+5` 核对发布决定，按 `Alt+4` 回到数字。两种视图共用同一对只读快照。[格式说明](docs/roadmap.md#metric-reports)

按 `Ctrl+Shift+V` 打开临时选区。对支持的 Windows 控件，可在 30 秒内主动请求上一窗口的选中文字，再预览确认。也可以手动粘贴。只填 A 可以查找，填 A 和 B 可以对比；A 还可送入工作画布成为**未保存草稿**。`Esc` 清除授权。[原生选区说明](docs/roadmap.md#windows-selection-handoff)

</details>

<details>
<summary><strong>对着同一张图，更换描述再核对</strong> · 本地 Whisper 与 Chinese CLIP</summary>

![按住 F8 预览听写，确认后比较图片与描述，换词重试并撤权](docs/demos/21-visual.gif)

按 `Ctrl+I` 选择 JPEG 或 PNG。按住 `F8` 说话，松开核对文字，按回车才匹配。修改描述后旧结果不再代表新请求。在统一模式中，还可以只把已核对的文字带入画面订阅预览，不传图片、不自动订阅。实录使用合成麦克风，余弦相似度不是概率，也不是开放式问答。

[原生桌面指南](docs/native-desktop.md) · [复现图文实录](scripts/demos/21-visual.py)

</details>

<details>
<summary><strong>让新视频主动找到采访提纲</strong> · 在授权目录建立七天订阅</summary>

![新视频进入目录后，系统匹配树林片段，用户核对同期语音并把两份引用加入工作画布](docs/demos/18-20-activity.gif)

输入 `订阅画面：绿色树林里的小路`，选择目录和提纲，确认后再加入新文件。样片中的目标画面位于 **00:07–00:14**。语音模型独立识别该区间的讲述。先回放原片，批准后两份引用才一起进入画布。整个过程不需要持续录屏。

[订阅规则](docs/roadmap.md#activity-runtime) · [带声音的原片](agentic-os/media-examples/C001.mp4) · [媒体检索实录](docs/demos/05-media.gif) · [复现主动发现](scripts/demos/18-20-activity.py)

</details>

<details>
<summary><strong>把证据带进可编辑的交付件</strong> · 创作室、Word 与 PowerPoint</summary>

![创作室：选择段落、核对改写提案并保留其余正文](docs/demos/06-writing.gif)

在创作室打开《林间的约定》，把画面和时间码加入指定章节。局部改写先生成提案，你可以编辑、放弃或接受。原件不被覆盖。固定的查询跟随资料变化，已导出的文件保留交付时的版本。

[写作指南](docs/studio.md) · [带时间码的中文文稿](docs/demos/06-clip.docx) · [Word](docs/demos/06-field-notes.docx) · [Markdown](docs/demos/06-field-notes.md) · [PowerPoint](docs/demos/04-brief.pptx) · [含媒体的汇报](docs/demos/05-evidence.pptx)

全部实录及复现脚本见上方[演示索引](#产品演示)。

</details>

实录使用隔离的示例资料；录制时添加了字幕和点击标记，省略了部分文件选择步骤并压缩等待时间，不代表实际延迟或通用识别准确率。

## 开发软件能力

**开发者提供数据处理逻辑，AutOS 负责授权、渲染和交付。** 在「能力中心」安装[检索质量示例](agentic-os/public/quality.autos.json)，授权 `实验室/回归测试.csv`，然后按 `Ctrl+K` 选择这项能力。也可以在全局面板输入 `运行能力：检查检索质量`。结果列出低于 75% 的记录及行号。确认固定到画布后重启，引用仍在；撤权后旧结果不再展示。

![AutOS 原生桌面实录：安装、单文件授权、全局调用、重启与卸载](docs/demos/21-22-native.gif)

API 2 增加显式权限（仅允许 `["snapshot.read"]`）、显式无副作用边界（`sideEffect: "none"`）、分组摘要与数值排序，并在安装和授权前展示提供者元数据。导入[分组摘要示例](sdk/examples/quality-groups.autos.json)，授权一份 CSV，运行 `汇总低命中率项目`，将核对后的结果固定到画布，再撤销授权即可看到旧卡片变为不可用。

![API 2 分组摘要能力声明显式边界，按项目生成两组结果与证据行，固定到画布后在撤权时失效](docs/demos/25-capabilities.gif)

无需安装到桌面，就能用命令行检查外部能力包：

```sh
node agentic-os/scripts/sdk.mjs validate sdk/examples/follow-up.autos.json
node agentic-os/scripts/sdk.mjs run sdk/examples/follow-up.autos.json sdk/examples/review.md
```

示例返回第 3、5 行的两条待办。API 1 支持 CSV/TSV 数值比较、逐行文本提取和带时间戳的本地转写。API 2 增加显式只读边界、分组摘要和排序；两个版本都**不执行第三方脚本**，不联网、不写入。[SDK 契约](sdk/README.md) · [分组摘要示例](sdk/examples/quality-groups.autos.json) · [语音示例](sdk/examples/interview.autos.json) · [原生桌面录制脚本](scripts/demos/21-22-native.py) · [能力 API 2 录制脚本](scripts/demos/25-capabilities.py)

## 系统架构

**四个运行时协作完成同一项工作。** Intent 识别范围和修正，Content 准备获准使用的证据，Agent 调度受限操作并在需要时等待审批，Surface 把结果组织为可以继续操作的界面。用户改变指令后，迟到的旧结果不能覆盖当前视图。共享的**意图进程台账**（`agentic-os/server/closed-loop.js`）跨运行时关联目标、证据版本、输出与失效原因；它只负责记录与重新校验，不执行写入，也不重放审批。

[![意图、内容、智能体、界面四个运行时及反馈路径](docs/assets/runtime.zh-CN.svg)](docs/assets/runtime.zh-CN.svg)

### 复用计算，不固定答案

- **内容**：[五份资料离线实验](scripts/measure-cache.mjs)中，改动一份 CSV 后只重新解析一份，复用其余四份，图表显示新值。
- **界面**：缓存兼容的组件顺序，数据与布局分别校验。复用汇报版式，不意味着沿用旧数据。
- **推理**：[本地 CPU 写作实验](docs/writer-cache.md)中，只改提示词末尾，复用 187 个前缀 token，新增计算 7 个输入 token。模型仍会生成新回答。设置 `AUTOS_KV_CACHE=1` 按需启用。

[![内容索引、检索、证据核验与缓存生命周期](docs/assets/content.zh-CN.svg)](docs/assets/content.zh-CN.svg)

[内容层设计](docs/autos-content-design.md) · [多模态处理](docs/autos-media-design.md) · [交互工程对照](docs/skydive-engineering.md) · [图稿源码](scripts/readme-art.py)

## 本地运行边界

- **数据**：本地服务只监听回环地址。SQLite 以明文存储索引、笔记、目标和修订，适合可信的单用户环境，不是加密保险箱。
- **授权**：临时选区不自动加入索引。删除或撤销来源会清除依赖它的检查点，包括附带的画布快照。独立笔记和已导出的副本仍保留。[批量导出](docs/export-control.md) · [网页快照](docs/web-sources.md)
- **算力**：前台请求可延后或打断后台媒体处理。内存紧张时可回收工作进程，从文件开头重试。已验证 CPU 路径，尚未验证 GPU/NPU 性能、连续视频理解或通用自主执行。
- **持续性**：服务运行时才能观察变化，关机期间不计算。暂停中的 Java 任务要跨 Node 服务重启恢复，原执行进程必须仍然存活。

## 产品演进

下一轮聚焦同一件事：**切换工具时，用户不必重新交代目标、寻找证据、重做修改或重复授权。** 优先统一桌面操作语言和视觉层级，减少语音、选区与媒体之间的重复输入，并在权限边界清晰的前提下扩展 SDK。首批增量已在上方实现：统一命令目录、共享视觉层级、已核对文字交接、双工只读语音核查、常驻 SenseVoice 流式 worker、可选本地 TTS 与一次性局部画面 OCR、带显式边界的 SDK 2 声明式能力总线，以及支持撤权与版本失效级联的跨运行时闭环意图进程台账。下一步候选已在发展大纲中与 MiniSkydive、open-skydive、OpenSky 对标：只读 MCP/Skill 连接器与可替换提供者总线、统一事件源主动发现、更完整的延迟基准/OCR 版面，以及只读无障碍/算力深化；第三方运行时代码隔离、包签名和生产级账户体系仍不在已验证边界内。

[发展大纲](docs/roadmap.md) · [对标与下一步增量](docs/roadmap.md#comparison-and-next-increments) · [工作画布复验](scripts/demos/15-board.py) · [样例媒体说明](docs/media-fixtures.md)

[发展大纲](docs/roadmap.md) · [工作画布复验](scripts/demos/15-board.py) · [样例媒体说明](docs/media-fixtures.md)

## Linux

[Linux 实验镜像](docs/linux-image.md) 在 x86-64 QEMU 虚拟机中运行来宾自己的 Node 与 SQLite 服务。验收覆盖空白虚拟盘安装、查询与固定、重启恢复、升级，以及故障版本试启动失败后回到原版本。不会直接写入物理磁盘或改动宿主引导项。

[X11 桌面会话](docs/linux-session.md) 已接入统一系统服务。[A21 虚拟盘试验](docs/native-desktop.md#linux-x11) 在同一套 X11 构建中验证安装、原生应用切换、扩展恢复、升级及故障回退。此次使用 Xvfb 与轻量 xterm 客户端；早期 [Chromium 来宾试验](docs/linux-graphics.md)和串口版仍为独立验证，不代表裸机图形安装器。镜像不随 Apache 源码包分发。[跨系统契约](docs/linux-contracts.md) · [A01–A10 验收记录](docs/acceptance.zh-CN.md)

## 参与贡献

如果你发现某个结果与来源不一致，欢迎提供最小化的**合成样例**、操作步骤、预期结果和系统版本。请勿上传私密资料或凭据。在仓库根目录执行：

```powershell
python -m pip install pytest
python -m pytest
npm.cmd --prefix agentic-os test
npm.cmd --prefix agentic-os run check
```

[完整指南](GUIDE.zh-CN.md) 包含各模块的依赖、命令和测试方式，[录制脚本](scripts/demos/) 可复现实录。如果 AutOS 帮你完成了一件具体的工作，欢迎给本仓库点一颗 Star，或贡献一个别人也能复现的场景。

## 致谢与许可

我们借鉴了 [Opensky](https://saadkamal.github.io/opensky/) 的可中断交互思路，并把它扩展到系统状态管理：新指令可以取代未完成查询，来源变化会使旧审批失效，后台任务不依赖窗口存活。详见[工程对照](docs/skydive-engineering.md)与 [AutOS 内核契约](src/autos)。

采用 **[Apache License 2.0](LICENSE)**，允许按许可条件商用、修改和再分发。请保留适用的声明，并在修改过的文件中注明变更。署名见 [NOTICE](NOTICE)。另行获取的后端、模型权重和第三方材料遵循各自许可。
