import { View, div, image, svg } from "gpui-kit";
import { v_flex, h_flex, InputState, Input, ScrollHandle } from "gpui-base";
import { agents, spaces, shared, run, theme, props, closeOverlay } from "herdr";

const rank = { blocked: 4, done: 3, working: 2, idle: 1 };

export function rows(list, allSpaces, sort, query) {
  const local = new Set(allSpaces.filter(s => s.machine === null).map(s => s.id));
  const words = query.toLocaleLowerCase().trim().split(/\s+/).filter(Boolean);
  // ponytail: priority ties use seq; sidebar's private state-change timestamps are not exposed.
  return list.filter(a => local.has(a.space)).sort((a, b) =>
    Number(b.pinned) - Number(a.pinned) ||
    (sort === "grouped" ? 0 : (rank[b.status] ?? 0) - (rank[a.status] ?? 0) || b.seq - a.seq)
  ).filter(a => words.every(word => [a.program?.name, a.app, a.space_name, a.tab_name, a.title].some(s => (s ?? "").toLocaleLowerCase().includes(word))));
}

export function groups(list) {
  const spaces = new Map();
  for (const agent of list) {
    if (!spaces.has(agent.space)) spaces.set(agent.space, { name: agent.space_name, tabs: new Map() });
    const tabs = spaces.get(agent.space).tabs;
    if (!tabs.has(agent.tab)) tabs.set(agent.tab, { name: agent.tab_name, agents: [] });
    tabs.get(agent.tab).agents.push(agent);
  }
  return [...spaces.values()].map(space => ({ ...space, tabs: [...space.tabs.values()] }));
}

export default class AgentSwitcher extends View {
  init(_props, cx) {
    this.query = "";
    this.selected = null;
    this.scroll = ScrollHandle.new();
    this.input = InputState.new({ placeholder: "Search agents, spaces, or tabs…" });
    this.input.on("change", (_e, cx) => { this.query = this.input.value(); this.selected = null; this.error = null; this.scroll.scroll_to_item(0); cx.notify(); });
    this.input.on("submit", (_e, cx) => this.go(this.current(), cx));
    this.input.focus();
    cx.timer.after(600, () => this.input.focus());
  }

  list() { return groups(rows(agents(), spaces(), shared("agents.sort"), this.query)).flatMap(space => space.tabs.flatMap(tab => tab.agents)); }
  current() { const list = this.list(); return list.find(a => a.address === this.selected) ?? list[0]; }
  close() { closeOverlay(props().overlay); }

  go(agent, cx) {
    if (!agent) return;
    if (!this.list().some(a => a.address === agent.address)) {
      this.error = "Agent is no longer available.";
      cx.notify();
      return;
    }
    this.close();
    run("agent.focus", { terminal: agent.address });
  }

  render() {
    const t = theme();
    const list = this.list();
    const selected = this.current();
    const grouped = groups(list);
    let index = 0;
    let selectedIndex = 0;
    let revealIndex = 0;
    for (const space of grouped) {
      const spaceIndex = index++;
      for (const [tabNumber, tab] of space.tabs.entries()) {
        const tabIndex = index++;
        for (const [agentNumber, agent] of tab.agents.entries()) {
          if (agent.address === selected?.address) {
            selectedIndex = index;
            revealIndex = agentNumber === 0 ? (tabNumber === 0 ? spaceIndex : tabIndex) : index;
          }
          index++;
        }
      }
    }
    const selectionPosition = `${selected?.address ?? ""}:${selectedIndex}`;
    if (selected && this.selectionPosition !== selectionPosition) {
      this.scroll.scroll_to_item(this.lastIndex == null || selectedIndex < this.lastIndex ? revealIndex : selectedIndex);
      this.selectionPosition = selectionPosition;
      this.lastIndex = selectedIndex;
    }
    return v_flex().id("agent-switcher").w_full().h_full().min_h(0).p(20).gap(12).bg(t.popover).text_size(13)
      .on_key_down((e, cx) => {
        if (e.key === "escape") { this.close(); cx.stop_propagation(); return; }
        if ((e.key !== "up" && e.key !== "down") || !list.length) return;
        const i = list.findIndex(a => a.address === selected?.address);
        this.selected = list[(i + (e.key === "down" ? 1 : list.length - 1)) % list.length].address;
        cx.stop_propagation(); cx.notify();
      })
      .child(h_flex().items_center().child(div().flex_1().text_size(16).font_semibold().text_color(t.foreground).child("Switch agent"))
        .child(div().id("close").px(7).py(3).rounded(5).border_1().border_color(t.border).text_size(11).cursor_pointer().text_color(t.muted).on_click(() => this.close()).child("Esc")))
      .child(h_flex().h(40).flex_none().px(12).items_center().rounded(8).border_1().border_color(t.accent).bg(t.background)
        .child(Input.new(this.input).flex_1().h_full().text_color(t.foreground)))
      .when(Boolean(this.error), el => el.child(div().text_color(t.blocked).child(this.error)))
      .child(v_flex().id("agent-list").flex_1().min_h(0).overflow_y_scrollbar().track_scroll(this.scroll)
        .when(!list.length, el => el.child(div().p(10).text_color(t.dim).child("No matching agents")))
        .children(grouped.flatMap((space, si) => [
          div().id(`space-${si}`).px(8).pt(14).pb(6).text_size(12).font_semibold().text_color(t.foreground).child(space.name),
          ...space.tabs.flatMap((tab, ti) => [
            div().id(`tab-${si}-${ti}`).pl(16).pt(6).pb(4).text_size(12).font_medium().text_color(t.muted).child(`Tab ${tab.name}`),
            ...tab.agents.map(a => h_flex().id(`agent-${a.address}`).h(50).flex_none().ml(16).px(12).gap(10).items_center().rounded(8)
          .cursor_pointer().when(a.address === selected?.address, el => el.bg(t.selected)).hover(el => el.bg(t.hover))
          .on_click((_e, cx) => this.go(a, cx))
          .child(div().w(20).flex_none().when(Boolean(a.program?.icon), el => el.child(a.program.tint ? svg(a.program.icon).size(18).text_color(t.foreground) : image(a.program.icon).w(18).h(18))))
          .child(v_flex().flex_1().min_w(0).gap(3)
            .child(div().truncate().text_color(t.foreground).child(a.title || a.program?.name || a.app || "Agent"))
            .child(div().truncate().text_size(11).text_color(t.muted).child(`${a.title ? (a.program?.name ?? a.app ?? "Agent") : ""}${a.focused ? (a.title ? "  ·  Current" : "Current") : ""}`)))
          .child(h_flex().flex_none().gap(5).items_center().text_size(11).text_color(t[a.status] ?? t.muted)
            .child(div().child(({ idle: "○", working: "◐", done: "✓", blocked: "!" })[a.status] ?? "·")).child(a.status ?? "unknown")))
          ])
        ])))
      .child(h_flex().px(8).pt(6).border_t(1).border_color(t.border).text_size(11).text_color(t.dim)
        .child(div().flex_1().child(`${list.length} agent${list.length === 1 ? "" : "s"}`))
        .child("↑↓ 이동   ↵ 열기   esc 닫기"));
  }
}
