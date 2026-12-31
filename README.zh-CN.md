<p align="center"><a href="docs/film/mindloom.zh-CN.mp4"><img src="docs/film/mindloom.zh-CN.webp" width="100%" alt="灵犀 OS 完整讲解：一句话做成三页汇报，整体架构逐层展开，意图、内容、执行、界面四个运行时各配真实操作"></a></p>
<p align="center"><strong><a href="docs/film/mindloom.zh-CN.mp4">▶ 观看完整讲解（3 分 34 秒，只有配乐，没有人声）</a></strong><br><sub>0:18 完整体验 · 0:49 整体架构 · 1:14 意图 · 1:38 内容 · 2:03 执行 · 2:25 界面 · 2:40 更多能力 · 2:52 一句话走完系统 · 3:08 端侧性能<br>产品画面为真实运行录制，等待有剪辑。资料为示例，演示输入为合成语音。</sub></p>
<p align="center">
  <a href="README.md">English</a> · <strong>简体中文</strong> ·
  <a href="#它的价值">价值</a> · <a href="#完整体验">完整体验</a> · <a href="#系统架构">系统架构</a> · <a href="#技术创新">技术创新</a> · <a href="#快速开始">快速开始</a> ·
  <a href="#开发能力包">开发者 SDK</a> · <a href="#现状与边界">现状与边界</a> · <a href="#参与贡献">参与贡献</a>
</p>
<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-Apache--2.0-1d1d1f" alt="Apache 2.0"></a>
  <img src="https://img.shields.io/badge/Node.js-22.13%2B-1d1d1f" alt="Node.js 22.13+">
  <img src="https://img.shields.io/badge/Windows-native_desktop-0066d6" alt="Windows 原生桌面">
  <img src="https://img.shields.io/badge/Linux-experimental-86868b" alt="Linux 实验构建">
</p>

# 灵犀 OS · MindLoom OS

**AI 原生智能体操作系统，为需要对结论负责的工作而做。** 你开口，界面围绕这句话成形；里面的每条事实，都能点回你自己文件里的那一行。以后那一行变了，灵犀 OS 会告诉你，当初哪个决定是靠它做的。

![一句话变成三页汇报：趋势图、里程碑和一段视频；第二页换成表格，一句话改短，最后在 PowerPoint 里打开](docs/demos/32-report.zh-CN.gif)

**[观看有声版](docs/demos/32-report.zh-CN.mp4)。**「把星舟半年进展做成三页汇报，加上树林那段视频。」话还没说完，页面已经成形；之后每次修改，只动你说的那一页。每句话都由本机的模型理解。全程不碰鼠标、不打字：按 `F9` 开始，最后按一下回车放行文件。

| 现在的电脑 | 灵犀 OS |
| --- | --- |
| 找齐资料，再自己做 PPT | 说一句，汇报就成形，每个数字都能点回原来那一行 |
| 自己读完一堆资料，再动手写 | 交给它读和写，中途随时改方向，每句都有出处 |
| 先学会它的口令 | 照你平时的说法说，有歧义它会反问 |
| 助手给出答案，对不对全凭信任 | 念到哪句事实，就亮起它的文件和行号 |
| 第二天，先花时间找回进度 | 「昨天做到一半的那个接着弄」 |
| 得等它把话说完 | 随时插话。它停下来回答，还能接着刚才那句讲 |
| 下周数字变了，没人发现 | 依赖它的那个决定，会回到你面前等待复核 |
| 想改点什么，先得找到那个按钮 | 它把改动念给你听，说「确认」才生效，说「撤销」就退回 |
| 「允许访问」点了就收不回 | 说一声，就关上一份文件，依赖它的结果一并收回 |

## 它的价值

做一次项目汇报，真正需要你判断的只是一小部分，其余时间花在找报告、抄数字、翻纪要和反复排版上。灵犀 OS 把这些搬运交给系统。

| 对谁 | 价值 |
| --- | --- |
| **需要对结论负责的人** | 少搬运，少重复核对。资料、进度和依据留在同一处，数字变了会有人提醒 |
| **开发者** | 一项能力可以服务多个界面。专注计算与编辑，权限、交互和核对由系统提供 |
| **终端与系统厂商** | 意图、内容和界面留在系统层。数据在本机处理，模型可以随时更换 |

## 完整体验

下面几段全程用语音操作，原速录制。

### 一、交给它办，你接着说

![交代一件事，中途改方向，边等边问别的；写好后主动告诉你，每句都能点回原文，再改短、存进画布](docs/demos/36-work.zh-CN.gif)

**[观看有声版](docs/demos/36-work.zh-CN.mp4)**

「把评审纪要和测试数据整理一下，看看哪里有风险，写成一页给老板。」它在后台读资料，你可以继续说话。「先别管云帆，重点说延期」会立刻改变方向；中间问一句「云帆怎么样了」，它照常回答。写好以后，它等你说完才开口。

每句话都标着是**事实**还是**推断**，并列出依据的文件和行号。数字、日期或升降方向对不上原文的句子，不会出现在你面前。资料里没有的事，它直接说没有，不会硬写。

### 二、早上好

![第二天说早上好，它逐行说出昨晚改了什么、哪份结果受影响；说重做就更新，再记住一个习惯](docs/demos/37-morning.zh-CN.gif)

**[观看有声版](docs/demos/37-morning.zh-CN.mp4)**

说「早上好」，它告诉你哪份资料改了哪一行、新来了什么，以及昨天哪份结果因此过时。说「重做」就用新内容更新。说「以后写东西都先说结论」，它念一遍，等你「确认」才记住；在控制中心可以逐条停用或忘掉。

### 三、照你平时的说法说

![不用口令的日常说法：问回落、问差距，只说「比一下」时它会反问，还有设提醒和凭印象找一句台词](docs/demos/33-own-words.zh-CN.gif)

**[观看有声版](docs/demos/33-own-words.zh-CN.mp4)**

「九月怎么掉下去了」「要是掉到九十以下就跟我说」，没有一句是口令。本机模型把每句话翻译成一个操作，理解成了什么，用蓝字写给你看。只说「比一下」，它会问你想比哪两个。

模型只决定做什么。数字不由它提供，「确认」也不能由它替你说。

### 四、接着昨天的做

![第二天恢复同一份汇报，数字已更新，未确认的笔记还在；再把昨天和今天两版并排，标出两处更正](docs/demos/34-next-day.zh-CN.gif)

**[观看有声版](docs/demos/34-next-day.zh-CN.mp4)**

说「昨天做到一半的那个接着弄」，还是那几页、那个顺序，连没确认的那条笔记也在等你。夜里有两行数据被更正，页面已经用上新数字。再说「和昨天那版比一下」，新旧两版并排，变化处标亮。

### 五、在任何软件里都能开口

![在别的软件里选中一句话，屏幕边上出现小胶囊，查出 92% 应为 86.4%，随后打开计算器](docs/demos/35-anywhere.zh-CN.gif)

**[观看有声版](docs/demos/35-anywhere.zh-CN.mp4)**

在任何软件里按 `Ctrl+Alt+J`，屏幕边上出现一个小胶囊，你的窗口仍在最前。说「帮我核对一下选中的这句」，它发现周报写着 92%，而文件第 8 行是 86.4%。只有你问到时，它才读取选中的文字。说「打开计算器」，就直接打开。

### 六、它说着，你就能插话

![附和不会打断朗读，追问会；说继续就回到没讲完的那句；笔记先念一遍，确认后写入，再撤销](docs/demos/28-talk.zh-CN.gif)

**[观看有声版](docs/demos/28-talk.zh-CN.mp4)**

你说「对，好的」，它接着讲；你追问，它停下来回答；你说「继续」，它回到刚才被打断的那句。要写入什么，它先念给你听：说「确认」才生效，说「撤销」就退回。它自己念到「确认」两个字，不算数。

### 七、记得什么，就问什么

![描述画面找到树林片段并由原声回答；接着看下一段、按台词找、用照片找，最后留下一个片段](docs/demos/29-media.zh-CN.gif)

**[观看有声版](docs/demos/29-media.zh-CN.mp4)。** 文件名分别是 `C001.mp4`、`C002.mp4` 和 `P001.jpg`，全程没有人说出或输入文件名。

问「树林里的视频说了什么」，影片直接停在 0:07，然后**播放那段原声**，不由 AI 转述。你也可以按某人说过的话去找，或者用一张照片，找和它相似的影片。

### 近看细节：动手操作

所有功能也都能用鼠标和键盘完成。下面这些实录展示对话背后的细节。

<table>
<tr>
<td width="50%"><img src="docs/demos/15-board.gif" alt="项目复盘变成汇报画布；重启后，核对并更新一行更正的数据"><br><strong>画布上是活的引用。</strong>数字更正后，旧值先隐藏，等你核对新的那一行。</td>
<td width="50%"><img src="docs/demos/16-17-goals.gif" alt="浏览器关闭期间指标越过阈值，重启后有一份草稿等待复核"><br><strong>窗口关了，目标还在。</strong>数字变化时 Chrome 已经退出，再打开时恰好有一份草稿。</td>
</tr>
<tr>
<td><img src="docs/demos/12-13-history.gif" alt="新旧依据并排对照，再从指标反查到两次决定"><br><strong>决定留着当时的依据。</strong>你当时看到的，和文件现在写的，放在一起对照。</td>
<td><img src="docs/demos/27-closed-loop.gif" alt="查询、能力、目标、检查点和订阅相互关联，撤销一个来源后全部失效"><br><strong>撤销一次，全部停下。</strong>依赖它的进程逐一写明原因，并且无法继续。</td>
</tr>
</table>

### 桌面上的更多能力

<table>
<tr>
<td width="50%"><img src="docs/demos/18-20-activity.gif" alt="新视频进入目录，系统找到匹配镜头，用户批准两份引用"><br><strong>新素材自己找上门。</strong>订阅一幅画面，有新视频匹配时由你核对。</td>
<td width="50%"><img src="docs/demos/06-writing.gif" alt="改写其中一段，其余正文不变"><br><strong>只改这一段。</strong>本地模型提出改写，其他正文一个字不动。</td>
</tr>
<tr>
<td><img src="docs/demos/04-brief.gif" alt="固定的查询导出为可编辑的 PowerPoint"><br><strong>带走真正的文件。</strong>可编辑的 PowerPoint、Word 和 Markdown，附带来源。</td>
<td><img src="docs/demos/06-clip.gif" alt="视频片段和转写写入 Word 文档"><br><strong>引用视频里的一刻。</strong>关键帧、转写和时间码一起进入 Word。</td>
</tr>
<tr>
<td><img src="docs/demos/23-unified.gif" alt="选中的原文先交给画布，再交给主动发现"><br><strong>选一次，到处能用。</strong>同一段文字可以检索、记录或订阅。</td>
<td><img src="docs/demos/21-22-native.gif" alt="安装能力，授权单个文件，使用后卸载"><br><strong>安装一种能力。</strong>它只拿到某个文件的某个版本，仅此而已。</td>
</tr>
</table>

<details>
<summary><strong>全部实录与复现脚本</strong></summary>

| 演示 | 观看 | 脚本 | 需要 |
| --- | --- | --- | --- |
| **纯语音：**交给它办，边办边聊 | [GIF](docs/demos/36-work.zh-CN.gif) · [MP4](docs/demos/36-work.zh-CN.mp4) | [36](scripts/demos/36-work.py) | 语音、理解模型、阅读模型 |
| **纯语音：**第二天的变化与习惯 | [GIF](docs/demos/37-morning.zh-CN.gif) · [MP4](docs/demos/37-morning.zh-CN.mp4) | [37](scripts/demos/37-morning.py) | 语音、理解模型、阅读模型 |
| **纯语音：**一句话做成汇报 | [GIF](docs/demos/32-report.zh-CN.gif) · [MP4](docs/demos/32-report.zh-CN.mp4) | [32](scripts/demos/32-report.py) | 语音、视觉、理解模型 |
| **纯语音：**照平时的说法说 | [GIF](docs/demos/33-own-words.zh-CN.gif) · [MP4](docs/demos/33-own-words.zh-CN.mp4) | [33](scripts/demos/33-own-words.py) | 语音、视觉、理解模型 |
| **纯语音：**第二天接着做 | [GIF](docs/demos/34-next-day.zh-CN.gif) · [MP4](docs/demos/34-next-day.zh-CN.mp4) | [34](scripts/demos/34-next-day.py) | 语音、视觉、理解模型 |
| **纯语音：**在任何软件里 | [GIF](docs/demos/35-anywhere.zh-CN.gif) · [MP4](docs/demos/35-anywhere.zh-CN.mp4) | [35](scripts/demos/35-anywhere.py) | 语音、理解模型、Electron |
| **纯语音：**一镜到底 | [GIF](docs/demos/30-voice.zh-CN.gif) · [MP4](docs/demos/30-voice.zh-CN.mp4) | [30](scripts/demos/30-voice.py) | 语音、视觉、理解模型 |
| **纯语音：**轮流说话、确认与撤销 | [GIF](docs/demos/28-talk.zh-CN.gif) · [MP4](docs/demos/28-talk.zh-CN.mp4) | [28](scripts/demos/28-talk.py) | 语音、理解模型 |
| **纯语音：**视频、照片与台词 | [GIF](docs/demos/29-media.zh-CN.gif) · [MP4](docs/demos/29-media.zh-CN.mp4) | [29](scripts/demos/29-media.py) | 语音、视觉、理解模型 |
| **纯语音：**回来接着做 | [GIF](docs/demos/31-return.zh-CN.gif) · [MP4](docs/demos/31-return.zh-CN.mp4) | [31](scripts/demos/31-return.py) | 语音、理解模型 |
| 工作画布 | [GIF](docs/demos/15-board.gif) | [15](scripts/demos/15-board.py) | |
| 持续意图 | [GIF](docs/demos/16-17-goals.gif) | [16–17](scripts/demos/16-17-goals.py) | |
| 证据与时间 | [GIF](docs/demos/12-13-history.gif) | [12–13](scripts/demos/12-13-history.py) | |
| 闭环进程 | [GIF](docs/demos/27-closed-loop.gif) | [27](scripts/demos/27-closed-loop.py) | |
| 主动发现 | [GIF](docs/demos/18-20-activity.gif) | [18–20](scripts/demos/18-20-activity.py) | 语音、视觉 |
| 能力 SDK 2 | [GIF](docs/demos/25-capabilities.gif) | [25](scripts/demos/25-capabilities.py) | |
| 原生桌面 | [GIF](docs/demos/21-22-native.gif) | [21–22](scripts/demos/21-22-native.py) | Electron |
| 统一操作语言 | [GIF](docs/demos/23-unified.gif) | [23](scripts/demos/23-unified.py) | |
| 多源资料 · 生成汇报 | [GIF](docs/demos/04-sources.gif) · [GIF](docs/demos/04-brief.gif) | [04](scripts/demos/04-sources.py) | |
| 媒体画布 · 含媒体的汇报 | [GIF](docs/demos/05-media.gif) · [GIF](docs/demos/05-evidence.gif) | [05](scripts/demos/05-media.py) | 语音、视觉 |
| 视频到 Word | [GIF](docs/demos/06-clip.gif) | [06](scripts/demos/06-clip.py) | 语音、视觉 |
| 创作室写作 · 素材 | [GIF](docs/demos/06-writing.gif) · [GIF](docs/demos/06-sources.gif) | [06](scripts/demos/06-studio.py) | 写作模型 |
| 修改预算 | [GIF](docs/demos/01-workspace.gif) | [01](scripts/demos/01-workspace.py) | |
| 面板：边说边核查 · 图文核对 | [GIF](docs/demos/24-duplex.gif) · [GIF](docs/demos/21-visual.gif) | [24](scripts/demos/24-duplex.py) · [21](scripts/demos/21-visual.py) | Electron、语音 |
| 旧名称与旧界面：面板 · 后台任务 · 局部画面 | [GIF](docs/demos/02-intent.gif) · [GIF](docs/demos/03-tasks.gif) · [GIF](docs/demos/26-perception.gif) | [02](scripts/demos/02-intent.py) · [03](scripts/demos/03-tasks.py) · [26](scripts/demos/26-perception.py) | Electron、Java、语音 |

所有实录都使用隔离的示例资料。八段纯语音实录为原速录制，人声为合成语音。其中七段在浏览器里运行，只要出现一次鼠标事件，脚本就会报错。34 的「昨天」来自一个时钟调慢 24 小时的服务；35 里的计算器窗口由脚本移到画面内。其余演示加了字幕、压缩了等待时间，部分省略了选择文件的步骤，不反映实际速度。

</details>

## 系统架构

操作系统过去管理应用、文件和窗口。灵犀 OS 在它们之上，再管理三样东西：**你的意图、你的内容，以及为这件事组织起来的界面。**

<p align="center"><a href="docs/assets/paradigm.zh-CN.png"><img src="docs/assets/paradigm.zh-CN.png" width="100%" alt="从应用中心到意图中心：左侧是多个独立软件窗口，右侧是灵犀 OS 的真实汇报界面"></a></p>

| 抽象 | 传统系统 | 灵犀 OS |
| --- | --- | --- |
| 交互入口 | 应用、菜单、桌面图标 | 意图栏、语音、选中的文字 |
| 任务组织 | 人挑选软件，安排步骤 | 系统理解意图，组织能力 |
| 数据组织 | 文件和目录 | 原文、索引、结构化事实 |
| 软件能力 | 绑在各自的界面里 | 可发现、可调用、可组合 |
| 内容呈现 | 预先做好的界面 | 按任务装配的界面 |
| 系统状态 | 进程、窗口、文件 | 目标、依据、决定和进度 |

<p align="center"><a href="docs/assets/runtime.zh-CN.png"><img src="docs/assets/runtime.zh-CN.png" width="100%" alt="整体架构：意图、执行、界面三个运行时在上，内容运行时、推理缓存和界面状态在下，底部是可信治理"></a></p>

模型和智能体可以更换，资料、权限和进度留在系统里。每个运行时各管一件事：

<table>
<tr>
<td width="50%"><img src="docs/demos/runtime-intent.zh-CN.gif" alt="只说比一下，系统反问想比哪两个"><br><strong>意图运行时：弄清你要什么。</strong>模型把一句话翻译成一项操作，系统检查它是否合法；有歧义就反问，新要求取代旧要求。</td>
<td width="50%"><img src="docs/demos/runtime-content.zh-CN.gif" alt="描述画面找到影片片段，由原声回答"><br><strong>内容运行时：提前理解资料。</strong>文档、表格、照片和影片在空闲时建好索引。提问时先召回，再回到原文核对。</td>
</tr>
<tr>
<td><img src="docs/demos/runtime-agent.zh-CN.gif" alt="复核先念出来，说确认后才写入画布"><br><strong>智能体运行时：执行，但有边界。</strong>要写入的内容先完整念出，等你确认。旧结果不能覆盖新要求，过期的批准不再有效。</td>
<td><img src="docs/demos/runtime-surface.zh-CN.gif" alt="第二页换成表格，另外两页不动"><br><strong>界面运行时：让任务决定界面。</strong>系统用一组可信组件装配图表、表格和影片。改一处，其他部分不动。</td>
</tr>
</table>

**没有模型在现写界面代码**，对话里念出来的事实由你的数据行拼成，而不是生成出来的。只有你要求改写某句话时，模型才会动文字，并受下文的限制。

### 一句话，走完整个系统

同一句话依次经过五步，每一步产生的内容都能查看和核对。先算好的理解和界面留在两个缓存里，下次直接复用。

<p align="center"><a href="docs/assets/journey.zh-CN.png"><img src="docs/assets/journey.zh-CN.png" width="100%" alt="一句话依次经过意图入口、语义理解、内容融合、界面装配、动态成果，下方是双缓存引擎，右侧是可信治理"></a></p>

### 把理解提前到空闲时

<p align="center"><a href="docs/assets/content.zh-CN.png"><img src="docs/assets/content.zh-CN.png" width="100%" alt="内容层：前台召回并核验原文，中间是认知存储与推理缓存，后台做变化检测和增量理解"></a></p>

等你提问才第一次打开文件，就已经晚了。灵犀 OS 在空闲时处理变化的内容，提问时只做召回和核对。[五份资料的实验](scripts/measure-cache.mjs)里，改动一份 CSV 只重新解析这一份，图表显示新值。[本地写作实验](docs/writer-cache.md)里，只改提示词末尾，复用 187 个 token，新算 7 个。

派生出来的索引、摘要和界面都继承原文件的权限。文件变化或撤权，它们一起失效。

### 可核对，可撤销的执行

写入前先完整复述，由你确认。来源更新、删除或收回授权时，依赖它的对话、汇报、画布、关注和决定会一起得到处理。

<p align="center"><a href="docs/assets/execution.zh-CN.png"><img src="docs/assets/execution.zh-CN.png" width="100%" alt="一次写入的六个步骤，以及一份来源更新后五类结果各自如何处理"></a></p>

[对话设计](docs/roadmap.md#full-duplex-conversation) · [模型与系统的分工](docs/roadmap.md#model-led-conversation) · [内容层设计](docs/autos-content-design.md) · [多模态处理](docs/autos-media-design.md)

## 技术创新

Skydive 让人看到，电脑在你说话时就开始行动有多自然。接下来的问题是：机器既然听懂了，为什么还要把结果塞回别人预先设计好的软件界面？灵犀 OS 用开源的方式，把「听懂」和「成形」一起做出来。

| 机制 | 怎么做到 | 实录中的表现 |
| --- | --- | --- |
| **模型做判断，系统来把关** | 一句话变成一行短指令，例如 `page 2 table`。同一张操作表，既是本机模型的语法，也是外部模型的关卡。[代码](agentic-os/server/intent-ops.js) | 蓝字写出它的理解 |
| **你边说，它边读** | 你说话时，模型就读进已经听到的部分，自己的指令也一直保持就绪。说完时，只剩结尾要读。[代码](agentic-os/server/mind-worker.js) | 话没说完，汇报已成形 |
| **一快一慢两个模型** | 4B 模型负责听懂，一两秒内回应；15B 模型在后台读资料，每次只激活 2.5B 参数，普通 CPU 也跑得动。你一开口，后台就让路。[代码](agentic-os/server/works.js) | 边写边回答别的问题 |
| **先核对，再给你看** | 模型写的每句话必须注明行号，系统逐句核对数字、日期和升降方向，对不上就丢弃；不是原文直接写明的，标为推断。[代码](agentic-os/server/reader.js) | 每句右侧的文件和行号 |
| **改写动不了事实** | 改短的句子如果多出数字、把升说成降、把数字挪到别的月份或编出原因，一律不采用。[代码](agentic-os/server/mind.js) | 「第一页这句短一点」 |
| **界面是一句话的函数** | 每句话都是对当前场景的一次纯计算变换。半句话也能先画成草稿，说法变了就收回，因为画出来并不保存任何东西。[代码](agentic-os/server/talk-answer.js) | 2.1 秒的问题，1.0 秒出图；2.6 秒的问题，1.2 秒出影片 |
| **先压低音量，再作判断** | 一有声音就压低朗读，等听出文字再决定：是附和、它自己的回声、「停」，还是新要求。咳嗽一声不会让它停下。[代码](agentic-os/public/duplex.js) | 0.2 秒变轻，0.5 秒停下；影片 0.9 秒停下 |
| **「这个」指的是数据** | 「这段」就是正在显示的镜头。也可以用手指，指向会落到界面上的某一行或某个镜头，其他内容服务端一律不认。[代码](agentic-os/public/surface.js) | 「把这段放进画布」「这张出现在哪段视频里」 |
| **原件自己作答** | 影片原声和合成朗读共用一个音量控制，所以录音也能像说话一样被引用、压低和打断。[代码](agentic-os/server/talk-media.js) | 树林片段的原声 |
| **事实有身份** | 每条事实都带着文件、行号和内容哈希。来源一旦变化或撤权，用过它的回答、卡片、目标和决定随之失效。[代码](agentic-os/server/closed-loop.js) | 指标更正、来源撤销 |
| **理解发生在提问之前** | 文字、画面和语音在后台建立索引，并随时为你让路。模型就绪、五份媒体文件时，一次画面检索用了 10–15 毫秒。[代码](agentic-os/server/compute.js) | 话没说完，结果已到 |
| **一次改动，两句话** | 一句提出，完整念给你听之后，再用一句确认。半句话、回声、超过 60 秒的旧请求都不能确认。放开授权和导出文件仍要你动手。[代码](agentic-os/server/talk-answer.js) | 「确认」，然后「撤销」 |

**它到底听得懂多少？** 指令定稿之后，我们另写了 30 句日常说法，本机的 Qwen3 4B 选对了 28 句；编写指令时用过的 53 句，对了 52 句。每句中位耗时约 2 秒。「帮我读、帮我写、换个方向」这类开放说法，最后一组 20 句全新的话选对了 20 句。这是一个小规模的中文测试集，欢迎[查看](agentic-os/eval/intent-cases.js)和[重跑](agentic-os/eval/intent.mjs)。

以上时间来自同一台 Windows 电脑的单次运行，只用 CPU，麦克风输入为合成语音。

### 与其他开源项目的关系

[MiniSkydive](https://github.com/MiG-NJU/MiniSkydive)、[Open Skydive](https://github.com/Valen-Team/open-skydive) 和 [Opensky](https://saadkamal.github.io/opensky/) 让智能体操作你已有的软件，我们从中学习了流式语音、随时打断和关键步骤审批。灵犀 OS 处理的是这些软件之间散落的东西：意图、依据、权限和没做完的工作。如果你需要有人替你在别的软件里点来点去，请选用它们，灵犀 OS 不做这件事。[工程对照](docs/skydive-engineering.md)

## 快速开始

在 Windows 上准备 Node.js 22.13+ 和 npm，进入仓库根目录：

```powershell
npm.cmd --prefix agentic-os ci
npm.cmd --prefix agentic-os run native
```

这一步不需要 API 密钥、模型或 Java。之后双击 [Start-MindLoom.cmd](Start-MindLoom.cmd) 即可打开同一个桌面。想用浏览器，就把 `native` 换成 `system`，再打开 [localhost:7667](http://127.0.0.1:7667/)。

**先试这个。** 按下面两节准备好模型，按 `F9`，说「把星舟半年进展做成三页汇报」，再说「第二页换成表格」。也可以在「对话」里打字。

### 语音

准备一次语音模型（约 240 MB），然后重启灵犀 OS：

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r agentic-os\media\requirements.txt
.\.venv\Scripts\python.exe scripts\prepare-media.py --voice
```

回答用 Windows 里安装的中文语音朗读，没有安装时只显示文字。再按一次 `F9`、离开页面或隐藏窗口，麦克风就会关闭。

| 你说 | 它做 |
| --- | --- |
| 「把星舟做成三页汇报」·「第二页换成表格」·「这句短一点」 | 做汇报 · 只改一页 · 只改一句 |
| 「接着昨天的」·「和昨天那版比一下」 | 回到停下的地方 · 对比两个版本 |
| 「停」·「继续」 | 停下 · 回到没讲完的那句 |
| 「记到画布，……」·「把这段放进画布」 | 起草笔记 · 起草片段引用 |
| 「低于百分之九十就提醒我」 | 为屏幕上的指标起草持续关注 |
| 「确认」·「取消」·「撤销」 | 生效 · 放弃 · 退回上一次改动 |
| 「看看画布」·「有什么要我看的」 | 显示画布 · 显示等你复核的内容 |
| 「收回回归测试的授权」 | 关上那份文件，重新打开要动手 |

### 理解模型

```powershell
.\.venv\Scripts\python.exe scripts\prepare-planner.py
```

这一步下载 Qwen3 4B（2.9 GB，Apache-2.0）。它在 CPU 上运行，约占 0.6 GB 私有内存，另加映射的模型文件。首次启动要预读指令，可能需要约 40 秒。没有模型时，「对话」仍能听懂一组固定说法。

### 阅读模型

```powershell
.\.venv\Scripts\python.exe scripts\prepare-reader.py --eyes
```

这一步下载 MiniCPM5 15B（9.1 GB）和推理引擎，用来读资料、做判断和写东西。加上 `--eyes` 还会下载 MiniCPM-V 4.7（1.7 GB），在空闲时描述照片和视频画面。两个模型都只在本机运行。建议 32 GB 内存；内存不够时不会载入，其他功能不受影响。没有它时，开放式的要求会转为检索。

**想用外部模型？** 打开「控制中心 → 理解模型」，填入任何兼容 Chat Completions 格式的 HTTPS 服务，本机服务可以用 HTTP。密钥用你的 Windows 账户加密保存，不会再传回页面。会发给外部服务的有：你说的话、项目名、指标名、月份、影片文件名、汇报的页面类型，以及你要求改写的那句话。文件内容、录音和画面都不会发送。

**MiniCPM-o 5.5（全双工）**：如果你有一台能跑 `llama-omni-server` 的电脑，可以在同一处选择 MiniCPM-o 5.5。它直接听声音，自己判断你有没有说完，再通过同一道关卡给出操作。开麦期间录音会发到你填写的地址，所以请用自己的电脑或内网。这个适配器按公开协议实现，目前只用模拟服务测试过。

**MiniCPM-o 4.5**：也可以接入你自己部署的 [MiniCPM-o 4.5](https://github.com/OpenBMB/MiniCPM-o)，灵犀 OS 使用它的轮次对话模式。它的全双工模式只返回语音，不提供转写和工具调用，回答无法对应到你的文件，所以没有采用。这个适配器按公开协议实现，目前只用模拟服务测试过。

### 照片与视频

```powershell
.\.venv\Scripts\python.exe scripts\prepare-media.py
```

这一步会补上 Chinese-CLIP 和 Whisper。把自己的照片和视频放进工作区目录，然后问里面有什么。

<details>
<summary><strong>自己的资料、写作模型、Windows 面板与 Java</strong></summary>

- **自己的资料**：在托盘菜单里点「选择资料文件夹…」，只授权那一个文件夹。也可以在启动前把 `AGENTICOS_WORKSPACE` 和 `AGENTICOS_DATA` 设为两个互不嵌套的绝对路径。网页版运行 `node agentic-os/server/index.js --system`。选定目录即授权索引，建议先用小目录。
- **写作模型**：运行 `.\.venv\Scripts\python.exe scripts\prepare-writer.py`，再看[写作指南](docs/studio.md)。
- **在其他软件里**：`Ctrl+Alt+J` 唤起语音胶囊；文件与图片面板从托盘菜单打开，`Ctrl+Shift+O` 对比两份报告，`Ctrl+Shift+V` 带入选中的文字，`Ctrl+I` 核对图片。[面板指南](docs/native-desktop.md)
- **在灵犀 OS 里**：`Ctrl+K` 查找页面、待审事项和能力。
- **Java 引擎（可选）**：后台预算审批和更完整的 Office/PDF 解析，需要另外构建后端。[配置方法](agentic-os/README.md) · [工作区设置](docs/system.md) · [完整指南](GUIDE.zh-CN.md)
- **从 AutOS 升级**：项目原名 AutOS。数据目录、`AUTOS_*` 环境变量和 `.autos.json` 能力包的名称都没有变，原有内容可以照常打开。

</details>

## 开发能力包

一份 JSON 就是一种能力，它描述一次只读的数据变换。权限检查、结果展示和人工核对由灵犀 OS 负责，不运行任何第三方代码。

![分组摘要能力展示自己的边界，返回两组带行号的结果，撤权后不可用](docs/demos/25-capabilities.gif)

```sh
node agentic-os/scripts/sdk.mjs validate sdk/examples/follow-up.autos.json
node agentic-os/scripts/sdk.mjs run sdk/examples/follow-up.autos.json sdk/examples/review.md
```

示例会返回第 3 行和第 5 行两条未完成事项。[SDK 契约](sdk/README.md) · [分组摘要](sdk/examples/quality-groups.autos.json) · [语音片段](sdk/examples/interview.autos.json)

## 现状与边界

灵犀 OS 是一个能运行的原型，构建在 Windows 之上，不是内核。项目独立开发，与 OpenAI 无隶属关系。

**留在你手里的**

- 索引、检索、语音和上面的演示都在本机运行，本地服务只监听回环地址。
- 笔记、目标、索引和最近的对话（包括当时显示的数字）以明文存在 SQLite 里，请在可信的单用户电脑上使用。
- 撤销来源会清除依赖它的内容；你保存的笔记和已导出的文件会保留。[导出规则](docs/export-control.md) · [网页来源](docs/web-sources.md)

**还没有验证的**

- 真实麦克风、房间回声、口音、噪声和多人说话。外放声音较大时建议戴耳机。
- 实拍视频。示例影片是原创插画配合成旁白。[素材说明](docs/media-fixtures.md)
- 纯 CPU 下的速度。画面在你说话时就有反应，短句说完，通常一到两秒后开口回答；长句和改写可能要四到七秒。换成更快的外部模型可以缩短。
- 判断对不对。系统能核对数字、日期、升降方向和行号，核对不了一句推断是否有道理，也可能漏掉重要的一条，所以推断单独标出，请你来定。模型也会听错意思，所以它总会写出自己的理解。
- 阅读的速度。在一台 4 核、32 GB 内存的电脑上，读三四份短资料、写一页，通常要一分钟左右；第一次载入模型更久。只读每份资料里最相关的部分，长文档可能读不全。
- 照片描述由小模型看图得出，可能不准，只用来帮你找到画面。
- 外部服务和 MiniCPM-o。三种接口都只用模拟服务测试过，没有连过真实厂商。
- 所有软件里的选中文字。Windows 文本框可用；不向无障碍接口公开选区的软件读不到。
- GPU、NPU 的性能，以及 Windows 以外的语音朗读。
- 持续意图只在本地服务运行时核对，关机期间不工作。

**Linux** 仍为实验构建：[可启动镜像](docs/linux-image.md)和 [X11 会话](docs/linux-session.md)曾以旧名 AutOS 在 QEMU 中通过安装、升级和回退测试，没有在实体机上测过。[验收记录](docs/acceptance.zh-CN.md)

**接下来**：真人语音试用、只读 MCP 连接器，以及更多可关注的事件来源。[发展大纲](docs/roadmap.md)

## 参与贡献

最有帮助的反馈，是一个结果与来源对不上的最小**合成样例**，附上命令、预期结果和系统版本。请不要包含私密文件或凭据。

```powershell
python -m pip install pytest
python -m pytest
npm.cmd --prefix agentic-os test
npm.cmd --prefix agentic-os run check
```

如果灵犀 OS 让你对「怎么用电脑」有了新的期待，点一颗 Star 能让更多人看到它；贡献一个别人也能复现的场景，帮助更大。[完整指南](GUIDE.zh-CN.md)

## 许可

采用 **[Apache License 2.0](LICENSE)**，允许按许可条件商用、修改和再分发。请保留适用的声明，并在修改过的文件中注明变更。署名见 [NOTICE](NOTICE)。另行获取的后端、模型权重和第三方材料遵循各自许可。
