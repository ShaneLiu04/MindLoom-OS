"""The README's architecture figures, Chinese and English: python docs/assets/figures.py

They share the drawing kit and the palette of the published series in docs/promotion/xiaohongshu-mindloom.
"""
import shutil
import sys
from pathlib import Path

from PIL import Image
from playwright.sync_api import sync_playwright

HERE = Path(__file__).resolve().parent
SERIES = HERE.parent / "promotion/xiaohongshu-mindloom"
sys.path.insert(0, str(SERIES))
from figures import BLUE, GREY, HAIR, NAVY, PALE, SKY, STEEL, Page  # noqa: E402

EN = False
SOFT = "#f7f9fc"


def L(zh, en):
    return en if EN else zh


class Sheet(Page):
    def __init__(self, name, height, title, sub):
        self.name, self.parts, self.h = name, [], height
        self.rect(0, 0, 1600, height, "#ffffff", None, 0)
        self.rect(60, 44, 8, 74, BLUE, None, 4)
        self.text(90, 82, title, 44, NAVY, 700, limit=1180)
        self.text(91, 116, sub, 23, GREY, limit=1180)
        self.logo(1540 - (262 if EN else 172), 50, 50)
        self.text(1540, 88, L("灵犀 OS", "MindLoom OS"), 28, NAVY, 700, "end")

    def rect(self, x, y, w, h, fill="#ffffff", stroke=HAIR, radius=10, width=2, dash=""):
        super().rect(x, y, w, h, fill, stroke, radius, width, dash)

    def card(self, x, y, w, h, title, sub="", hot=False, band=78):
        """A white card with a soft shadow and a tinted head."""
        self.parts.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="14" fill="#fff" filter="url(#lift)"/>')
        ink, tone = ("#ffffff", "#dbe9ff") if hot else (NAVY, STEEL)
        self.parts.append(f'<path d="M{x} {y + 14}a14 14 0 0 1 14-14h{w - 28}a14 14 0 0 1 14 14v{band - 14}h{-w}z" fill="{BLUE if hot else SKY}"/>')
        self.rect(x, y, w, h, "none", BLUE if hot else STEEL, 14, 2.5)
        self.text(x + w / 2, y + (36 if sub else band / 2 + 10), title, 28, ink, 700, "middle", w - 24)
        if sub:
            self.text(x + w / 2, y + 65, sub, 20, tone, 400, "middle", w - 20)

    def pill(self, x, y, w, h, label, fill="#ffffff", stroke=HAIR, ink=NAVY, size=22, weight=400, mono=False):
        self.rect(x, y, w, h, fill, stroke, 9, 1.8)
        self.text(x + w / 2, y + h / 2 + size * .36, label, size, ink, weight, "middle", w - 14, mono)

    def badge(self, x, y, n):
        self.parts.append(f'<circle cx="{x}" cy="{y}" r="22" fill="{BLUE}" stroke="#fff" stroke-width="5"/>')
        self.text(x, y + 9, n, 24, "#ffffff", 700, "middle")

    def tag(self, x, y, label, anchor="middle"):
        w = sum(20 if ord(c) > 0x2e80 else 10.5 for c in label) + 22
        self.rect(x - w / 2 if anchor == "middle" else x, y - 24, w, 34, "#ffffff", None, 6)
        self.text(x if anchor == "middle" else x + 11, y, label, 20, STEEL, 400, anchor)

    def microphone(self, x, y):
        self.parts.append(f'<g fill="none" stroke="{STEEL}" stroke-width="4" stroke-linecap="round"><rect x="{x - 10}" y="{y - 26}" width="20" height="34" rx="10" fill="{SKY}"/><path d="M{x - 20} {y - 4}a20 20 0 0 0 40 0M{x} {y + 16}v10M{x - 12} {y + 26}h24"/></g>')

    def shot(self, x, y, w, h, file, radius=10):
        self.image(x, y, w, h, file, radius=radius)

    def svg(self):
        return (f'<svg class="card" data-name="{self.name}" width="1600" height="{self.h}" viewBox="0 0 1600 {self.h}"><defs><filter id="lift" x="-10%" y="-10%" width="120%" height="130%"><feDropShadow dx="0" dy="6" stdDeviation="9" flood-color="#12294a" flood-opacity=".10"/></filter>'
                f'<marker id="tip" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M1 1 8.500 5 1 9" fill="none" stroke="{STEEL}" stroke-width="1.8"/></marker></defs>{"".join(self.parts)}</svg>')


def paradigm():
    p = Sheet("paradigm", 960, L("从应用中心，到意图中心", "From app-centric to intent-centric"), L("过去由人挑选软件、搬运内容；现在由人表达目标，系统组织内容和界面", "People used to pick the software and carry the content. Now they state the goal and the system arranges both"))
    for x, title, sub, hot in ((60, L("传统操作系统", "Conventional OS"), "App-centric GUI", False), (820, L("灵犀 OS", "MindLoom OS"), "Intent-driven Surface", True)):
        p.text(x + 360, 184, title, 34, BLUE if hot else NAVY, 700, "middle")
        p.text(x + 360, 214, sub, 21, GREY, 400, "middle")
    p.line("M800 160V800", HAIR, 2, False, dash="6 8")
    p.rect(60, 236, 720, 400, "#e6ebf2", "#9fb0c6", 14)
    for x, y, w, h, name, kind in ((84, 258, 330, 230, L("文件管理器", "Files"), 0), (380, 286, 376, 218, L("Excel · 测试数据", "Excel · test data"), 1), (112, 432, 372, 184, L("Word · 会议纪要", "Word · minutes"), 2), (450, 468, 300, 148, L("播放器 · 素材", "Player · footage"), 3)):
        p.parts.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="8" fill="#fff" stroke="#8ea0b8" stroke-width="2" filter="url(#lift)"/>')
        p.parts.append(f'<path d="M{x + 1} {y + 9}a8 8 0 0 1 8-8h{w - 18}a8 8 0 0 1 8 8v33h{2 - w}z" fill="#d3dbe7"/>')
        p.text(x + 18, y + 30, name, 20, NAVY, 700)
        if kind == 0:
            for k in range(4):
                p.rect(x + 20, y + 62 + k * 38, 22, 22, "#a7b6ca", None, 4)
                p.rect(x + 58, y + 68 + k * 38, 200 - k * 22, 9, "#c3cedd", None, 4)
        elif kind == 1:
            for r in range(5):
                for c in range(4):
                    p.rect(x + 18 + c * 86, y + 58 + r * 29, 82, 25, "#c9d5e6" if r == 0 else "#eef2f7", None, 2)
        elif kind == 2:
            for k, long in enumerate((320, 280, 304, 190)):
                p.rect(x + 22, y + 66 + k * 28, long, 9, "#c3cedd", None, 4)
        else:
            p.film(x + 20, y + 58, 260, 74)
    p.shot(820, 236, 720, 400, "汇报页.png", 14)
    p.rect(820, 236, 720, 400, "none", BLUE, 14, 3)
    for x, names, hot in ((60, (L("人", "Person"), L("挑选软件", "Pick apps"), L("固定界面", "Fixed screens"), L("数据", "Data")), False), (820, (L("意图", "Intent"), L("系统编排", "Orchestration"), L("数据与能力", "Data + skills"), L("动态界面", "Live surface")), True)):
        for i, n in enumerate(names):
            last = hot and i == 3
            p.pill(x + i * 186, 672, 162, 68, n, BLUE if last else SKY if hot else "#eef1f5", None if last else STEEL if hot else "#9fb0c6", "#ffffff" if last else NAVY, 23 if not EN else 21, 700)
            if i < 3:
                p.line(f"M{x + i * 186 + 164} 706H{x + i * 186 + 184}", STEEL, 3)
    p.text(420, 788, L("应用决定界面，人负责组织内容", "The app decides the screen. You do the assembling"), 25, GREY, 700, "middle", 700)
    p.text(1180, 788, L("任务决定界面，系统负责组织内容", "The task decides the screen. The system assembles"), 25, BLUE, 700, "middle", 700)
    p.rect(60, 826, 1480, 90, NAVY, None, 14)
    for i, (a, b) in enumerate(((L("交互入口", "Entry"), L("应用图标 → 语音、文字、选区", "app icons → voice, text, selection")), (L("数据组织", "Data"), L("文件目录 → 原文、索引、事实", "folders → originals, index, facts")), (L("系统状态", "State"), L("进程窗口 → 目标、依据、决定", "windows → goals, evidence, decisions")))):
        x = 100 + i * 490
        p.text(x, 864, a, 22, "#8fb9f5", 700)
        p.text(x, 897, b, 23, "#ffffff", 400, limit=455)
    return p


def runtime():
    p = Sheet("runtime", 1190, L("整体架构：四个运行时", "Architecture: four runtimes"), L("意图驱动，内容为本，界面随任务生成。模型可以更换，资料、权限和进度始终由系统管理", "Driven by intent, grounded in content. Models can be swapped; your material, permissions and progress stay"))
    p.rect(60, 150, 460, 142, PALE, HAIR, 14)
    p.text(290, 184, L("统一意图入口", "One way in"), 25, NAVY, 700, "middle")
    for i, n in enumerate((L("语音", "Voice"), L("文字", "Text"), L("选区", "Selection"))):
        x = 82 + i * 142
        p.rect(x, 200, 132, 76, "#ffffff", STEEL, 10)
        if i == 0:
            for k, h in enumerate((10, 22, 34, 18, 38, 26, 14, 30, 20, 10)):
                p.rect(x + 16 + k * 10.400, 226 - h / 2, 6, h, STEEL, None, 3)
        elif i == 1:
            p.text(x + 66, 240, "Aa", 30, STEEL, 700, "middle")
        else:
            p.rect(x + 26, 216, 80, 18, BLUE, None, 4)
        p.text(x + 66, 268, n, 19, GREY, 400, "middle")
    p.rect(1080, 150, 460, 142, PALE, HAIR, 14)
    p.text(1310, 184, L("动态内容空间", "Live surface"), 25, NAVY, 700, "middle")
    for i, draw in enumerate((p.chart, p.table, p.film)):
        x = 1102 + i * 142
        p.rect(x, 200, 132, 76, "#ffffff", STEEL, 10)
        draw(x + 16, 212, 100, 52)
    p.line("M1078 220H800V334", STEEL, 3, dash="9 7")
    p.text(938, 206, L("插话 · 纠正 · 继续追问", "interrupt · correct · follow up"), 20, STEEL, 400, "middle", 262)
    p.line("M290 294V334"); p.line("M1310 338V296")
    for x, a, b, rows in ((60, "Intent Runtime", L("意图运行时", "what you mean"), (L("全双工对话与断句", "Full-duplex talk and turns"), L("一句话译成一项操作", "One sentence, one operation"), L("语法约束与合法校验", "Grammar and validity checks"))),
                          (570, "Agent Runtime", L("执行运行时", "what gets done"), (L("能力选择与任务编排", "Picks skills, plans the task"), L("复述、确认、撤销", "Read back, confirm, undo"), L("过期结果自动作废", "Stale results are dropped"))),
                          (1080, "Surface Runtime", L("界面运行时", "what you see"), (L("界面描述与组件装配", "Assembles trusted components"), L("数据绑定与局部更新", "Binds data, updates in part"), L("导出 PPT · Word", "Exports PPT and Word")))):
        p.card(x, 340, 460, 236, a, b)
        for i, r in enumerate(rows):
            p.pill(x + 24, 432 + i * 46, 412, 38, r, SOFT, "#dbe4ef", size=22)
    p.line("M522 458H566"); p.line("M1032 458H1076")
    p.line("M290 580V640", both=True); p.line("M680 580V640", both=True); p.line("M910 580V640", both=True); p.line("M1310 580V640", both=True)
    p.tag(485, 618, L("取上下文与事实", "context and facts")); p.tag(1408, 618, L("复用与恢复", "reuse, resume"))
    p.line("M1032 548H1062V956", STEEL, 3, dash="9 7")
    p.card(60, 646, 700, 262, L("Content Runtime · 内容运行时", "Content Runtime"), L("多模态解析 · 增量理解 · 原文核验", "multimodal parsing · incremental · checked against the original"))
    for i, (a, b, draw) in enumerate(((L("语义索引", "Semantic index"), L("全文与向量", "text and vectors"), p.dots), (L("结构化事实", "Structured facts"), L("指标、日期、行号", "figures, dates, rows"), p.graph), (L("语音与镜头", "Speech and shots"), L("转写、时间区间", "transcripts, time ranges"), p.film), (L("任务记忆", "Task memory"), L("目标、决定、进度", "goals, decisions, progress"), p.beads))):
        x, y = 80 + i % 2 * 336, 736 + i // 2 * 82
        p.rect(x, y, 324, 74, SOFT, "#dbe4ef", 10)
        draw(x + 14, y + 20) if i != 2 else draw(x + 18, y + 14, 80, 46)
        p.text(x + 158, y + 33, a, 22, NAVY, 700, limit=164)
        p.text(x + 158, y + 60, b, 18 if not EN else 16, GREY, limit=164)
    p.card(800, 646, 232, 262, L("推理缓存", "Model cache"), "KV Prefix")
    for i, k in enumerate(("KV", "KV", "KV", L("新", "new"))):
        p.pill(816 + i * 51, 744, 46, 44, k, "#ffffff" if i == 3 else SKY, BLUE if i == 3 else STEEL, BLUE if i == 3 else STEEL, 18, 700)
    p.text(916, 832, L("指令常驻", "Prompt stays loaded"), 22, NAVY, 400, "middle", 214)
    p.text(916, 868, L("边听边读", "Reads as you speak"), 22, NAVY, 400, "middle", 214)
    p.card(1096, 646, 444, 262, L("界面状态", "Surface state"), "Viewer Cache")
    for i, r in enumerate((L("组件与布局模板", "Components and layouts"), L("历史版本与对比", "Versions, side by side"), L("未完成草稿", "Unfinished drafts"))):
        p.pill(1118, 740 + i * 52, 400, 44, r, SOFT, "#dbe4ef", size=22)
    p.line("M410 912V962", both=True); p.tag(430, 945, L("空闲时理解 / 提问时核验", "understood when idle / checked when asked"), "start")
    for x, w, a, b in ((60, 700, L("原始资料", "Your material"), L("文档 · 表格 · 照片 · 视频 · 网页", "documents · tables · photos · video · web pages")), (800, 740, L("模型与能力", "Models and skills"), L("本机模型 · 外部接口 · 声明式能力包 · 桌面应用", "local model · external API · declarative packs · desktop"))):
        p.rect(x, 966, w, 92, "#eef1f5", "#9fb0c6", 14)
        p.text(x + w / 2, 1004, a, 26, NAVY, 700, "middle")
        p.text(x + w / 2, 1038, b, 21, GREY, 400, "middle", w - 30)
    p.rect(60, 1082, 1480, 70, NAVY, None, 14)
    p.text(96, 1126, L("可信治理", "Trust and governance"), 27, "#ffffff", 700)
    p.text(1504, 1126, L("权限继承 · 出处可查 · 用户确认 · 随时撤销 · 操作审计", "inherited permissions · traceable sources · your consent · undo · audit"), 23, "#cfe0f8", 400, "end")
    return p


def journey():
    p = Sheet("journey", 940, L("一句话，走完整个系统", "One sentence, through the whole system"), L("「把星舟半年进展做成三页汇报，加上树林那段视频」：每一步下方，是系统里真实产生的内容", "“Turn Xingzhou's half year into three pages, with that forest clip.” Under each step: what the system really produced"))
    steps = ((L("意图入口", "Intent bar"), L("语音、文字、选区", "voice, text, selection")), (L("语义理解", "Understanding"), L("一句话译成一项操作", "sentence to operation")), (L("内容融合", "Content fusion"), L("召回并核对原文", "recall, then check")), (L("界面装配", "Assembly"), L("可信组件绑定数据", "components bound to data")), (L("动态成果", "Live result"), L("可追问、可修改、可导出", "ask, edit, export")))
    w, gap = 246, 28
    for i, (a, b) in enumerate(steps):
        x = 60 + i * (w + gap)
        p.card(x, 176, w, 440, a, b, i == 4)
        p.badge(x + w / 2, 158, str(i + 1))
        if i < 4:
            p.line(f"M{x + w + 3} 400H{x + w + gap - 4}", BLUE, 4)
    x = 60
    p.microphone(x + 123, 306); p.wave(x + 70, 348)
    for i, r in enumerate((L("把星舟半年进展", "“Turn Xingzhou's"), L("做成三页汇报", "half year into"), L("加上树林那段视频", "three pages…”"))):
        p.text(x + 123, 446 + i * 34, r, 22, NAVY, 700, "middle", 230)
    p.pill(x + 20, 556, w - 40, 40, L("边说边处理", "handled as you speak"), SKY, None, STEEL, 19, 700)
    x += w + gap
    p.rect(x + 16, 276, w - 32, 128, "#0f1c30", None, 10)
    for i, r in enumerate((L("report 星舟 3", "report Xingzhou 3"), "trend,timeline,", L("media 树林", "media forest"))):
        p.text(x + 30, 312 + i * 34, r, 20, "#9cc4ff", 400, limit=210, mono=True)
    for i, r in enumerate((L("语法约束", "Grammar-bound"), L("操作存在", "Operation exists"), L("参数合法", "Arguments valid"))):
        p.pill(x + 20, 420 + i * 45, w - 40, 38, "✓  " + r, "#ffffff", HAIR, NAVY, 20)
    p.pill(x + 20, 556, w - 40, 40, L("不合规就不执行", "invalid is never run"), SKY, None, STEEL, 19, 700)
    x += w + gap
    for i, (a, b) in enumerate(((L("回归测试.csv : 8", "tests.csv : 8"), "86.4%"), (L("评审纪要.md : 7", "minutes.md : 7"), L("12 月 10 日交付", "Dec 10, shipped")), ("C001.mp4 0:07", L("树林，原声", "forest, own sound")))):
        p.rect(x + 16, 276 + i * 90, w - 32, 80, SOFT, "#dbe4ef", 10)
        p.rect(x + 16, 286 + i * 90, 5, 60, BLUE, None, 2)
        p.text(x + 34, 308 + i * 90, a, 20, "#0758cf", 700, limit=190)
        p.text(x + 34, 340 + i * 90, b, 22, NAVY, 700, limit=190)
    p.pill(x + 20, 556, w - 40, 40, L("事实带文件和行号", "facts carry file and row"), SKY, None, STEEL, 19, 700)
    x += w + gap
    for i, (n, draw) in enumerate(((L("趋势图", "Trend"), p.chart), (L("里程碑", "Dates"), p.table), (L("影片", "Film"), p.film))):
        p.rect(x + 16, 276 + i * 90, w - 32, 80, SOFT, "#dbe4ef", 10)
        draw(x + 32, 291 + i * 90, 90, 50)
        p.text(x + 138, 323 + i * 90, n, 21, NAVY, 700, limit=90)
    p.pill(x + 20, 556, w - 40, 40, L("改一页，只动一页", "edit one, move one"), SKY, None, STEEL, 19, 700)
    x += w + gap
    for i, f in enumerate(("汇报页.png", "表格页.png")):
        p.shot(x + 16, 270 + i * 138, w - 32, 128, f)
    p.pill(x + 20, 556, w - 40, 40, L("导出 PPT · Word", "exports PPT, Word"), SKY, None, STEEL, 19, 700)
    x = 60 + 5 * (w + gap)
    p.rect(x - 4, 176, 1540 - x + 4, 440, NAVY, None, 14)
    tall = (1536 + x) / 2
    p.text(tall, 214, L("可信", "Trust"), 25, "#ffffff", 700, "middle")
    p.text(tall, 242, L("治理", "layer"), 25, "#ffffff", 700, "middle")
    for i, r in enumerate((L("授权", "Grant"), L("出处", "Source"), L("确认", "Confirm"), L("撤销", "Undo"), L("审计", "Audit"))):
        p.pill(x + 6, 268 + i * 66, 1540 - x - 16, 54, r, "#1d3b66", "#4b76b3", "#ffffff", 20 if not EN else 18, 700)
    p.rect(60, 664, 1480, 154, PALE, HAIR, 14)
    p.line("M457 660V622", both=True); p.line("M1005 660V622", both=True)
    p.text(90, 730, L("双缓存引擎", "Two caches"), 28, NAVY, 700, limit=200)
    p.text(90, 766, L("算过的不再重算", "nothing worked out twice"), 21, GREY, limit=230)
    for x, a, rows in ((330, L("理解缓存", "Understanding"), (L("内容索引", "content index"), L("结构化事实", "facts"), L("推理前缀", "model prefix"))), (946, L("界面缓存", "Surface"), (L("组件与布局", "layouts"), L("历史版本", "versions"), L("未完成草稿", "drafts")))):
        p.rect(x, 682, 574, 118, "#ffffff", STEEL, 12)
        p.text(x + 287, 718, a, 24, NAVY, 700, "middle")
        for i, r in enumerate(rows):
            p.pill(x + 20 + i * 180, 738, 172, 44, r, SKY, None, NAVY, 21)
    p.rect(60, 842, 1480, 60, BLUE, None, 14)
    p.text(800, 881, L("开口 0.9 秒，草稿上屏。话还没说完，系统已经走到第四步", "The draft appears 0.9 s after you start speaking. Step four begins before the sentence ends"), 25, "#ffffff", 700, "middle", 1420)
    return p


def content():
    p = Sheet("content", 1000, L("AI 原生内容层", "The AI-native content layer"), L("把理解从提问那一刻，移到空闲时间；提问时只做召回和核对", "Understanding moves from the moment you ask to the time the computer is idle"))
    p.text(60, 174, L("前台 · 提问时", "In front · when you ask"), 24, BLUE, 700)
    boxes = ((60, 280, L("一项操作", "One operation"), L("来自意图运行时", "from the intent runtime")), (390, 440, L("召回与上下文构建", "Recall and context"), L("语义召回 · 条件过滤 · 组合事实", "semantic recall · filters · facts joined")), (880, 300, L("原文核验", "Check the original"), L("哈希与行号一致才采用", "hash and row must match")), (1230, 310, L("动态界面", "Live surface"), L("图表、表格、影片", "charts, tables, film")))
    for i, (x, w, a, b) in enumerate(boxes):
        hot = i == 2
        p.parts.append(f'<rect x="{x}" y="192" width="{w}" height="104" rx="14" fill="{BLUE if hot else SKY if i == 1 else "#fff"}" stroke="{BLUE if hot else STEEL}" stroke-width="2.5" filter="url(#lift)"/>')
        p.text(x + w / 2, 236, a, 27, "#ffffff" if hot else NAVY, 700, "middle", w - 20)
        p.text(x + w / 2, 270, b, 20, "#dbe9ff" if hot else GREY, 400, "middle", w - 20)
        if i < 3:
            p.line(f"M{x + w + 4} 244H{boxes[i + 1][0] - 5}", STEEL, 3)
    p.rect(60, 372, 1080, 300, PALE, HAIR, 14)
    p.text(84, 408, L("认知存储", "Cognitive store"), 25, NAVY, 700)
    for i, (a, b, c, draw) in enumerate(((L("语义索引", "Semantic index"), "Embedding / FTS", L("定位相关内容", "finds what is relevant"), p.dots), (L("结构化事实", "Structured facts"), "Facts / Rows", L("指标、日期、行号", "figures, dates, rows"), p.graph), (L("语音与镜头", "Speech and shots"), "ASR / Shots", L("按画面和台词查找", "by picture or by line"), p.film), (L("任务记忆", "Task memory"), "Goals / Decisions", L("延续目标和进度", "goals carry on"), p.beads))):
        x = 82 + i * 262
        p.rect(x, 428, 250, 222, "#ffffff", STEEL, 12)
        draw(x + 62, 452) if i != 2 else draw(x + 70, 446, 110, 56)
        p.text(x + 125, 548, a, 25, NAVY, 700, "middle", 238)
        p.text(x + 125, 580, b, 19, STEEL, 400, "middle", 238)
        p.text(x + 125, 618, c, 20, GREY, 400, "middle", 238)
        p.line(f"M{x + (216 if i == 0 else 125)} 426V340H610{chr(86) + str(302) if i == 0 else str()}", STEEL, 2.5, i == 0)
    p.rect(1180, 372, 360, 300, PALE, HAIR, 14)
    p.text(1360, 408, L("推理计算缓存", "Model computation"), 25, NAVY, 700, "middle")
    p.rect(1202, 428, 316, 222, "#ffffff", STEEL, 12)
    for i, k in enumerate(("KV", "KV", "KV", L("新", "new"))):
        p.pill(1222 + i * 70, 450, 62, 48, k, "#ffffff" if i == 3 else SKY, BLUE if i == 3 else STEEL, BLUE if i == 3 else STEEL, 20, 700)
    p.text(1360, 548, L("只算新增的部分", "Only the new part is computed"), 24 if not EN else 20, NAVY, 700, "middle", 300)
    p.text(1360, 582, L("实测：复用 187，新算 7", "measured: 187 reused, 7 new"), 20, STEEL, 400, "middle", 300)
    p.text(1360, 618, L("前缀与模型校验后复用", "prefix and model checked first"), 20, GREY, 400, "middle", 300)
    p.text(60, 722, L("后台 · 空闲时", "Behind · when idle"), 24, BLUE, 700)
    flow = ((60, 330, L("原始资料", "Your material"), L("文档 · 表格 · 照片 · 视频 · 网页", "documents, tables, photos, video, web")), (430, 330, L("变化检测", "Change detection"), L("内容没变就跳过", "unchanged files are skipped")), (800, 340, L("解析与增量理解", "Parse and understand"), L("切分、转写、看图、抽取事实", "split, transcribe, look, extract")), (1180, 360, L("权限与失效", "Permission and expiry"), L("继承原文件权限，来源变化一起失效", "inherits the file's grant, expires with it")))
    for i, (x, w, a, b) in enumerate(flow):
        p.rect(x, 740, w, 100, "#eef1f5" if i == 0 else "#ffffff", "#9fb0c6" if i == 0 else STEEL, 14, 2.5)
        p.text(x + w / 2, 782, a, 26, NAVY, 700, "middle", w - 20)
        p.text(x + w / 2, 816, b, 19 if not EN else 18, GREY, 400, "middle", w - 16)
        if i in (0, 1):
            p.line(f"M{x + w + 4} 790H{flow[i + 1][0] - 5}", STEEL, 3)
    p.line("M970 736V678", STEEL, 3); p.line("M1360 736V678", STEEL, 3, dash="9 7")
    p.rect(60, 878, 1480, 82, NAVY, None, 14)
    p.text(800, 929, L("5 份资料改动 1 份，只重新理解这 1 份，其余 4 份直接复用", "Change one file in five and only that one is read again. The other four are reused"), 27, "#ffffff", 700, "middle", 1420)
    return p


def execution():
    p = Sheet("execution", 940, L("可核对，可撤销的执行", "Actions you can check and take back"), L("智能体负责执行，系统负责边界：每次写入先复述，每个结果都知道自己依赖谁", "The agent acts, the system sets the limits. Every write is read back, and every result knows what it rests on"))
    p.text(60, 174, L("一次写入的生命周期", "The life of one change"), 24, BLUE, 700)
    names = ((L("编排", "Plan"), L("选择能力", "pick a skill")), (L("取证", "Gather"), L("读取依据", "read evidence")), (L("组装", "Assemble"), L("生成草稿", "make a draft")), (L("复述", "Read back"), L("完整念出", "in full, aloud")), (L("确认", "Confirm"), L("由你决定", "you decide")), (L("生效", "Apply"), L("记录去向", "recorded")))
    for i, (a, b) in enumerate(names):
        x, hot = 60 + i * 254, i == 4
        p.parts.append(f'<rect x="{x}" y="194" width="210" height="112" rx="14" fill="{BLUE if hot else "#fff"}" stroke="{BLUE if hot else STEEL}" stroke-width="2.5" filter="url(#lift)"/>')
        p.text(x + 105, 242, a, 29, "#ffffff" if hot else NAVY, 700, "middle")
        p.text(x + 105, 278, b, 21, "#dbe9ff" if hot else GREY, 400, "middle")
        if i < 5:
            p.line(f"M{x + 213} 250H{x + 250}", STEEL, 3)
    p.line("M1435 310V352H673V312", STEEL, 3, dash="9 7")
    p.tag(1054, 359, L("说「撤销」，回到上一步", "say “undo” and it goes back"))
    p.text(60, 420, L("同一份来源，联动所有结果", "One source, every result that used it"), 24, BLUE, 700)
    p.card(60, 446, 330, 268, L("来源文件", "Source file"), L("更新 · 删除 · 收回授权", "updated · deleted · revoked"))
    p.rect(84, 542, 282, 150, SOFT, "#dbe4ef", 10)
    for i, (n, m, v) in enumerate((("6", "11", "82.1"), ("7", "11", "82.1"), ("8", "12", "88.9"))[1:]):
        y = 556 + i * 62
        if i:
            p.rect(92, y - 4, 266, 56, "#dcebff", None, 8)
        p.text(108, y + 33, n, 22, "#93a1b5", mono=True)
        p.text(142, y + 33, f"2026-{m}", 22, NAVY, mono=True)
        p.text(346, y + 33, v, 24, BLUE if i else NAVY, 700, "end", mono=True)
    p.card(520, 446, 380, 268, L("依赖图", "Dependency graph"), L("文件 · 行号 · 内容哈希", "file · row · content hash"), True)
    for a, b in (((590, 590), (710, 560)), ((590, 590), (690, 660)), ((710, 560), (830, 600)), ((690, 660), (830, 600)), ((710, 560), (690, 660))):
        p.line(f"M{a[0]} {a[1]}L{b[0]} {b[1]}", STEEL, 3, False)
    for i, (x, y) in enumerate(((590, 590), (710, 560), (690, 660), (830, 600))):
        p.parts.append(f'<circle cx="{x}" cy="{y}" r="17" fill="{BLUE if i == 0 else "#fff"}" stroke="{STEEL}" stroke-width="4"/>')
    p.line("M394 580H514", BLUE, 4)
    for i, (a, b) in enumerate(((L("对话", "Talk"), L("撤下相关事实", "the fact is withdrawn")), (L("汇报", "Report"), L("用新数据重画", "redrawn from new data")), (L("工作画布", "Board"), L("提示重新核对", "asks you to check")), (L("持续关注", "Watches"), L("重新判断条件", "conditions re-evaluated")), (L("历史决定", "Decisions"), L("回到面前复核", "come back for review")))):
        y = 446 + i * 54
        p.line(f"M904 580H{990}V{y + 24}H1036" if i != 2 else f"M904 580H1036", STEEL, 2.5)
        p.rect(1042, y, 498, 48, "#ffffff", STEEL, 10)
        p.text(1064, y + 32, a, 23, NAVY, 700)
        p.text(1518, y + 32, b, 21, STEEL, 400, "end")
    for i, (a, b) in enumerate(((L("数字有出处", "Figures have a source"), L("模型只选操作，事实从文件读取", "The model picks the operation; facts come from files")), (L("决定在用户", "The decision is yours"), L("授权和导出，都要亲手放行", "Grants and exports need your own hand")), (L("权限可收回", "Permission can be withdrawn"), L("收回一次，依赖它的全部停下", "Withdraw once and everything resting on it stops")))):
        x = 60 + i * 503
        p.rect(x, 756, 474, 140, PALE, HAIR, 14)
        p.rect(x, 772, 6, 108, BLUE, None, 3)
        p.text(x + 30, 814, a, 28, NAVY, 700, limit=430)
        p.text(x + 30, 856, b, 21 if not EN else 18, GREY, limit=430)
    return p


def main():
    global EN
    shutil.copytree(SERIES / "素材", HERE / "素材", dirs_exist_ok=True)
    draft = HERE / "figures.html"
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(channel="chrome")
            page = browser.new_context(viewport={"width": 1600, "height": 1200}, device_scale_factor=1.5).new_page()
            for EN in (False, True):
                figures = [paradigm(), runtime(), journey(), content(), execution()]
                draft.write_text('<!doctype html><meta charset="utf-8"><style>body{margin:0}svg.card{display:block}</style>' + "".join(f.svg() for f in figures), encoding="utf8")
                page.goto(draft.as_uri())
                page.wait_for_timeout(600)
                for card in page.locator("svg.card").all():
                    name = card.get_attribute("data-name")
                    wide = card.evaluate("""card => [...card.querySelectorAll('text')].filter(t => {
                      const size = Number(t.getAttribute('font-size')), k = Number(t.dataset.limit) / t.getComputedTextLength()
                      if (k < 1) t.setAttribute('font-size', Math.max(size * .8, size * k * .99))
                      const r = t.getBBox(); return t.getComputedTextLength() > Number(t.dataset.limit) + 1 || r.x < 40 || r.x + r.width > 1560
                    }).map(t => t.textContent)""")
                    if wide:
                        print("too wide", name, EN, wide)
                    out = HERE / f"{name}{'' if EN else '.zh-CN'}.png"
                    card.screenshot(path=out)
                    Image.open(out).convert("RGB").quantize(256, dither=Image.Dither.NONE if name not in ("paradigm", "journey") else Image.Dither.FLOYDSTEINBERG).save(out, optimize=True)
            browser.close()
    finally:
        draft.unlink(missing_ok=True)
        shutil.rmtree(HERE / "素材", ignore_errors=True)


if __name__ == "__main__":
    main()
