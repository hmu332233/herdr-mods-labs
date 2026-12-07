import { View, div } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { closeOverlay, exec, focused, hc, layout, nextCommand, panes, props, run, theme } from "herdr";

// Edit these two things to make the example yours. Only repeatable actions
// start a timer: the first key after Ctrl+B can take as long as you like.
const REPEAT_MS = 500;

function focusPaneByStep(step) {
  const cur = focused();
  if (!cur?.tab) return;
  const list = panes().filter((p) => p.tab === cur.tab);
  if (list.length === 0) return;
  const idx = list.findIndex((p) => p.pane === cur.pane || p.focused);
  if (list.length === 1 && idx === 0) return;
  const next = idx < 0
    ? (step > 0 ? 0 : list.length - 1)
    : (idx + step + list.length) % list.length;
  run("pane.focus", { pane: list[next].pane });
}

export function hasVisibleSpaceTree(node) {
  if (!node || typeof node !== "object" || node.hidden) return false;
  if (node.content?.mod === "space-tree") return true;
  return Array.isArray(node.children) && node.children.some(hasVisibleSpaceTree);
}

function stepSidebar(direction) {
  if (hasVisibleSpaceTree(layout())) {
    run(`space-tree.${direction}`);
    return;
  }
  run(`space.${direction}`);
}

const BINDINGS = [
  ["n", "New space", "space.new"],
  ["t", "New tab", "tab.new"],
  ["v", "Split right", "pane.split", { direction: "right" }],
  ["-", "Split down", "pane.split", { direction: "down" }],
  ["x", "Close pane", "pane.close"],
  ["h", "Focus left", "pane.go", { direction: "left" }, true],
  ["j", "Focus down", "pane.go", { direction: "down" }, true],
  ["k", "Focus up", "pane.go", { direction: "up" }, true],
  ["l", "Focus right", "pane.go", { direction: "right" }, true],
  ["left", "Previous pane", () => focusPaneByStep(-1), {}, true],
  ["right", "Next pane", () => focusPaneByStep(1), {}, true],
  ["up", "Previous sidebar item", () => stepSidebar("prev"), {}, true],
  ["down", "Next sidebar item", () => stepSidebar("next"), {}, true],
  ["z", "Zoom pane", "pane.zoom"],
  ["b", "Toggle sidebar", "layout.toggle", { id: "sidebar" }],
  // command 자리에 함수를 넣으면 앱 명령 대신 그 함수를 실행
  ["o", "Open in Zed", () => exec("zed", [focused()?.cwd ?? "."])],
  ["p", "Copy terminal ID", () => exec("sh", ["-c", 'printf "%s" "$1" | pbcopy', "sh", focused()?.terminal ?? ""])],
  ["r", "Restart agent", "mod.open", { name: "agent-restart" }],
  ["u", "Switch agent", "mod.open", { name: "agent-switcher" }],
];

function forwardKey(e, key) {
  if (["enter", "tab", "backspace", "left", "right", "up", "down", "space"].includes(e.key)) return e.key;
  if (key === " ") return "space";
  if (/^[A-Z]$/.test(key)) return `shift+${key.toLowerCase()}`;
  if (key.length === 1 && "abcdefghijklmnopqrstuvwxyz0123456789`\\[],=-.';/".includes(key)) return key === "\\" ? "backslash" : key;
  return null;
}

export default class TmuxPrefix extends View {
  init(_props, cx) {
    this.handle = cx.focus_handle();
    this.handle.focus();
    this.repeat = false;
    this.generation = 0;
    this.all = false;
    // The mod-specific key binding beats the global opener while we're open.
    cx.spawn(async (cx) => {
      for (;;) {
        await nextCommand();
        this.dismiss();
      }
    });
  }

  dismiss() {
    closeOverlay(props().overlay);
  }

  send(key, cx) {
    this.generation++;
    const terminal = focused()?.terminal;
    if (!terminal) return this.dismiss();
    // hc starts its subprocess at the call, before closing cancels this view's tasks.
    const pending = hc(["keys", terminal, key]);
    cx.spawn(async () => {
      const result = await pending;
      if (result.code !== 0) console.log(`tmux-prefix: ${result.stderr}`);
    });
    this.dismiss();
  }

  sendPrefix(cx) {
    this.send("ctrl+b", cx);
  }

  key(e, cx) {
    cx.stop_propagation();
    const m = e.modifiers;
    if (e.key === "escape") return this.dismiss();
    if (m.control && e.key === "q") return this.dismiss();
    const plain = !m.control && !m.alt && !m.platform;
    // 한글 입력 상태면 key_char가 "ㅠ" 같은 한글이라, ASCII가 아닐 땐 물리 키(e.key)로 판단
    const ascii = e.key_char && /^[\x20-\x7e]$/.test(e.key_char) ? e.key_char : null;
    const key = plain ? (ascii ?? (m.shift && e.key.length === 1 ? e.key.toUpperCase() : e.key)) : e.key;
    if (plain && key === "?") {
      this.all = !this.all;
      this.repeat = false;
      this.generation++;
      cx.notify();
      return;
    }
    const binding = plain && BINDINGS.find((b) => b[0] === key);
    if (!binding) {
      const forwarded = this.repeat && plain && forwardKey(e, key);
      if (forwarded) return this.send(forwarded, cx);
      return this.dismiss();
    }
    const [, , command, args = {}, repeatable = false] = binding;
    if (!repeatable) this.dismiss();
    if (typeof command === "function") command(); else run(command, args);
    if (repeatable) {
      this.repeat = true;
      const generation = ++this.generation;
      cx.timer.after(REPEAT_MS, () => {
        if (this.generation === generation) this.dismiss();
      });
      cx.notify();
    }
  }

  render() {
    const t = theme();
    const rows = BINDINGS;
    return v_flex().id("tmux-prefix").track_focus(this.handle)
      .on_key_down((e, cx) => this.key(e, cx))
      .p(14).gap(8).bg(t.popover).text_color(t.foreground).text_size(12)
      .child(h_flex().justify_between().child(div().font_semibold().child(this.repeat ? `Repeat · ${REPEAT_MS} ms` : "Ctrl+Q · waiting for a key"))
        .child(div().text_color(t.muted).child("Esc / ^Q cancel")))
      .child(v_flex().h(400).min_h(0).overflow_y_scrollbar().children(rows.map(([key, label, command, , repeatable]) =>
        h_flex().h(20).flex_none().items_center().gap(12).child(div().w(40).text_color(t.accent).child(key))
          .child(div().flex_1().child(label)).child(div().text_color(t.dim).child([typeof command === "function" ? "fn" : "", repeatable ? "repeat" : ""].filter(Boolean).join(" · "))))))
      .child(div().text_color(t.muted).child("↑↓ sidebar · ←→ cycle · hjkl focus"));
  }
}
