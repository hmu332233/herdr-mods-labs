import { View, div, image, svg } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { spaces, agents, panes, terminals, shared, run, theme, exec, checking, setAgentOrder, openOverlay } from "herdr";

const SPACE_PALETTE = ["ansi4", "ansi2", "ansi5", "ansi3", "ansi6", "ansi1"];

export function spaceCwd(space, allPanes) {
  const tabs = space?.tabs;
  if (tabs?.length && allPanes?.length) {
    const tabSet = new Set(tabs.map(t => (typeof t === "string" ? t : t?.id)).filter(Boolean));
    for (const p of allPanes) {
      if (tabSet.has(p.tab) && p.cwd) return p.cwd;
    }
  }
  return space?.folder || "";
}

function gitKey(space, cwd) {
  return cwd ? `${space?.machine ?? ""}:${cwd}` : null;
}

export function parseRepoInfo(stdout) {
  if (typeof stdout !== "string") return null;
  const raw = stdout.trim();
  if (!raw || /[\r\n]/.test(raw)) return null;
  const repoKey = raw.replace(/\/+$/, "");
  if (!repoKey) return null;
  const isDotGit = repoKey.endsWith("/.git");
  const target = isDotGit ? repoKey.slice(0, -5) : repoKey;
  const base = target.slice(target.lastIndexOf("/") + 1);
  const repoName = isDotGit ? base : base.replace(/\.git$/, "");
  if (!repoName) return null;
  return { repoKey, repoName };
}

export function buildGroupedSpaces(allSpaces, allAgents, allPanes, allTerminals = [], gitMap = null) {
  const spaceList = allSpaces ?? [];

  const paneAddresses = new Set();
  const agentsBySpace = new Map();
  for (const a of allAgents ?? []) {
    if (a.address) paneAddresses.add(a.address);
    const list = agentsBySpace.get(a.space) ?? [];
    list.push(a);
    agentsBySpace.set(a.space, list);
  }
  for (const p of allPanes ?? []) {
    if (p.terminal) paneAddresses.add(p.terminal);
  }

  const childrenByParent = new Map();
  for (const t of allTerminals ?? []) {
    if (t.state !== "live" || !t.address || paneAddresses.has(t.address) || !t.parent) continue;
    const list = childrenByParent.get(t.parent) ?? [];
    list.push(t);
    childrenByParent.set(t.parent, list);
  }

  function collectChildren(parentAddress, visited) {
    const list = childrenByParent.get(parentAddress);
    if (!list) return [];
    const out = [];
    for (const t of list) {
      if (visited.has(t.address)) continue;
      visited.add(t.address);
      out.push({
        id: t.address,
        address: t.address,
        pane: null,
        isAgent: Boolean(t.program?.agent || t.status),
        title: t.name || t.program?.name || t.agent || t.address,
        program: t.program ?? null,
        status: t.status ?? null,
        focused: false,
        children: collectChildren(t.address, visited),
      });
    }
    return out;
  }

  const items = [];
  const groupBuckets = new Map();
  for (const space of spaceList) {
    const entry = {
      space,
      agents: (agentsBySpace.get(space.id) ?? []).map(a => ({
        id: a.address || a.pane,
        address: a.address ?? null,
        pane: a.pane ?? null,
        isAgent: true,
        title: a.pane_name || a.title || a.program?.name || a.app || "Agent",
        program: a.program ?? null,
        status: a.status ?? "idle",
        focused: Boolean(a.focused),
        children: a.address ? collectChildren(a.address, new Set([a.address])) : [],
      })),
    };
    const cwd = spaceCwd(space, allPanes);
    const key = gitKey(space, cwd);
    const repoInfo = gitMap && key ? gitMap.get(key) : null;
    const groupKey = repoInfo ? `${space.machine ?? ""}:${repoInfo.repoKey}` : null;
    items.push({ entry, groupKey, repoInfo });
    if (groupKey) {
      let bucket = groupBuckets.get(groupKey);
      if (!bucket) {
        bucket = { label: repoInfo.repoName, entries: [] };
        groupBuckets.set(groupKey, bucket);
      }
      bucket.entries.push(entry);
    }
  }

  const groups = [];
  const emittedGroups = new Set();
  for (const { entry, groupKey } of items) {
    const bucket = groupKey ? groupBuckets.get(groupKey) : null;
    if (bucket) {
      if (!emittedGroups.has(groupKey)) {
        emittedGroups.add(groupKey);
        groups.push({ kind: "group", key: groupKey, label: bucket.label, entries: bucket.entries });
      }
    } else {
      groups.push({ kind: "solo", entry });
    }
  }
  return groups;
}

function pushAgentOrder(items, order) {
  for (const item of items ?? []) {
    if (item.isAgent && item.address) order.push(item.address);
    if (item.children?.length) pushAgentOrder(item.children, order);
  }
}

export function groupedAgentOrder(groups) {
  const order = [];
  for (const g of groups ?? []) {
    if (g.kind === "group") {
      for (const entry of g.entries ?? []) pushAgentOrder(entry.agents, order);
    } else if (g.entry) {
      pushAgentOrder(g.entry.agents, order);
    }
  }
  return order;
}

function programIcon(program, size, color) {
  if (!program?.icon) {
    return div()
      .size(size)
      .flex_none()
      .flex()
      .items_center()
      .justify_center()
      .text_size(size - 3)
      .text_color(color)
      .child("•");
  }
  return program.tint
    ? svg(program.icon).size(size).flex_none().text_color(color)
    : image(program.icon).w(size).h(size).flex_none();
}

function statusMark(status, t) {
  if (status === "working") {
    return svg("mods/workspace-chrome/spinner.svg").size(11).flex_none().text_color(t.working).spin(900);
  }
  if (status === "blocked") {
    return div().size(6).flex_none().rounded(3).bg(t.blocked);
  }
  if (status === "done") {
    return div().size(6).flex_none().rounded(3).bg(t.done);
  }
  return null;
}

export default class SpaceTree extends View {
  init(_props, cx) {
    this.foldedSubs = new Set();
    this.gitCache = new Map();
    this.pendingGit = new Set();
    if (!checking()) this.ensureGitInfo(spaces(), panes(), cx);
  }

  ensureGitInfo(allSpaces, allPanes, cx) {
    if (checking() || !cx) return;
    for (const space of allSpaces ?? []) {
      const cwd = spaceCwd(space, allPanes);
      const key = gitKey(space, cwd);
      if (!key || this.gitCache.has(key) || this.pendingGit.has(key)) continue;
      this.pendingGit.add(key);
      cx.spawn(async cx => {
        try {
          const r = await exec(
            "git",
            ["rev-parse", "--path-format=absolute", "--git-common-dir"],
            { cwd, on: space.machine, timeout: 4000 },
          );
          this.gitCache.set(key, r.code === 0 ? parseRepoInfo(r.stdout) : null);
        } catch {
          this.gitCache.set(key, null);
        } finally {
          this.pendingGit.delete(key);
          cx.notify();
        }
      });
    }
  }

  toggleSubFold(id, cx) {
    if (this.foldedSubs.has(id)) this.foldedSubs.delete(id);
    else this.foldedSubs.add(id);
    cx.notify();
  }

  renderChild(child, t) {
    const mark = statusMark(child.status, t);
    const row = h_flex()
      .id(`child-${child.id}`)
      .h(23)
      .px(6)
      .gap(6)
      .items_center()
      .rounded(5)
      .cursor_pointer()
      .hover(s => s.bg(t.hover))
      .on_click(() => {
        if (child.address) run("terminal.peek", { terminal: child.address });
      })
      .on_mouse_down("right", (_e, cx) => {
        cx.stop_propagation();
        openOverlay({
          mod: "menu",
          kind: "popup",
          width: 220,
          height: 260,
          props: { tab: "pane", target: { pane: null, terminal: child.address } },
        });
      })
      .child(programIcon(child.program, 12, t.dim))
      .child(div().flex_1().min_w(0).truncate().text_size(11.5).text_color(t.dim).child(child.title))
      .when(Boolean(mark), el => el.child(mark));

    if (!child.children.length) return row;

    return v_flex()
      .gap(1)
      .child(row)
      .child(v_flex()
        .ml(10)
        .pl(9)
        .border_l(1)
        .border_color(t.border)
        .gap(1)
        .mt(1)
        .mb(2)
        .children(child.children.map(grandchild => this.renderChild(grandchild, t))));
  }

  renderAgent(a, t) {
    const hasChildren = a.children.length > 0;
    const folded = this.foldedSubs.has(a.id);
    const mark = statusMark(a.status, t);

    const row = h_flex()
      .id(`agent-${a.id}`)
      .h(25)
      .px(7)
      .gap(7)
      .items_center()
      .rounded(6)
      .cursor_pointer()
      .when(a.focused, el => el.bg(t.selected))
      .hover(s => s.bg(a.focused ? t.selected : t.hover))
      .on_click(() => {
        if (a.address) run("agent.focus", { terminal: a.address });
        else if (a.pane) run("pane.focus", { pane: a.pane });
      })
      .on_mouse_down("right", (_e, cx) => {
        cx.stop_propagation();
        openOverlay({
          mod: "menu",
          kind: "popup",
          width: 220,
          height: 260,
          props: { tab: "pane", target: { pane: a.pane, terminal: a.address } },
        });
      })
      .child(programIcon(a.program, 14, a.focused ? t.foreground : t.muted))
      .child(div().flex_1().min_w(0).truncate().text_size(12).text_color(a.focused ? t.foreground : t.muted).child(a.title))
      .when(hasChildren, el => el.child(
        div()
          .id(`fold-${a.id}`)
          .flex_none()
          .px(5)
          .rounded(4)
          .bg(t.hover)
          .text_size(10)
          .text_color(t.dim)
          .hover(s => s.text_color(t.foreground))
          .on_click((_e, cx) => {
            cx.stop_propagation();
            this.toggleSubFold(a.id, cx);
          })
          .child(folded ? `+${a.children.length}` : `▾${a.children.length}`),
      ))
      .when(Boolean(mark), el => el.child(mark));

    if (!hasChildren || folded) return row;

    return v_flex()
      .gap(1)
      .child(row)
      .child(v_flex()
        .ml(10)
        .pl(9)
        .border_l(1)
        .border_color(t.border)
        .gap(1)
        .mt(1)
        .mb(2)
        .children(a.children.map(child => this.renderChild(child, t))));
  }

  renderSpace(entry, index, colors, t) {
    const { space, agents: spaceAgents } = entry;
    const token = colors[space.id] ?? SPACE_PALETTE[index % SPACE_PALETTE.length];
    const fill = t[token] ?? t.accent;
    const showBranch = Boolean(space.branch && space.branch !== "main" && space.branch !== "master");

    return v_flex()
      .gap(1)
      .child(h_flex()
        .id(`space-${space.id}`)
        .h(30)
        .px(8)
        .gap(9)
        .items_center()
        .rounded(7)
        .cursor_pointer()
        .when(space.active, el => el.bg(t.selected))
        .hover(s => s.bg(space.active ? t.selected : t.hover))
        .on_click(() => run("space.select", { id: space.id }))
        .on_mouse_down("right", (_e, cx) => {
          cx.stop_propagation();
          openOverlay({
            mod: "sheet-side",
            kind: "popup",
            width: 216,
            height: 260,
            props: { menu: "space", space: space.id },
          });
        })
        .child(div().size(9).flex_none().rounded(3).bg(fill).opacity(space.active ? 1 : 0.8))
        .child(div()
          .flex_1()
          .min_w(0)
          .truncate()
          .text_size(13)
          .text_color(space.active ? t.foreground : t.muted)
          .when(space.active, el => el.font_medium())
          .child(space.name))
        .when(showBranch, el => el.child(
          div().flex_none().max_w(82).truncate().text_size(11).text_color(t.dim).child(space.branch),
        )))
      .when(spaceAgents.length > 0, el => el.child(
        v_flex()
          .ml(12)
          .pl(10)
          .border_l(1)
          .border_color(t.border)
          .gap(1)
          .mb(4)
          .children(spaceAgents.map(a => this.renderAgent(a, t))),
      ));
  }

  render(cx) {
    const t = theme();
    const allSpaces = spaces();
    const allAgents = agents();
    const allPanes = panes();
    const allTerminals = terminals();
    const colors = shared("space.colors") ?? {};

    this.ensureGitInfo(allSpaces, allPanes, cx);

    const groups = buildGroupedSpaces(allSpaces, allAgents, allPanes, allTerminals, this.gitCache);
    setAgentOrder(groupedAgentOrder(groups));

    let spaceIndex = 0;

    return v_flex()
      .id("space-tree")
      .size_full()
      .min_h(0)
      .bg(t.chrome)
      .text_color(t.foreground)
      .child(h_flex()
        .h(28)
        .flex_none()
        .px(12)
        .items_center()
        .child(div().flex_1().min_w(0).truncate().text_size(11).font_semibold().text_color(t.dim).child("Spaces"))
        .child(div()
          .id("space-new")
          .size(20)
          .flex_none()
          .flex()
          .items_center()
          .justify_center()
          .rounded(4)
          .cursor_pointer()
          .text_size(14)
          .text_color(t.dim)
          .hover(s => s.text_color(t.foreground))
          .on_click(() => run("space.new"))
          .child("+")))
      .child(v_flex()
        .id("space-tree-list")
        .flex_1()
        .min_h(0)
        .overflow_y_scrollbar()
        .px(6)
        .pb(8)
        .gap(1)
        .when(groups.length === 0, el => el.child(div().px(8).py(8).text_size(12).text_color(t.dim).child("No spaces")))
        .children(groups.map((g, idx) => {
          const prev = idx > 0 ? groups[idx - 1] : null;
          if (g.kind === "group") {
            return v_flex()
              .gap(1)
              .mb(4)
              .when(Boolean(prev), el => el.mt(4).pt(4).border_t(1).border_color(t.border))
              .child(div().px(8).pt(2).pb(2).text_size(10.5).font_semibold().text_color(t.dim).truncate().child(g.label))
              .children(g.entries.map(entry => this.renderSpace(entry, spaceIndex++, colors, t)));
          }
          const el = this.renderSpace(g.entry, spaceIndex++, colors, t);
          if (prev?.kind === "group") {
            return v_flex().mt(4).pt(4).border_t(1).border_color(t.border).child(el);
          }
          return el;
        })));
  }
}
