# TaskCalendar

[English](#english) · [中文](#中文)

An Obsidian plugin that combines a **Kanban board** and a **calendar** for managing tasks across multiple projects. Tasks are plain Markdown files with YAML frontmatter, so everything stays portable, searchable, and version-controllable inside your vault.
<img width="1289" height="1003" alt="TaskCalendar1" src="https://github.com/user-attachments/assets/9b49448e-b5d1-4c1a-8036-55c21762ddfc" />
<img width="1276" height="1002" alt="TaskCalendar2" src="https://github.com/user-attachments/assets/ad464d39-d8df-426b-aafc-e0aa4a2a7a3c" />

---

## English

### Features

- **Kanban board** with four status columns: `None`, `Open`, `In Progress`, `Done`. Drag, drop, and reorder cards manually.
- **Calendar view** beside the board.
  - Month / Year grid toggle.
  - Optional Chinese lunar date, solar holidays (New Year, Labour Day, National Day…), and lunar holidays (Spring Festival, Dragon Boat, Mid-Autumn…).
  - Small dot indicator on days that have tasks.
  - Configurable week start (Sunday or Monday).
- **Project tabs** at the top — switch between projects or view `All`. Includes a trash for soft-deleted projects (restore or purge).
- **Rich task fields**: title, status, priority (`High` / `Normal` / `Low`), project, scheduled start (date + time + duration), end (date + time), creation timestamp, completion timestamp, manual ordering, and an optional Discord jump URL.
- **Sort** by Manual / Created / Date / Title / Priority, ascending or descending.
- **Filter** by status, priority, and "with date" / "without date"; combine with a free-text search.
- **Overdue badge** automatically marks past-due open tasks.
- **Customizable colors** for the three priorities and the overdue accent. Exposed as CSS variables (`--tc-prio-high`, `--tc-prio-normal`, `--tc-prio-low`, `--tc-overdue`) so themes can override them too.
- **Bilingual UI** (English / 中文) — follows Obsidian's interface language by default, or set explicitly in settings.

### Installation

#### Manual install (current state of the plugin)

1. Build the plugin:
   ```bash
   npm install
   npm run build
   ```
2. Copy `manifest.json`, `main.js`, and `styles.css` into your vault's plugin folder:
   ```
   <YourVault>/.obsidian/plugins/task-calendar/
   ```
3. In Obsidian, open **Settings → Community plugins**, refresh the list, and enable **TaskCalendar**.

### Usage

- Open the view from the ribbon icon (calendar-check) or the command palette: **"Open TaskCalendar view"**.
- Click **+ New task** in the toolbar (or right-click a column) to create a task. The plugin writes a Markdown file under the configured tasks folder.
- Drag a card between columns to change status, or drag inside a column to set manual order.
- Click a calendar day to filter the board to that date; click again to clear.
- Right-click a card for quick actions: edit, change status / priority / project, clear date, open the source note, or delete.

### Task file format

Each task is a Markdown file under the **Tasks folder** (default `TaskCalendar/Tasks`). Files are organized into `<TasksFolder>/<Project>/<Status>/` subfolders, and the plugin keeps them in sync — moving a card between columns or changing its project automatically relocates the file (wiki-links pointing at it follow along). Project names that contain Windows-illegal characters (`\ / : * ? " < > |`) get those chars replaced with `-`, and empty project names fall back to `Default`. The plugin only picks up files tagged with `taskcalendar`:

```markdown
---
tags: [taskcalendar]
status: open            # none | open | in-progress | done
priority: high          # none | low | normal | high
project: Default
scheduled: 2026-05-03   # YYYY-MM-DD, start date
time: "09:30"           # HH:MM, optional
duration: 90            # minutes, optional
endDate: 2026-05-03     # optional, end date
endTime: "11:00"        # optional, end time
created: 2026-05-01T10:00:00
completed: null
order: 0                # manual sort key, lower = higher
discord: null           # optional Discord jump URL
---

Free-form notes / description go here.
```

You can edit these files directly — the view auto-refreshes on vault changes.

### Settings

- **General → Language**: Auto / English / 中文.
- **Storage → Tasks folder**: relative path the plugin scans and writes into.
- **Calendar**: week start, lunar date, solar holidays, lunar holidays, task dot, plus a "reset to defaults" button.
- **Colors**: high / normal / low priority and the overdue accent, with a reset button.

### Development

```bash
npm install
npm run dev      # esbuild watch
npm run build    # type-check + production bundle
```

The codebase is small and single-author; key entry points live in `src/`:

- `main.ts` — plugin bootstrap, command + ribbon registration, color CSS variables.
- `view.ts` — Kanban + calendar view.
- `data.ts` — `TaskStore`, vault scanning, frontmatter parsing.
- `calendar.ts` — calendar grid, lunar dates, holidays.
- `modals.ts` — new/edit task, project, trash dialogs.
- `settingTab.ts`, `settings.ts` — settings UI and persistence.
- `i18n.ts` — bilingual dictionaries.
- `types.ts` — shared types and defaults.

### License

MIT © sunfanjun (孙凡钧)

---

## 中文

一个 Obsidian 插件，将**看板**与**日历**结合在一起，按项目管理任务。每条任务都是带有 YAML frontmatter 的普通 Markdown 文件，因此完全可移植、可搜索，也可以纳入 Git 版本控制。

### 功能

- **看板视图**，四列状态：`无` / `未开始` / `进行中` / `已完成`，支持拖拽排序。
- **日历视图**，与看板并排显示：
  - 支持「月 / 年」两种网格切换。
  - 可选显示农历日期、阳历节日（元旦 / 劳动节 / 国庆…）、农历节日（春节 / 端午 / 中秋…）。
  - 有任务的日期会显示一个小圆点。
  - 一周起始日可设为周日或周一。
- **项目标签**位于顶部 — 在不同项目间切换，或查看 `All`。已删除的项目进入回收站，可恢复或永久清除。
- **完整的任务字段**：标题、状态、优先级（高 / 中 / 低）、项目、计划开始（日期 + 时间 + 时长）、结束（日期 + 时间）、创建时间、完成时间、手动排序，以及可选的 Discord 跳转链接。
- **排序**：手动 / 创建时间 / 任务日期 / 标题 / 优先级，可升序或降序。
- **筛选**：按状态、优先级、有/无日期筛选，并支持自由文本搜索。
- **逾期标记**：未完成且过期的任务会自动显示「逾期」徽标。
- **可自定义颜色**：三个优先级颜色与逾期颜色。颜色以 CSS 变量形式暴露（`--tc-prio-high`、`--tc-prio-normal`、`--tc-prio-low`、`--tc-overdue`），主题也可以覆盖。
- **中英双语界面**，默认跟随 Obsidian 的界面语言，也可在设置中指定。

### 安装

#### 手动安装

1. 构建插件：
   ```bash
   npm install
   npm run build
   ```
2. 将 `manifest.json`、`main.js`、`styles.css` 拷贝到 Obsidian 仓库的插件目录：
   ```
   <你的仓库>/.obsidian/plugins/task-calendar/
   ```
3. 打开 Obsidian → **设置 → 第三方插件**，刷新列表后启用 **TaskCalendar**。

### 使用

- 点击左侧 ribbon 上的日历图标，或在命令面板中执行 **「打开 TaskCalendar 视图」**。
- 点击工具栏的 **+ 新建任务**（或在列上右键）即可创建任务。插件会在配置的任务文件夹下生成 Markdown 文件。
- 在不同列之间拖动卡片来切换状态；在列内拖动用于手动排序。
- 点击日历某一天，看板会筛选到该日期；再次点击取消。
- 在卡片上右键可以快速执行：编辑、修改状态 / 优先级 / 项目、清除日期、打开任务源文件、删除等。

### 任务文件格式

每条任务都是 **任务文件夹**（默认 `TaskCalendar/Tasks`）下的 Markdown 文件。文件按 `<任务文件夹>/<项目>/<状态>/` 的子目录结构组织，插件会自动维护：切换看板列或修改项目时，对应文件会自动移动到正确的子目录（指向该任务的 wiki 链接也会一并更新）。项目名中包含 Windows 不允许的字符（`\ / : * ? " < > |`）会被替换为 `-`，空项目名则回退为 `Default`。插件只识别带有 `taskcalendar` 标签的文件：

```markdown
---
tags: [taskcalendar]
status: open            # none | open | in-progress | done
priority: high          # none | low | normal | high
project: Default
scheduled: 2026-05-03   # YYYY-MM-DD，开始日期
time: "09:30"           # HH:MM，可选
duration: 90            # 分钟，可选
endDate: 2026-05-03     # 可选，结束日期
endTime: "11:00"        # 可选，结束时间
created: 2026-05-01T10:00:00
completed: null
order: 0                # 手动排序键，越小越靠前
discord: null           # 可选 Discord 跳转链接
---

任务正文 / 备注写在这里。
```

任务文件可以直接编辑，视图会随仓库变更自动刷新。

### 设置

- **常规 → 语言**：自动 / English / 中文。
- **存储 → 任务文件夹**：插件扫描和写入的相对路径。
- **日历**：一周起始、农历、阳历节日、农历节日、任务圆点，附带「恢复默认」按钮。
- **颜色**：高 / 中 / 低优先级和逾期颜色，附带「恢复默认」按钮。

### 开发

```bash
npm install
npm run dev      # esbuild 监听构建
npm run build    # 类型检查 + 生产构建
```

源码主要文件位于 `src/`：

- `main.ts` — 插件入口，注册命令、ribbon 和颜色 CSS 变量。
- `view.ts` — 看板 + 日历视图。
- `data.ts` — `TaskStore`，扫描仓库与解析 frontmatter。
- `calendar.ts` — 日历网格、农历、节日。
- `modals.ts` — 新建 / 编辑任务、项目、回收站等弹窗。
- `settingTab.ts`、`settings.ts` — 设置界面与持久化。
- `i18n.ts` — 中英双语词典。
- `types.ts` — 共享类型与默认值。

### 许可证

MIT © sunfanjun（孙凡钧）
