import { App, Menu, Modal, Notice, Setting, setIcon } from "obsidian";
import { CalendarView } from "./calendar";
import { priorityLabel, statusLabel, t, tf } from "./i18n";
import { PRIORITY_ORDER, Priority, STATUS_ORDER, TaskStatus } from "./types";

interface NewTaskValue {
  title: string;
  status: TaskStatus;
  priority: Priority;
  project: string;
  scheduled: string | null;
  time: string | null;
  duration: number | null;
  endDate: string | null;
  endTime: string | null;
  discord: string | null;
}

interface NewTaskModalOpts {
  heading?: string;
  submitText?: string;
  initial?: Partial<NewTaskValue>;
}

function timeToMinutes(t: string | null): number | null {
  if (!t) return null;
  const m = t.match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return null;
  return Number(m[1]) * 60 + Number(m[2]);
}
function minutesToTime(min: number): string {
  const wrapped = ((min % (24 * 60)) + 24 * 60) % (24 * 60);
  return `${String(Math.floor(wrapped / 60)).padStart(2, "0")}:${String(wrapped % 60).padStart(2, "0")}`;
}

function ymdToday(): string {
  return dateToYmd(new Date());
}

function ymdToDate(s: string): Date | null {
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}

function dateToYmd(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

// Convert (YYYY-MM-DD, HH:MM) to absolute minutes since the epoch start-of-day.
// Returns null when either input is missing/invalid.
function dtToMinutes(date: string | null, time: string | null): number | null {
  if (!date || !time) return null;
  const d = ymdToDate(date);
  const t = timeToMinutes(time);
  if (!d || t == null) return null;
  // Use UTC math on the local date to avoid DST edge cases for date arithmetic.
  return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 60000) + t;
}

// Inverse of dtToMinutes — split absolute minutes back into a {date, time} pair.
function minutesToDT(mins: number): { date: string; time: string } {
  const dayMin = 24 * 60;
  const dayIdx = Math.floor(mins / dayMin);
  const tod = ((mins % dayMin) + dayMin) % dayMin;
  const base = new Date(Date.UTC(1970, 0, 1));
  base.setUTCDate(base.getUTCDate() + dayIdx);
  const date = `${base.getUTCFullYear()}-${String(base.getUTCMonth() + 1).padStart(2, "0")}-${String(base.getUTCDate()).padStart(2, "0")}`;
  return { date, time: minutesToTime(tod) };
}

// Loose URL validation — accepts http(s) and discord:// schemes only.
function isValidUrl(s: string): boolean {
  try {
    const u = new URL(s);
    return u.protocol === "http:" || u.protocol === "https:" || u.protocol === "discord:";
  } catch { return false; }
}

// Prefer the Discord desktop app: rewrite https://discord.com/... links as
// discord:// deep links so the OS's protocol handler opens the installed app.
// Non-Discord URLs and already-deep-linked URLs pass through unchanged. If the
// desktop app isn't installed the OS falls back to its default handler.
export function toDiscordDeepLink(url: string): string {
  try {
    const u = new URL(url);
    if (u.protocol === "discord:") return url;
    const host = u.hostname.toLowerCase();
    const discordHosts = new Set([
      "discord.com",
      "www.discord.com",
      "discordapp.com",
      "www.discordapp.com",
      "canary.discord.com",
      "ptb.discord.com",
    ]);
    if (!discordHosts.has(host)) return url;
    return `discord://${u.host}${u.pathname}${u.search}${u.hash}`;
  } catch {
    return url;
  }
}

// Format a duration in minutes as a friendly string: "45m", "1h30m", "2d 3h".
function formatDuration(mins: number): string {
  if (mins < 60) return `${mins}m`;
  const days = Math.floor(mins / (24 * 60));
  const rem = mins - days * 24 * 60;
  const h = Math.floor(rem / 60);
  const m = rem % 60;
  const parts: string[] = [];
  if (days) parts.push(`${days}d`);
  if (h) parts.push(`${h}h`);
  if (m) parts.push(`${m}m`);
  return parts.join(days ? " " : "");
}

export class NewTaskModal extends Modal {
  private title = "";
  private status: TaskStatus = "open";
  private priority: Priority = "none";
  private project: string;
  private scheduled: string = ymdToday();
  private time: string | null = null;
  private duration: number | null = null;
  private endDate: string | null = null;
  private endTime: string | null = null;
  private discord: string | null = null;

  private projectLabel!: HTMLElement;
  private dateLabel!: HTMLElement;
  private statusLabel!: HTMLElement;
  private prioLabel!: HTMLElement;
  private prioBtn!: HTMLElement;
  private discordBtn!: HTMLElement;

  constructor(
    app: App,
    private projectOptions: { value: string; label: string }[],
    defaultProject: string,
    private onSubmit: (v: NewTaskValue) => void,
    private opts: NewTaskModalOpts = {},
  ) {
    super(app);
    this.project = defaultProject;
    const init = opts.initial;
    if (init) {
      if (typeof init.title === "string") this.title = init.title;
      if (init.status) this.status = init.status;
      if (init.priority) this.priority = init.priority;
      if (typeof init.project === "string") this.project = init.project;
      if (init.scheduled !== undefined) this.scheduled = init.scheduled ?? "";
      if (init.time !== undefined) this.time = init.time;
      if (init.duration !== undefined) this.duration = init.duration;
      if (init.endDate !== undefined) this.endDate = init.endDate;
      if (init.endTime !== undefined) this.endTime = init.endTime;
      if (init.discord !== undefined) this.discord = init.discord;
    }
  }

  onOpen(): void {
    const { contentEl } = this;
    contentEl.addClass("tc-newtask-modal");

    contentEl.createEl("h3", { cls: "tc-newtask-heading", text: this.opts.heading ?? t("modal.newTask.heading") });

    const titleInput = contentEl.createEl("input", { cls: "tc-newtask-title" });
    titleInput.type = "text";
    titleInput.placeholder = t("modal.newTask.titlePlaceholder");
    titleInput.value = this.title;
    titleInput.addEventListener("input", () => { this.title = titleInput.value; });
    titleInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); this.submit(); }
    });
    window.setTimeout(() => { titleInput.focus(); titleInput.select(); }, 0);

    const iconRow = contentEl.createDiv({ cls: "tc-newtask-icons" });

    const projectBtn = iconRow.createDiv({ cls: "tc-icon-btn" });
    setIcon(projectBtn.createSpan({ cls: "tc-icon" }), "folder");
    this.projectLabel = projectBtn.createSpan({ cls: "tc-icon-label", text: this.projectDisplay() });
    projectBtn.onclick = (e) => this.openProjectMenu(e);

    const dateBtn = iconRow.createDiv({ cls: "tc-icon-btn" });
    setIcon(dateBtn.createSpan({ cls: "tc-icon" }), "calendar");
    this.dateLabel = dateBtn.createSpan({ cls: "tc-icon-label", text: this.dateDisplay() });
    dateBtn.onclick = (e) => this.openDatePopover(e);

    const statusBtn = iconRow.createDiv({ cls: "tc-icon-btn" });
    setIcon(statusBtn.createSpan({ cls: "tc-icon" }), "circle-dot");
    this.statusLabel = statusBtn.createSpan({ cls: "tc-icon-label", text: statusLabel(this.status) });
    statusBtn.onclick = (e) => this.openStatusMenu(e);

    this.prioBtn = iconRow.createDiv({ cls: `tc-icon-btn tc-prio-${this.priority}` });
    setIcon(this.prioBtn.createSpan({ cls: "tc-icon" }), "flag");
    this.prioLabel = this.prioBtn.createSpan({ cls: "tc-icon-label", text: priorityLabel(this.priority) });
    this.prioBtn.onclick = (e) => this.openPriorityMenu(e);

    this.discordBtn = iconRow.createDiv({ cls: this.discordBtnClass() });
    setIcon(this.discordBtn.createSpan({ cls: "tc-icon" }), "tc-discord");
    this.discordBtn.createSpan({ cls: "tc-icon-label", text: t("modal.newTask.discord.label") });
    this.discordBtn.onclick = (e) => this.openDiscordPopover(e);

    new Setting(contentEl)
      .addButton((b) => b.setButtonText(t("btn.cancel")).onClick(() => this.close()))
      .addButton((b) => b.setButtonText(this.opts.submitText ?? t("btn.create")).setCta().onClick(() => this.submit()));
  }

  private projectDisplay(): string {
    const opt = this.projectOptions.find((o) => o.value === this.project);
    return opt?.label ?? (this.project || t("modal.newTask.noProject"));
  }
  private dateDisplay(): string {
    if (!this.scheduled) return t("modal.newTask.noDate");
    let s = this.scheduled;
    if (!this.time) return s;
    s += ` ${this.time}`;
    if (this.endTime) {
      const ed = this.endDate && this.endDate !== this.scheduled ? this.endDate : null;
      s += ed ? ` → ${ed} ${this.endTime}` : `-${this.endTime}`;
    } else if (this.duration) {
      s += ` (${formatDuration(this.duration)})`;
    }
    return s;
  }

  private openProjectMenu(e: MouseEvent): void {
    const m = new Menu();
    for (const p of this.projectOptions) {
      m.addItem((it) => it.setTitle(p.label).setChecked(this.project === p.value).onClick(() => {
        this.project = p.value;
        this.projectLabel.setText(this.projectDisplay());
      }));
    }
    m.showAtMouseEvent(e);
  }

  private openStatusMenu(e: MouseEvent): void {
    const m = new Menu();
    for (const s of STATUS_ORDER) {
      m.addItem((it) => it.setTitle(statusLabel(s)).setChecked(this.status === s).onClick(() => {
        this.status = s;
        this.statusLabel.setText(statusLabel(s));
      }));
    }
    m.showAtMouseEvent(e);
  }

  private openPriorityMenu(e: MouseEvent): void {
    const m = new Menu();
    for (const p of PRIORITY_ORDER) {
      m.addItem((it) => it.setTitle(priorityLabel(p)).setChecked(this.priority === p).onClick(() => {
        this.priority = p;
        this.prioLabel.setText(priorityLabel(p));
        for (const x of PRIORITY_ORDER) this.prioBtn.removeClass(`tc-prio-${x}`);
        this.prioBtn.addClass(`tc-prio-${p}`);
      }));
    }
    m.showAtMouseEvent(e);
  }

  private discordBtnClass(): string {
    return `tc-icon-btn tc-discord-btn${this.discord ? " tc-discord-set" : ""}`;
  }

  private openDiscordPopover(e: MouseEvent): void {
    const pop = this.modalEl.createDiv({ cls: "tc-popover tc-discord-popover" });
    pop.style.left = `${e.clientX}px`;
    pop.style.top = `${e.clientY}px`;

    const input = pop.createEl("input", { cls: "tc-discord-input" });
    input.type = "url";
    input.placeholder = t("modal.newTask.discord.placeholder");
    input.value = this.discord ?? "";

    const btnsRow = pop.createDiv({ cls: "tc-discord-btns" });
    const openBtn = btnsRow.createEl("button", { cls: "tc-btn", text: t("modal.newTask.discord.open") });
    const clearBtn = btnsRow.createEl("button", { cls: "tc-btn", text: t("modal.newTask.discord.clear") });
    const doneBtn = btnsRow.createEl("button", { cls: "tc-btn tc-btn-cta", text: t("btn.done") });

    const updateOpenState = () => {
      const v = input.value.trim();
      openBtn.disabled = !v || !isValidUrl(v);
    };
    updateOpenState();

    input.addEventListener("input", updateOpenState);
    input.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter") { ev.preventDefault(); commit(); pop.remove(); cleanup(); }
    });

    openBtn.onclick = () => {
      const v = input.value.trim();
      if (v && isValidUrl(v)) window.open(toDiscordDeepLink(v), "_blank");
    };
    clearBtn.onclick = () => { input.value = ""; updateOpenState(); input.focus(); };
    doneBtn.onclick = () => { commit(); pop.remove(); cleanup(); };

    const commit = () => {
      const v = input.value.trim();
      if (v && !isValidUrl(v)) { new Notice(t("modal.newTask.discord.invalidUrl")); return; }
      this.discord = v || null;
      this.discordBtn.className = this.discordBtnClass();
    };

    requestAnimationFrame(() => {
      const r = pop.getBoundingClientRect();
      const vw = window.innerWidth, vh = window.innerHeight;
      if (r.right > vw - 8) pop.style.left = `${Math.max(8, vw - r.width - 8)}px`;
      if (r.bottom > vh - 8) pop.style.top = `${Math.max(8, vh - r.height - 8)}px`;
      input.focus();
      input.select();
    });

    const close = (ev: MouseEvent) => {
      if (!pop.contains(ev.target as Node)) {
        commit();
        pop.remove();
        cleanup();
      }
    };
    const cleanup = () => document.removeEventListener("mousedown", close, true);
    window.setTimeout(() => document.addEventListener("mousedown", close, true), 0);
  }

  private openDatePopover(e: MouseEvent): void {
    // Append to modalEl (not document.body) so the inputs sit inside Obsidian's
    // focus-trap boundary; otherwise the modal steals focus back on click.
    const pop = this.modalEl.createDiv({ cls: "tc-popover tc-date-popover" });
    pop.style.left = `${e.clientX}px`;
    pop.style.top = `${e.clientY}px`;

    // ---- Section: start ----
    const startSection = pop.createDiv({ cls: "tc-date-section" });
    startSection.createDiv({ cls: "tc-date-section-title", text: t("modal.newTask.section.start") });

    const startGrid = startSection.createDiv({ cls: "tc-date-grid" });
    startGrid.createSpan({ cls: "tc-date-grid-label", text: t("modal.newTask.label.date") });
    const dateInput = startGrid.createEl("input");
    dateInput.type = "date";
    dateInput.value = this.scheduled || "";

    startGrid.createSpan({ cls: "tc-date-grid-label", text: t("modal.newTask.label.time") });
    const startTimeWrap = startGrid.createDiv({ cls: "tc-date-grid-input" });
    const startInput = startTimeWrap.createEl("input");
    startInput.type = "time";
    startInput.value = this.time ?? "";
    const startClear = startTimeWrap.createEl("button", { cls: "tc-btn tc-btn-ghost tc-btn-icon" });
    setIcon(startClear, "x");
    startClear.title = t("modal.newTask.clearStartTime");

    // Mini month calendar — visual picker for start date.
    const calHost = startSection.createDiv({ cls: "tc-date-popover-cal" });
    const cal = new CalendarView(calHost);

    // ---- Section: end (cross-day capable) ----
    const endSection = pop.createDiv({ cls: "tc-date-section" });
    endSection.createDiv({ cls: "tc-date-section-title", text: t("modal.newTask.section.end") });

    const endGrid = endSection.createDiv({ cls: "tc-date-grid" });
    endGrid.createSpan({ cls: "tc-date-grid-label", text: t("modal.newTask.label.date") });
    const endDateInput = endGrid.createEl("input");
    endDateInput.type = "date";
    endDateInput.value = this.endDate ?? this.scheduled ?? "";

    endGrid.createSpan({ cls: "tc-date-grid-label", text: t("modal.newTask.label.time") });
    const endTimeWrap = endGrid.createDiv({ cls: "tc-date-grid-input" });
    const endInput = endTimeWrap.createEl("input");
    endInput.type = "time";
    endInput.value = this.endTime ?? "";
    const endClear = endTimeWrap.createEl("button", { cls: "tc-btn tc-btn-ghost tc-btn-icon" });
    setIcon(endClear, "x");
    endClear.title = t("modal.newTask.clearEndTime");

    endGrid.createSpan({ cls: "tc-date-grid-label", text: t("modal.newTask.label.duration") });
    const durWrap = endGrid.createDiv({ cls: "tc-date-grid-input" });
    const durInput = durWrap.createEl("input");
    durInput.type = "number";
    durInput.min = "1";
    durInput.step = "5";
    durInput.placeholder = t("modal.newTask.duration.placeholder");
    durInput.value = this.duration != null ? String(this.duration) : "";
    const durHint = durWrap.createSpan({ cls: "tc-date-grid-hint", text: this.duration != null ? formatDuration(this.duration) : "" });

    // ---- Section actions ----
    const btnsRow = pop.createDiv({ cls: "tc-date-popover-btns" });
    const todayBtn = btnsRow.createEl("button", { text: t("btn.today"), cls: "tc-btn" });
    const clearBtn = btnsRow.createEl("button", { text: t("btn.clearAll"), cls: "tc-btn" });
    const doneBtn = btnsRow.createEl("button", { text: t("btn.done"), cls: "tc-btn tc-btn-cta" });

    // ---- State sync helpers ----
    let month = (this.scheduled || ymdToday()).slice(0, 7);
    const renderCal = () => {
      cal.render({
        month,
        selectedDate: this.scheduled || null,
        countsByDate: new Map(),
        onMonthChange: (m) => { month = m; renderCal(); },
        onDateClick: (d) => {
          setStartDate(d);
        },
      });
    };

    const refreshAll = () => {
      dateInput.value = this.scheduled || "";
      startInput.value = this.time ?? "";
      endDateInput.value = (this.endDate ?? this.scheduled) || "";
      endInput.value = this.endTime ?? "";
      durInput.value = this.duration != null ? String(this.duration) : "";
      durHint.setText(this.duration != null ? formatDuration(this.duration) : "");
      this.dateLabel.setText(this.dateDisplay());
      renderCal();
    };

    // Start date changed → if duration is locked, slide endDate+endTime by the
    // same delta. If endDate exists but duration is null, recompute duration.
    const setStartDate = (d: string) => {
      this.scheduled = d;
      if (d) month = d.slice(0, 7);
      this.recomputeFromStart();
      refreshAll();
    };

    // ---- Wire inputs ----
    dateInput.addEventListener("input", () => setStartDate(dateInput.value));

    startInput.addEventListener("input", () => {
      this.time = startInput.value || null;
      if (!this.time) { this.duration = null; this.endDate = null; this.endTime = null; }
      else this.recomputeFromStart();
      refreshAll();
    });
    startClear.onclick = () => {
      this.time = null; this.duration = null; this.endDate = null; this.endTime = null;
      refreshAll();
    };

    endDateInput.addEventListener("input", () => {
      this.endDate = endDateInput.value || null;
      this.recomputeDurationFromEnd();
      refreshAll();
    });

    endInput.addEventListener("input", () => {
      this.endTime = endInput.value || null;
      if (this.endTime && !this.endDate) this.endDate = this.scheduled || null;
      this.recomputeDurationFromEnd();
      refreshAll();
    });
    endClear.onclick = () => {
      this.endTime = null; this.endDate = null; this.duration = null;
      refreshAll();
    };

    durInput.addEventListener("input", () => {
      const n = Number(durInput.value);
      this.duration = Number.isFinite(n) && n > 0 ? Math.floor(n) : null;
      this.recomputeEndFromDuration();
      refreshAll();
    });

    todayBtn.onclick = () => { setStartDate(ymdToday()); };
    clearBtn.onclick = () => {
      this.scheduled = "";
      this.time = null; this.duration = null; this.endDate = null; this.endTime = null;
      refreshAll();
    };
    doneBtn.onclick = () => { pop.remove(); cleanup(); };

    refreshAll();

    requestAnimationFrame(() => {
      const r = pop.getBoundingClientRect();
      const vw = window.innerWidth, vh = window.innerHeight;
      if (r.right > vw - 8) pop.style.left = `${Math.max(8, vw - r.width - 8)}px`;
      if (r.bottom > vh - 8) pop.style.top = `${Math.max(8, vh - r.height - 8)}px`;
    });

    const close = (ev: MouseEvent) => {
      if (!pop.contains(ev.target as Node)) {
        pop.remove();
        cleanup();
      }
    };
    const cleanup = () => document.removeEventListener("mousedown", close, true);
    window.setTimeout(() => document.addEventListener("mousedown", close, true), 0);
  }

  // ---- Date/time auto-link helpers ----
  // duration is the source of truth; setting it slides endDate+endTime forward.
  private recomputeEndFromDuration(): void {
    if (!this.scheduled || !this.time || this.duration == null) {
      if (this.duration == null) { /* leave endDate/endTime as user-set */ }
      return;
    }
    const startMin = dtToMinutes(this.scheduled, this.time);
    if (startMin == null) return;
    const { date, time } = minutesToDT(startMin + this.duration);
    this.endDate = date === this.scheduled ? null : date;
    this.endTime = time;
  }

  // Inverse: when endDate or endTime changes, derive duration.
  private recomputeDurationFromEnd(): void {
    if (!this.scheduled || !this.time || !this.endTime) {
      this.duration = null;
      return;
    }
    const ed = this.endDate || this.scheduled;
    const startMin = dtToMinutes(this.scheduled, this.time);
    const endMin = dtToMinutes(ed, this.endTime);
    if (startMin == null || endMin == null) { this.duration = null; return; }
    const d = endMin - startMin;
    this.duration = d > 0 ? d : null;
  }

  // Start date/time changed: prefer to keep duration locked (slide end).
  // Fall back to recomputing duration if only end is set.
  private recomputeFromStart(): void {
    if (this.duration != null) this.recomputeEndFromDuration();
    else if (this.endTime) this.recomputeDurationFromEnd();
  }

  private submit(): void {
    const title = this.title.trim();
    if (!title) { new Notice(t("modal.newTask.titleRequired")); return; }
    const hasDate = !!this.scheduled;
    const hasTime = hasDate && !!this.time;
    this.onSubmit({
      title,
      status: this.status,
      priority: this.priority,
      project: this.project,
      scheduled: this.scheduled || null,
      time: hasTime ? this.time : null,
      duration: hasTime ? this.duration : null,
      endDate: hasTime && this.endTime ? (this.endDate || this.scheduled) : null,
      endTime: hasTime ? this.endTime : null,
      discord: this.discord,
    });
    this.close();
  }

  onClose(): void { this.contentEl.empty(); }
}

export class NewProjectModal extends Modal {
  private name = "";

  constructor(
    app: App,
    private existing: string[],
    private onSubmit: (name: string) => void,
  ) {
    super(app);
  }

  onOpen(): void {
    const { contentEl } = this;
    contentEl.createEl("h3", { text: t("modal.newProject.heading") });
    const input = contentEl.createEl("input", { cls: "tc-fill-input" });
    input.type = "text";
    input.placeholder = t("modal.newProject.placeholder");
    input.addEventListener("input", () => { this.name = input.value; });
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); this.submit(); }
    });
    window.setTimeout(() => input.focus(), 0);
    new Setting(contentEl)
      .addButton((b) => b.setButtonText(t("btn.cancel")).onClick(() => this.close()))
      .addButton((b) => b.setButtonText(t("btn.create")).setCta().onClick(() => this.submit()));
  }

  private submit(): void {
    const n = this.name.trim();
    if (!n) { new Notice(t("modal.newProject.nameRequired")); return; }
    if (n === "All") { new Notice(t("modal.newProject.allReserved")); return; }
    if (this.existing.includes(n)) { new Notice(t("modal.newProject.exists")); return; }
    this.onSubmit(n);
    this.close();
  }

  onClose(): void { this.contentEl.empty(); }
}

export class RenameProjectModal extends Modal {
  private name: string;

  constructor(
    app: App,
    private oldName: string,
    private existing: string[],
    private onSubmit: (newName: string) => void,
  ) {
    super(app);
    this.name = oldName;
  }

  onOpen(): void {
    const { contentEl } = this;
    contentEl.createEl("h3", { text: t("modal.renameProject.heading") });
    const input = contentEl.createEl("input", { cls: "tc-fill-input" });
    input.type = "text";
    input.value = this.name;
    input.addEventListener("input", () => { this.name = input.value; });
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); this.submit(); }
    });
    window.setTimeout(() => { input.focus(); input.select(); }, 0);
    new Setting(contentEl)
      .addButton((b) => b.setButtonText(t("btn.cancel")).onClick(() => this.close()))
      .addButton((b) => b.setButtonText(t("btn.save")).setCta().onClick(() => this.submit()));
  }

  private submit(): void {
    const n = this.name.trim();
    if (!n || n === this.oldName) { this.close(); return; }
    if (n === "All") { new Notice(t("modal.newProject.allReserved")); return; }
    if (this.existing.includes(n)) { new Notice(t("modal.newProject.exists")); return; }
    this.onSubmit(n);
    this.close();
  }

  onClose(): void { this.contentEl.empty(); }
}

export class DeletedProjectsModal extends Modal {
  constructor(
    app: App,
    private list: () => string[],
    private onRestore: (name: string) => Promise<void>,
    private onPurge: (name: string) => Promise<void>,
  ) {
    super(app);
  }

  onOpen(): void {
    this.render();
  }

  private render(): void {
    const { contentEl } = this;
    contentEl.empty();
    contentEl.addClass("tc-trash-modal");
    contentEl.createEl("h3", { text: t("modal.trash.heading") });

    const items = this.list();
    if (items.length === 0) {
      contentEl.createDiv({ cls: "tc-trash-empty", text: t("modal.trash.empty") });
      new Setting(contentEl).addButton((b) => b.setButtonText(t("btn.close")).onClick(() => this.close()));
      return;
    }

    const listEl = contentEl.createDiv({ cls: "tc-trash-list" });
    for (const name of items) {
      const row = listEl.createDiv({ cls: "tc-trash-row" });
      row.createSpan({ cls: "tc-trash-name", text: name });

      const restoreBtn = row.createEl("button", { cls: "tc-btn tc-btn-icon tc-btn-ghost" });
      setIcon(restoreBtn, "rotate-ccw");
      restoreBtn.title = t("modal.trash.restoreTooltip");
      restoreBtn.onclick = () => {
        new ConfirmModal(this.app, t("modal.trash.confirm.restore.title"), tf("modal.trash.confirm.restore.body", { name }), async () => {
          await this.onRestore(name);
          this.render();
        }).open();
      };

      const purgeBtn = row.createEl("button", { cls: "tc-btn tc-btn-icon tc-btn-ghost tc-btn-danger" });
      setIcon(purgeBtn, "trash-2");
      purgeBtn.title = t("modal.trash.purgeTooltip");
      purgeBtn.onclick = () => {
        new ConfirmModal(
          this.app,
          t("modal.trash.confirm.purge.title"),
          tf("modal.trash.confirm.purge.body", { name }),
          async () => {
            await this.onPurge(name);
            this.render();
          },
        ).open();
      };
    }

    new Setting(contentEl).addButton((b) => b.setButtonText(t("btn.close")).onClick(() => this.close()));
  }

  onClose(): void { this.contentEl.empty(); }
}

export class ConfirmModal extends Modal {
  constructor(
    app: App,
    private titleText: string,
    private message: string,
    private onConfirm: () => void,
  ) {
    super(app);
  }

  onOpen(): void {
    const { contentEl } = this;
    contentEl.createEl("h3", { text: this.titleText });
    contentEl.createEl("p", { text: this.message });
    new Setting(contentEl)
      .addButton((b) => b.setButtonText(t("btn.cancel")).onClick(() => this.close()))
      .addButton((b) => b.setButtonText(t("btn.confirm")).setWarning().onClick(() => {
        this.onConfirm();
        this.close();
      }));
  }

  onClose(): void { this.contentEl.empty(); }
}
