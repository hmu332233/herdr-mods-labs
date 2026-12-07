// A pane's header, for layouts that frame their panes:
//   { "tab": "active", "pane": { "header": { "content": { "mod": "pane-cwd" } } } }
// Left to right: program icon, pane label, space name, folder, agent status,
// and on hover the split / zoom / close buttons. Props from the app: { pane, terminal }.
// Clicking the header focuses the pane; clicking the folder copies its full path
// and shows "Copied ✓" in its place for a second.

import { View, div, svg, image } from "gpui-kit";
import { h_flex } from "gpui-base";
import { panes, spaces, props, run, theme, home, layout } from "herdr";

// The header config of the first visible tab frame, following a stack's active child.
function paneFrame(node) {
  if (!node || node.hidden) return null;
  if (node.content?.tab && node.content.pane) return node.content.pane;
  let children = node.children ?? [];
  if (node.type === "stack") {
    const visible = children.filter(child => !child.hidden);
    children = [visible.find(child => child.id === node.active) ?? visible[0]];
  }
  for (const child of children) {
    const frame = paneFrame(child);
    if (frame) return frame;
  }
  return null;
}

// A renamed pane shows its name; agents and shells their program; anything else its title.
function label(p) {
  if (p.name) return p.name;
  if (p.program?.agent || p.program?.shell) return p.program.name;
  return p.title || p.program?.name || "shell";
}

function spaceName(p) {
  return spaces().find(s => s.tabs.some(tab => tab.id === p.tab))?.name;
}

function shortPath(cwd) {
  const h = home();
  if (cwd === h) return "~";
  return cwd.startsWith(h + "/") ? "~" + cwd.slice(h.length) : cwd;
}

function programIcon(program, color) {
  if (!program?.icon) return null;
  return program.tint
    ? svg(program.icon).size(14).flex_none().text_color(color)
    : image(program.icon).w(14).h(14).flex_none();
}

function chip(text, bg, color) {
  return div().flex_none().h(18).px(6).flex().items_center().rounded(5).bg(bg).text_color(color).child(text);
}

function statusMark(status, t) {
  if (status === "working") return svg("mods/workspace-chrome/spinner.svg").size(12).flex_none().text_color(t.working).spin(900);
  if (status === "blocked") return chip("Needs you", t.blocked + "26", t.blocked).text_size(10.5).font_semibold();
  if (status === "done") return div().size(7).flex_none().rounded(4).bg(t.done);
  return null;
}

function button(t, id, icon, command, args) {
  return div()
    .id(id)
    .p(3)
    .rounded(4)
    .text_color(t.dim)
    .hover(s => s.bg(t.hover).text_color(t.foreground))
    .on_click((_e, cx) => { cx.stop_propagation(); run(command, args); })
    .child(svg(`mods/pane-cwd/${icon}.svg`).size(14));
}

export default class Pane extends View {
  init() { this.hovered = false; this.copied = false; }

  copyPath(p, cx) {
    cx.write_to_clipboard(p.cwd);
    this.copied = true;
    this.copyTimer?.cancel?.();
    this.copyTimer = cx.timer.after(1000, cx => { this.copied = false; cx.notify(); });
    cx.notify();
    run("pane.focus", { pane: p.pane });
  }

  folder(p, t) {
    return div().flex_1().min_w(0).child(div()
      .id(`ph-cwd-${p.pane}`)
      .max_w_full()
      .truncate()
      .text_color(this.copied ? t.done : t.dim)
      .when(Boolean(p.cwd), el => el
        .cursor_pointer()
        .hover(s => s.text_color(t.foreground))
        .on_click((_e, cx) => { cx.stop_propagation(); this.copyPath(p, cx); }))
      .child(this.copied ? "Copied ✓" : p.cwd ? shortPath(p.cwd) : ""));
  }

  render() {
    const p = panes().find(p => p.pane === props()?.pane);
    if (!p) return div();
    const t = theme();
    const pane = p.pane;
    const active = Boolean(p.focused);
    const icon = programIcon(p.program, active ? t.accent : t.dim);
    const space = spaceName(p);
    const status = statusMark(p.status, t);
    const bottom = paneFrame(layout())?.header?.position === "bottom";

    return h_flex()
      .id(`pane-head-${pane}`)
      .size_full()
      .px(10)
      .gap(8)
      .items_center()
      .bg(active ? t.selected : t.background)
      .when(bottom, el => el.border_t(active ? 2 : 1))
      .when(!bottom, el => el.border_b(active ? 2 : 1))
      .border_color(active ? t.accent : t.border)
      .text_size(12)
      .on_hover((hovered, cx) => { this.hovered = hovered; cx.notify(); })
      .on_click(() => run("pane.focus", { pane }))
      .when(Boolean(icon), el => el.child(icon))
      .child(div().flex_none().max_w(260).truncate()
        .when(active, el => el.font_semibold())
        .when(!active, el => el.font_medium())
        .text_color(active ? t.foreground : t.muted).child(label(p)))
      .when(Boolean(space), el => el.child(chip(space, t.hover, active ? t.foreground : t.muted).max_w(160).truncate().text_size(11)))
      .child(this.folder(p, t))
      .when(Boolean(status), el => el.child(status))
      .when(this.hovered, el => el
        .child(button(t, `ph-r-${pane}`, "split-right", "pane.split", { direction: "right", pane }))
        .child(button(t, `ph-d-${pane}`, "split-down", "pane.split", { direction: "down", pane }))
        .child(button(t, `ph-z-${pane}`, p.zoomed ? "unzoom" : "zoom", "pane.zoom", { pane }))
        .child(button(t, `ph-x-${pane}`, "close", "pane.close", { pane })));
  }
}
