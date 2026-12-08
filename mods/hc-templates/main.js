import { View, div, svg } from "gpui-kit";
import { h_flex, v_flex, Input, InputState, Editor, EditorState } from "gpui-base";
import { hc, exec, readTextFile, writeTextFile, watchFolder, run, theme, focused, spaces, layout, home, settings, checking, notify } from "herdr";
import {
  parseTemplatesList,
  parseTemplateFile,
  serializeTemplateFile,
  validateTemplateDraft,
  buildRunCommand,
  buildTabNewArgs,
} from "./logic.mjs";

/**
 * @typedef {import("./logic.mjs").TemplateSummary} TemplateSummary
 * @typedef {import("./logic.mjs").TemplateDoc} TemplateDoc
 * @typedef {{ kind: "list", running: string | null }
 *   | { kind: "edit", mode: "create" | "edit", originalName: string | null, expectedRaw: string | null, parseError: string | null, confirmDelete: boolean, saving: boolean, error: string | null }
 * } PanelScreen
 * @typedef {{ name: import("gpui-base").InputState, description: import("gpui-base").InputState, command: import("gpui-base").InputState, body: import("gpui-base").EditorState }} TemplateForm
 */

/** @param {any} node @param {string} id @returns {any} */
const find = (node, id) =>
  node?.id === id ? node : (node?.children ?? []).reduce((/** @type {any} */ hit, /** @type {any} */ child) => hit || find(child, id), null);

const isOpen = () => {
  const root = layout();
  return !find(root, "panel")?.hidden && find(root, "panel-body")?.active === "templates";
};

/** @param {any} _e @param {any} cx */
const stop = (_e, cx) => cx.stop_propagation();

export default class HcTemplates extends View {
  /** @param {any} _props @param {any} cx */
  init(_props, cx) {
    /** @type {PanelScreen} */
    this.screen = { kind: "list", running: null };
    /** @type {TemplateSummary[]} */
    this.templates = [];
    this.loading = false;
    /** @type {string | null} */
    this.loadError = null;
    /** @type {string | null} */
    this.dir = null;
    /** @type {Promise<string> | null} */
    this.dirPromise = null;
    /** @type {{ dir: string, pending: import("herdr").FolderWatch | null } | null} */
    this.watch = null;
    this.watchChecking = false;
    this.open = false;
    this.refreshSeq = 0;
    this.openSeq = 0;
    /** @type {string | null} */
    this.copied = null;
    this.copiedSeq = 0;
    /** @type {import("gpui-base").InputState | null} */
    this.taskInput = null;
    /** @type {TemplateForm | null} */
    this.form = null;
    this.closed = false;

    if (checking()) return;
    this.open = isOpen();
    if (this.open) this.refresh(cx);
    cx.timer.every(300, (/** @type {any} */ cx) => {
      const open = isOpen();
      if (open && !this.open) this.refresh(cx);
      this.open = open;
    });
  }

  releaseTaskInput() {
    this.taskInput?.release();
    this.taskInput = null;
  }

  releaseForm() {
    if (!this.form) return;
    this.form.name.release();
    this.form.description.release();
    this.form.command.release();
    this.form.body.release();
    this.form = null;
  }

  stopWatch() {
    if (!this.watch) return;
    const active = this.watch;
    this.watch = null;
    active.pending?.cancel();
  }

  async close() {
    this.closed = true;
    this.stopWatch();
    this.releaseTaskInput();
    this.releaseForm();
  }

  resolveDir() {
    if (this.dir) return Promise.resolve(this.dir);
    if (!this.dirPromise) {
      const fallback = `${home()}/.config/herdr-core/templates`;
      this.dirPromise = exec("sh", ["-c", 'printf "%s" "${XDG_CONFIG_HOME:-$HOME/.config}/herdr-core/templates"'], { timeout: 5000 })
        .then(r => (r.code === 0 && r.stdout.trim() ? r.stdout.trim() : fallback), () => fallback)
        .then(dir => { this.dir = dir; return dir; });
    }
    return this.dirPromise;
  }

  /** @param {string} dir @param {any} cx */
  ensureWatch(dir, cx) {
    if (this.closed || this.watch?.dir === dir || this.watchChecking) return;
    this.watchChecking = true;
    cx.spawn(async (/** @type {any} */ cx) => {
      try {
        const exists = await exec("test", ["-d", dir], { timeout: 5000 }).then(r => r.code === 0, () => false);
        if (this.closed || !exists || this.watch?.dir === dir) return;
        this.stopWatch();
        /** @type {{ dir: string, pending: import("herdr").FolderWatch | null }} */
        const watch = { dir, pending: null };
        this.watch = watch;
        cx.spawn(async (/** @type {any} */ cx) => {
          try {
            while (!this.closed && this.watch === watch) {
              watch.pending = watchFolder(dir);
              const paths = await watch.pending;
              if (!this.closed && this.watch === watch && paths.length > 0 && isOpen()) {
                this.refresh(cx);
              }
            }
          } catch {
            if (this.watch === watch) this.watch = null;
          }
        });
      } finally {
        this.watchChecking = false;
      }
    });
  }

  /** @param {any} cx */
  refresh(cx) {
    const seq = ++this.refreshSeq;
    this.loading = true;
    this.loadError = null;
    cx.notify();
    cx.spawn(async (/** @type {any} */ cx) => {
      try {
        const [res, dir] = await Promise.all([hc(["templates", "--json"]), this.resolveDir()]);
        if (this.closed || seq !== this.refreshSeq) return;
        if (res.code === 0) {
          this.templates = parseTemplatesList(res.stdout);
          this.loadError = null;
          if (this.screen.kind === "list" && this.screen.running !== null &&
              !this.templates.some(t => t.name === this.screen.running && !t.error)) {
            this.releaseTaskInput();
            this.screen = { kind: "list", running: null };
          }
        } else {
          this.loadError = res.stderr.trim() || "Failed to load hc templates.";
        }
        this.ensureWatch(dir, cx);
      } catch (err) {
        if (this.closed || seq !== this.refreshSeq) return;
        this.loadError = err instanceof Error ? err.message : String(err);
      } finally {
        if (!this.closed && seq === this.refreshSeq) {
          this.loading = false;
          cx.notify();
        }
      }
    });
  }

  /** @param {TemplateDoc} doc */
  createForm(doc) {
    this.releaseForm();
    const t = theme();
    const clearError = (/** @type {any} */ _e, /** @type {any} */ cx) => {
      if (this.screen.kind === "edit" && this.screen.error) {
        this.screen = { ...this.screen, error: null };
        cx.notify();
      }
    };
    const name = InputState.new({ placeholder: "e.g. code-review", value: doc.name });
    const description = InputState.new({ placeholder: "Short description (optional)", value: doc.description });
    const command = InputState.new({ placeholder: "e.g. claude --model sonnet", value: doc.command });
    const body = EditorState.new({
      language: "markdown",
      value: doc.body,
      soft_wrap: true,
      line_numbers: false,
      folding: false,
      syntax: {
        keyword: t.ansi5,
        string: t.ansi2,
        comment: t.dim,
        function: t.ansi4,
        type: t.ansi3,
        number: t.ansi1,
        constant: t.ansi6,
      },
    });
    name.on("change", clearError);
    command.on("change", clearError);
    this.form = { name, description, command, body };
  }

  /** @param {any} cx */
  startCreate(cx) {
    this.openSeq++;
    this.releaseTaskInput();
    this.createForm({ name: "", description: "", command: "", body: "" });
    this.screen = {
      kind: "edit",
      mode: "create",
      originalName: null,
      expectedRaw: null,
      parseError: null,
      confirmDelete: false,
      saving: false,
      error: null,
    };
    this.form.name.focus();
    cx.notify();
  }

  /** @param {TemplateSummary} template @param {any} cx */
  startEdit(template, cx) {
    const seq = ++this.openSeq;
    cx.spawn(async (/** @type {any} */ cx) => {
      try {
        const dir = await this.resolveDir();
        const raw = await readTextFile(`${dir}/${template.name}.md`);
        if (this.closed || seq !== this.openSeq) return;
        if (raw === null) {
          notify({ title: "Template not found", body: `${template.name}.md no longer exists.`, level: "warning" });
          this.refresh(cx);
          return;
        }
        const { doc, parseError } = parseTemplateFile(template.name, raw);
        this.releaseTaskInput();
        this.createForm(doc);
        this.screen = {
          kind: "edit",
          mode: "edit",
          originalName: template.name,
          expectedRaw: raw,
          parseError,
          confirmDelete: false,
          saving: false,
          error: null,
        };
        cx.notify();
      } catch (err) {
        if (this.closed || seq !== this.openSeq) return;
        notify({ title: "Failed to open template", body: err instanceof Error ? err.message : String(err), level: "error" });
      }
    });
  }

  /** @param {any} cx */
  backToList(cx) {
    if (this.screen.kind === "edit" && this.screen.saving) return;
    this.openSeq++;
    this.releaseForm();
    this.screen = { kind: "list", running: null };
    cx.notify();
  }

  /** @param {string} name @param {any} cx */
  toggleRun(name, cx) {
    if (this.screen.kind !== "list") return;
    if (this.screen.running === name) {
      this.closeRunBar(cx);
      return;
    }
    this.releaseTaskInput();
    this.screen = { kind: "list", running: name };
    this.taskInput = InputState.new({ placeholder: "Initial task (optional, Enter to run)" });
    this.taskInput.on("submit", (_e, cx) => this.launchTemplate(name, cx));
    this.taskInput.focus();
    cx.notify();
  }

  /** @param {any} cx */
  closeRunBar(cx) {
    this.releaseTaskInput();
    if (this.screen.kind === "list") {
      this.screen = { kind: "list", running: null };
    }
    cx.notify();
  }

  /** @param {string} name @param {any} cx */
  launchTemplate(name, cx) {
    const task = this.screen.kind === "list" && this.screen.running === name ? this.taskInput?.value() ?? "" : "";
    const activeSpace = spaces().find(s => s.active) ?? null;
    run("tab.new", buildTabNewArgs(name, task, focused(), activeSpace));
    this.closeRunBar(cx);
  }

  /** @param {string} name @param {any} cx */
  copyCommand(name, cx) {
    const task = this.screen.kind === "list" && this.screen.running === name ? this.taskInput?.value() ?? "" : "";
    cx.write_to_clipboard(buildRunCommand(name, task));
    this.copied = name;
    const seq = ++this.copiedSeq;
    cx.notify();
    cx.timer.after(1500, (/** @type {any} */ cx) => {
      if (this.copiedSeq === seq) {
        this.copied = null;
        cx.notify();
      }
    });
  }

  /** @param {any} cx */
  save(cx) {
    if (this.screen.kind !== "edit" || this.screen.saving || !this.form) return;
    const draft = {
      name: this.form.name.value(),
      description: this.form.description.value(),
      command: this.form.command.value(),
      body: this.form.body.value(),
    };
    const result = validateTemplateDraft(draft, this.templates.map(t => t.name), this.screen.originalName);
    if (!result.ok) {
      this.screen = { ...this.screen, error: result.error, confirmDelete: false };
      cx.notify();
      return;
    }

    const { mode, originalName, expectedRaw } = this.screen;
    const doc = result.doc;
    this.screen = { ...this.screen, saving: true, error: null, confirmDelete: false };
    cx.notify();

    cx.spawn(async (/** @type {any} */ cx) => {
      try {
        const dir = await this.resolveDir();
        const mk = await exec("mkdir", ["-p", dir], { timeout: 5000 });
        if (mk.code !== 0) throw new Error(mk.stderr.trim() || "Failed to create templates directory.");

        const serialized = serializeTemplateFile(doc);
        const targetPath = `${dir}/${doc.name}.md`;
        const renamed = mode === "edit" && originalName !== null && originalName !== doc.name;
        const expected = mode === "create" || renamed ? null : expectedRaw;
        await writeTextFile(targetPath, serialized, expected);

        if (renamed) {
          const oldPath = `${dir}/${originalName}.md`;
          const rm = await exec("rm", ["--", oldPath], { timeout: 5000 });
          if (rm.code !== 0) {
            notify({ title: "Renamed with warning", body: `Saved ${doc.name}.md, but failed to remove ${originalName}.md.`, level: "warning" });
          }
        }
        if (this.closed) return;
        this.releaseForm();
        this.screen = { kind: "list", running: null };
        this.refresh(cx);
        cx.notify();
      } catch (err) {
        if (this.closed || this.screen.kind !== "edit") return;
        const message = err instanceof Error ? err.message : String(err);
        this.screen = { ...this.screen, saving: false, error: message || "Failed to save template." };
        cx.notify();
      }
    });
  }

  /** @param {any} cx */
  deleteTemplate(cx) {
    if (this.screen.kind !== "edit" || this.screen.mode !== "edit" || !this.screen.originalName || this.screen.saving) return;
    const name = this.screen.originalName;
    this.screen = { ...this.screen, saving: true, error: null };
    cx.notify();

    cx.spawn(async (/** @type {any} */ cx) => {
      try {
        const dir = await this.resolveDir();
        const rm = await exec("rm", ["--", `${dir}/${name}.md`], { timeout: 5000 });
        if (rm.code !== 0) throw new Error(rm.stderr.trim() || "Failed to delete template.");
        if (this.closed) return;
        this.releaseForm();
        this.screen = { kind: "list", running: null };
        this.refresh(cx);
        cx.notify();
      } catch (err) {
        if (this.closed || this.screen.kind !== "edit") return;
        const message = err instanceof Error ? err.message : String(err);
        this.screen = { ...this.screen, saving: false, confirmDelete: false, error: message || "Failed to delete template." };
        cx.notify();
      }
    });
  }

  /** @param {Record<string, string>} t */
  renderList(t) {
    const runningName = this.screen.kind === "list" ? this.screen.running : null;

    /** @param {TemplateSummary} item */
    const card = item => {
      const isRunning = runningName === item.name;
      const isCopied = this.copied === item.name;
      const hasError = Boolean(item.error);

      return v_flex().id(`tpl-${item.name}`).flex_none().rounded(9).border_1()
        .border_color(isRunning ? t.accent : t.border).overflow_hidden()
        .child(h_flex().id(`tpl-row-${item.name}`).px(12).py(10).gap(10).items_center().cursor_pointer()
          .hover(s => s.bg(t.hover))
          .on_click((_e, cx) => this.startEdit(item, cx))
          .child(v_flex().flex_1().min_w(0).gap(3)
            .child(div().truncate().text_size(13.5).font_semibold().text_color(t.foreground).child(item.name))
            .when(Boolean(item.command), el => el.child(div().truncate().text_size(11.5).text_color(t.accent).child(item.command)))
            .when(Boolean(item.description), el => el.child(div().truncate().text_size(11.5).text_color(t.muted).child(item.description)))
            .when(hasError, el => el.child(div().truncate().text_size(11.5).text_color(t.blocked).child(item.error))))
          .child(h_flex().flex_none().gap(4).items_center()
            .child(div().id(`tpl-play-${item.name}`).size(28).flex_none().flex().items_center().justify_center().rounded(7)
              .on_mouse_down("left", stop)
              .when(hasError, el => el.opacity(0.35).text_color(t.dim).on_click(stop))
              .when(!hasError, el => el.cursor_pointer()
                .bg(isRunning ? t.selected : t.background)
                .text_color(isRunning ? t.accent : t.muted)
                .hover(s => s.bg(t.hover).text_color(t.foreground))
                .on_click((_e, cx) => { cx.stop_propagation(); this.toggleRun(item.name, cx); }))
              .child(svg("mods/hc-templates/play.svg").size(14)))
            .child(div().id(`tpl-copy-${item.name}`).size(28).flex_none().flex().items_center().justify_center().rounded(7)
              .cursor_pointer().text_color(isCopied ? t.accent : t.muted)
              .hover(s => s.bg(t.hover).text_color(t.foreground))
              .on_mouse_down("left", stop)
              .on_click((_e, cx) => { cx.stop_propagation(); this.copyCommand(item.name, cx); })
              .child(svg(isCopied ? "mods/hc-templates/check.svg" : "mods/hc-templates/copy.svg").size(14)))))
        .when(isRunning && Boolean(this.taskInput), el => el.child(
          h_flex().px(10).py(8).gap(6).items_center().border_t(1).border_color(t.border).bg(t.raised)
            .on_mouse_down("left", stop)
            .child(h_flex().flex_1().min_w(0).h(30).px(8).items_center().rounded(6).border_1().border_color(t.accent).bg(t.background)
              .child(Input.new(this.taskInput).flex_1().h_full().text_size(12).text_color(t.foreground)))
            .child(div().id(`tpl-launch-${item.name}`).h(30).px(10).flex_none().flex().items_center().justify_center()
              .rounded(6).bg(t.accent).text_color(t.accent_foreground ?? t.background).text_size(12).font_medium().cursor_pointer()
              .on_mouse_down("left", stop)
              .on_click((_e, cx) => { cx.stop_propagation(); this.launchTemplate(item.name, cx); })
              .child("Run"))
        ));
    };

    return v_flex().size_full().min_h(0)
      .child(h_flex().h(42).flex_none().px(14).gap(6).items_center().border_b(1).border_color(t.border)
        .child(div().flex_1().font_semibold().child("Templates"))
        .child(div().id("templates-refresh").size(28).flex_none().flex().items_center().justify_center().rounded(7)
          .cursor_pointer().text_color(t.muted).hover(s => s.bg(t.hover).text_color(t.foreground))
          .on_click((_e, cx) => this.refresh(cx))
          .child(svg("mods/hc-templates/refresh.svg").size(15).when(this.loading, el => el.spin(900))))
        .child(h_flex().id("templates-new").h(28).px(9).gap(5).flex_none().items_center().rounded(7)
          .cursor_pointer().border_1().border_color(t.border).bg(t.raised).text_color(t.foreground).text_size(12).font_medium()
          .hover(s => s.bg(t.hover).border_color(t.accent))
          .on_click((_e, cx) => this.startCreate(cx))
          .child(svg("mods/hc-templates/plus.svg").size(13))
          .child("New")))
      .child(v_flex().id("hc-templates-list").flex_1().min_h(0).overflow_y_scrollbar().p(12).gap(8)
        .when(Boolean(this.loadError), el => el.child(
          div().p(10).rounded(8).border_1().border_color(t.blocked).text_size(12).text_color(t.blocked).child(this.loadError)
        ))
        .when(!this.loading && !this.templates.length && !this.loadError, el => el.child(
          v_flex().p(16).gap(10).items_center().rounded(9).border_1().border_color(t.border).bg(t.raised)
            .child(div().font_semibold().text_color(t.foreground).child("No templates yet"))
            .child(div().text_size(11.5).text_color(t.muted).child("~/.config/herdr-core/templates/*.md"))
            .child(h_flex().id("templates-empty-new").h(30).px(12).gap(6).items_center().rounded(7)
              .cursor_pointer().bg(t.accent).text_color(t.accent_foreground ?? t.background).text_size(12).font_medium()
              .on_click((_e, cx) => this.startCreate(cx))
              .child(svg("mods/hc-templates/plus.svg").size(13))
              .child("New template"))
        ))
        .children(this.templates.map(card)));
  }

  /** @param {Record<string, string>} t */
  renderEdit(t) {
    if (this.screen.kind !== "edit" || !this.form) return div();
    const screen = this.screen;
    const cfg = settings();
    const fontFamily = typeof cfg.font_family === "string" ? cfg.font_family : null;
    const fontSize = typeof cfg.font_size === "number" ? cfg.font_size : 12.5;

    /** @param {string} label @param {import("gpui-base").InputState} state */
    const field = (label, state) => v_flex().flex_none().gap(4)
      .child(div().text_size(11.5).font_medium().text_color(t.muted).child(label))
      .child(h_flex().h(34).px(10).items_center().rounded(7).border_1().border_color(t.border).bg(t.raised)
        .child(Input.new(state).flex_1().h_full().text_size(12.5).text_color(t.foreground)));

    let editor = Editor.new(this.form.body).text_size(fontSize).flex_1().min_h(0);
    if (fontFamily) editor = editor.font_family(fontFamily);

    return v_flex().size_full().min_h(0)
      .child(h_flex().h(42).flex_none().px(14).gap(8).items_center().border_b(1).border_color(t.border)
        .child(div().id("templates-back").size(28).flex_none().flex().items_center().justify_center().rounded(7)
          .cursor_pointer().text_color(t.muted).hover(s => s.bg(t.hover).text_color(t.foreground))
          .on_click((_e, cx) => this.backToList(cx))
          .child(svg("mods/hc-templates/back.svg").size(15)))
        .child(div().flex_1().truncate().font_semibold().child(screen.mode === "create" ? "New template" : "Edit template"))
        .child(div().id("templates-save").h(28).px(11).flex_none().flex().items_center().justify_center().rounded(7)
          .bg(t.accent).text_color(t.accent_foreground ?? t.background).text_size(12).font_medium()
          .when(screen.saving, el => el.opacity(0.6))
          .when(!screen.saving, el => el.cursor_pointer().on_click((_e, cx) => this.save(cx)))
          .child(screen.saving ? "Saving…" : "Save")))
      .child(v_flex().id("hc-templates-edit").flex_1().min_h(0).p(12).gap(10)
        .when(Boolean(screen.parseError), el => el.child(
          div().flex_none().p(10).rounded(8).border_1().border_color(t.blocked).text_size(12).text_color(t.blocked).child(screen.parseError)
        ))
        .when(Boolean(screen.error), el => el.child(
          div().flex_none().p(10).rounded(8).border_1().border_color(t.blocked).text_size(12).text_color(t.blocked).child(screen.error)
        ))
        .child(field("Name", this.form.name))
        .child(field("Description", this.form.description))
        .child(field("Command", this.form.command))
        .child(v_flex().flex_1().min_h(120).gap(4)
          .child(div().flex_none().text_size(11.5).font_medium().text_color(t.muted).child("Body"))
          .child(v_flex().flex_1().min_h(0).rounded(7).border_1().border_color(t.border).bg(t.raised).overflow_hidden()
            .child(editor)))
        .when(screen.mode === "edit", el => el.child(
          h_flex().flex_none().pt(10).gap(8).items_center().border_t(1).border_color(t.border)
            .when(!screen.confirmDelete, el => el.child(
              h_flex().id("templates-delete").h(30).px(10).gap(6).items_center().rounded(7)
                .border_1().border_color(t.border).text_color(t.blocked).text_size(12).font_medium()
                .when(!screen.saving, el => el.cursor_pointer().hover(s => s.bg(t.hover).border_color(t.blocked))
                  .on_click((_e, cx) => {
                    if (this.screen.kind === "edit") {
                      this.screen = { ...this.screen, confirmDelete: true };
                      cx.notify();
                    }
                  }))
                .child(svg("mods/hc-templates/trash.svg").size(14))
                .child("Delete")
            ))
            .when(screen.confirmDelete, el => el
              .child(div().flex_1().text_size(12).text_color(t.blocked).child("Delete this template?"))
              .child(div().id("templates-delete-cancel").h(30).px(10).flex().items_center().justify_center().rounded(7)
                .border_1().border_color(t.border).text_color(t.muted).text_size(12).cursor_pointer()
                .hover(s => s.bg(t.hover).text_color(t.foreground))
                .on_click((_e, cx) => {
                  if (this.screen.kind === "edit") {
                    this.screen = { ...this.screen, confirmDelete: false };
                    cx.notify();
                  }
                })
                .child("Cancel"))
              .child(div().id("templates-delete-confirm").h(30).px(10).flex().items_center().justify_center().rounded(7)
                .bg(t.blocked).text_color(t.background).text_size(12).font_medium()
                .when(screen.saving, el => el.opacity(0.6))
                .when(!screen.saving, el => el.cursor_pointer().on_click((_e, cx) => this.deleteTemplate(cx)))
                .child("Confirm delete")))
        )));
  }

  render() {
    const t = theme();
    return v_flex().id("hc-templates").size_full().min_h(0).rounded(10).overflow_hidden()
      .bg(t.background).border_1().border_color(t.border).text_color(t.foreground).text_size(13)
      .on_key_down((e, cx) => {
        if (e.keystroke === "cmd-s" && this.screen.kind === "edit") {
          this.save(cx);
          cx.stop_propagation();
          return;
        }
        if (e.key !== "escape") return;
        if (this.screen.kind === "list" && this.screen.running !== null) {
          this.closeRunBar(cx);
          cx.stop_propagation();
        } else if (this.screen.kind === "edit" && this.screen.confirmDelete) {
          this.screen = { ...this.screen, confirmDelete: false };
          cx.stop_propagation();
          cx.notify();
        }
      })
      .child(this.screen.kind === "edit" ? this.renderEdit(t) : this.renderList(t));
  }
}
