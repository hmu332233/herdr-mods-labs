import { View, div, image, svg } from "gpui-kit";
import { v_flex, h_flex, ScrollHandle } from "gpui-base";
import { spaces, agents, panes, terminals, focused, shared, setShared, run, theme, exec, checking, setAgentOrder, openOverlay, props, layoutOptions, nextCommand } from "herdr";

const SPACE_PALETTE = ["ansi4", "ansi2", "ansi5", "ansi3", "ansi6", "ansi1"];

const SIZE_PRESETS = {
  compact: {
    headerH: 28,
    headerPx: 12,
    headerText: 11,
    toggleBox: 20,
    toggleIcon: 14,
    listPx: 6,
    listGap: 1,
    groupLabelText: 10.5,
    groupLabelPt: 2,
    groupLabelPb: 2,
    spaceH: 30,
    spacePx: 8,
    spaceGap: 9,
    spaceRadius: 7,
    spaceText: 13,
    markerBox: 12,
    dotSize: 9,
    worktreeIcon: 12,
    branchText: 11,
    branchMaxW: 82,
    agentIndentMl: 12,
    agentIndentPl: 10,
    agentH: 25,
    agentPx: 7,
    agentGap: 7,
    agentRadius: 6,
    agentIcon: 14,
    agentText: 12,
    foldText: 10,
    childIndentMl: 10,
    childIndentPl: 9,
    childH: 23,
    childPx: 6,
    childGap: 6,
    childRadius: 5,
    childIcon: 12,
    childText: 11.5,
    spinner: 11,
    statusDot: 6,
  },
  comfortable: {
    headerH: 34,
    headerPx: 12,
    headerText: 12,
    toggleBox: 24,
    toggleIcon: 16,
    listPx: 8,
    listGap: 2,
    groupLabelText: 11.5,
    groupLabelPt: 4,
    groupLabelPb: 3,
    spaceH: 36,
    spacePx: 9,
    spaceGap: 10,
    spaceRadius: 8,
    spaceText: 14,
    markerBox: 14,
    dotSize: 10,
    worktreeIcon: 14,
    branchText: 12,
    branchMaxW: 96,
    agentIndentMl: 14,
    agentIndentPl: 12,
    agentH: 30,
    agentPx: 8,
    agentGap: 8,
    agentRadius: 7,
    agentIcon: 16,
    agentText: 13,
    foldText: 11,
    childIndentMl: 12,
    childIndentPl: 10,
    childH: 27,
    childPx: 7,
    childGap: 7,
    childRadius: 6,
    childIcon: 14,
    childText: 12.5,
    spinner: 12,
    statusDot: 7,
  },
  large: {
    headerH: 38,
    headerPx: 14,
    headerText: 13,
    toggleBox: 26,
    toggleIcon: 17,
    listPx: 10,
    listGap: 3,
    groupLabelText: 12,
    groupLabelPt: 6,
    groupLabelPb: 4,
    spaceH: 40,
    spacePx: 10,
    spaceGap: 11,
    spaceRadius: 8,
    spaceText: 15,
    markerBox: 16,
    dotSize: 11,
    worktreeIcon: 15,
    branchText: 12.5,
    branchMaxW: 110,
    agentIndentMl: 16,
    agentIndentPl: 13,
    agentH: 34,
    agentPx: 9,
    agentGap: 9,
    agentRadius: 7,
    agentIcon: 18,
    agentText: 14,
    foldText: 11.5,
    childIndentMl: 14,
    childIndentPl: 12,
    childH: 30,
    childPx: 8,
    childGap: 8,
    childRadius: 6,
    childIcon: 15,
    childText: 13,
    spinner: 13,
    statusDot: 7,
  },
};

export function resolveSizePreset(name) {
  return SIZE_PRESETS[name] ?? SIZE_PRESETS.compact;
}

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
  const lines = stdout.trim().split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  if (lines.length === 0 || lines.length > 2) return null;
  const gitDir = lines[0].replace(/\/+$/, "");
  const commonDir = (lines.length === 2 ? lines[1] : lines[0]).replace(/\/+$/, "");
  if (!commonDir) return null;
  const isDotGit = commonDir.endsWith("/.git");
  const target = isDotGit ? commonDir.slice(0, -5) : commonDir;
  const base = target.slice(target.lastIndexOf("/") + 1);
  const repoName = isDotGit ? base : base.replace(/\.git$/, "");
  if (!repoName) return null;
  return {
    repoKey: commonDir,
    repoName,
    isWorktree: lines.length === 2 && gitDir !== commonDir,
  };
}

export function buildGroupedSpaces(allSpaces, allAgents, allPanes, allTerminals = [], gitMap = null, options = {}) {
  const spaceList = allSpaces ?? [];
  const showAllPanes = Boolean(options?.showAllPanes);

  const paneAddresses = new Set();
  const agentsBySpace = new Map();
  for (const a of allAgents ?? []) {
    if (a.address) paneAddresses.add(a.address);
    const list = agentsBySpace.get(a.space) ?? [];
    list.push(a);
    agentsBySpace.set(a.space, list);
  }
  const panesByTab = new Map();
  for (const p of allPanes ?? []) {
    if (p.terminal) paneAddresses.add(p.terminal);
    if (p.tab) {
      const list = panesByTab.get(p.tab) ?? [];
      list.push(p);
      panesByTab.set(p.tab, list);
    }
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

  function toAgentItem(a) {
    return {
      id: a.address || a.pane,
      address: a.address ?? null,
      pane: a.pane ?? null,
      isAgent: true,
      title: a.pane_name || a.title || a.program?.name || a.app || "Agent",
      program: a.program ?? null,
      status: a.status ?? "idle",
      focused: Boolean(a.focused),
      children: a.address ? collectChildren(a.address, new Set([a.address])) : [],
    };
  }

  function toPaneItem(p) {
    return {
      id: p.terminal || p.pane,
      address: p.terminal ?? null,
      pane: p.pane ?? null,
      isAgent: Boolean(p.program?.agent || p.status),
      title: p.name || p.title || p.program?.name || p.mod || p.app || "Pane",
      program: p.program ?? null,
      status: p.status ?? null,
      focused: Boolean(p.focused),
      children: p.terminal ? collectChildren(p.terminal, new Set([p.terminal])) : [],
    };
  }

  function buildSpaceItems(space) {
    const spaceAgents = agentsBySpace.get(space.id) ?? [];
    if (!showAllPanes) {
      return spaceAgents.map(toAgentItem);
    }

    const agentByPane = new Map();
    const agentByAddress = new Map();
    for (const a of spaceAgents) {
      if (a.pane) agentByPane.set(a.pane, a);
      if (a.address) agentByAddress.set(a.address, a);
    }

    const emittedAgents = new Set();
    const out = [];
    for (const tab of space.tabs ?? []) {
      const tabId = typeof tab === "string" ? tab : tab?.id;
      if (!tabId) continue;
      for (const p of panesByTab.get(tabId) ?? []) {
        const matchedAgent = (p.pane && agentByPane.get(p.pane)) || (p.terminal && agentByAddress.get(p.terminal)) || null;
        if (matchedAgent) {
          if (!emittedAgents.has(matchedAgent)) {
            emittedAgents.add(matchedAgent);
            out.push(toAgentItem(matchedAgent));
          }
        } else {
          out.push(toPaneItem(p));
        }
      }
    }
    for (const a of spaceAgents) {
      if (!emittedAgents.has(a)) {
        out.push(toAgentItem(a));
      }
    }
    return out;
  }

  const items = [];
  const groupBuckets = new Map();
  for (const space of spaceList) {
    const cwd = spaceCwd(space, allPanes);
    const key = gitKey(space, cwd);
    const repoInfo = gitMap && key ? gitMap.get(key) : null;
    const entry = {
      space,
      agents: buildSpaceItems(space),
      isWorktree: Boolean(repoInfo?.isWorktree),
    };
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

function pushChildTargets(children, spaceId, out) {
  for (const child of children ?? []) {
    if (child.address) {
      out.push({
        kind: "child",
        key: `child:${child.address}`,
        spaceId,
        address: child.address,
        command: child.isAgent ? "agent.focus" : "terminal.peek",
        args: { terminal: child.address },
      });
    }
    if (child.children?.length) pushChildTargets(child.children, spaceId, out);
  }
}

export function visibleNavTargets(groups, foldedSubs = null) {
  const out = [];
  for (const g of groups ?? []) {
    const entries = g.kind === "group" ? (g.entries ?? []) : (g.entry ? [g.entry] : []);
    for (const entry of entries) {
      const spaceId = entry.space.id;
      const before = out.length;
      for (const item of entry.agents ?? []) {
        let command = null;
        let args = null;
        if (item.isAgent && item.address) {
          command = "agent.focus";
          args = { terminal: item.address };
        } else if (item.pane) {
          command = "pane.focus";
          args = { pane: item.pane };
        } else if (item.address) {
          command = "pane.focus";
          args = { terminal: item.address };
        }
        if (command) {
          out.push({
            kind: "item",
            key: `item:${item.id}`,
            spaceId,
            pane: item.pane ?? null,
            address: item.address ?? null,
            focused: Boolean(item.focused),
            command,
            args,
          });
        }
        if (item.children?.length && !foldedSubs?.has(item.id)) {
          pushChildTargets(item.children, spaceId, out);
        }
      }
      if (out.length === before) {
        out.push({
          kind: "space",
          key: `space:${spaceId}`,
          spaceId,
          command: "space.select",
          args: { id: spaceId },
        });
      }
    }
  }
  return out;
}

export function nextVisibleNavTarget(targets, currentFocus, step) {
  if (!targets?.length) return null;
  const activeTerminal = currentFocus?.shown || currentFocus?.terminal || currentFocus?.agent || null;
  let idx = activeTerminal
    ? targets.findIndex((t) => t.kind === "child" && t.address === activeTerminal)
    : -1;
  if (idx < 0) {
    idx = targets.findIndex((t) =>
      t.kind === "item" && (
        (currentFocus?.pane && t.pane === currentFocus.pane) ||
        (activeTerminal && t.address === activeTerminal)
      )
    );
  }
  if (idx < 0) {
    idx = targets.findIndex((t) =>
      t.kind === "item" && t.focused && (!currentFocus?.space || t.spaceId === currentFocus.space)
    );
  }
  if (idx < 0 && currentFocus?.space) {
    idx = targets.findIndex((t) => t.kind === "space" && t.spaceId === currentFocus.space);
  }
  if (idx >= 0) {
    if (targets.length === 1 && idx === 0) return null;
    return targets[(idx + step + targets.length) % targets.length];
  }
  if (currentFocus?.space) {
    const firstInSpace = targets.findIndex((t) => t.spaceId === currentFocus.space);
    if (firstInSpace >= 0) {
      return step > 0
        ? targets[firstInSpace]
        : targets[(firstInSpace - 1 + targets.length) % targets.length];
    }
  }
  return step > 0 ? targets[0] : targets[targets.length - 1];
}

// `source` and `over` are row refs, `group:<key>` or `space:<id>`. `to` is -1 when `over` is not a valid target.
export function dragScope(groups, source, over) {
  const blocks = groups.map((g) => {
    const entries = g.kind === "group" ? g.entries : [g.entry];
    const spaceRefs = entries.map((e) => `space:${e.space.id}`);
    return {
      refs: g.kind === "group" ? [`group:${g.key}`, ...spaceRefs] : spaceRefs,
      ids: entries.map((e) => e.space.id),
      machine: entries[0].space.machine ?? null,
    };
  });
  const home = blocks.findIndex((b) => b.refs.includes(source));
  if (home < 0) return null;
  const { ids, machine } = blocks[home];
  const within = ids.length > 1 && source.startsWith("space:");
  const items = within ? ids.map((id) => ({ refs: [`space:${id}`], ids: [id], machine })) : blocks;
  return {
    items,
    from: items.findIndex((i) => i.refs.includes(source)),
    to: items.findIndex((i) => i.refs.includes(over) && i.machine === machine),
    before: within ? blocks.slice(0, home) : [],
    after: within ? blocks.slice(home + 1) : [],
  };
}

export function droppedOrder(groups, source, over) {
  const scope = dragScope(groups, source, over);
  if (!scope || scope.to < 0 || scope.to === scope.from) return null;
  const items = [...scope.items];
  items.splice(scope.to, 0, ...items.splice(scope.from, 1));
  return [...scope.before, ...items, ...scope.after].flatMap((i) => i.ids);
}

export function planMoves(current, wanted) {
  const order = [...current];
  const moves = [];
  wanted.forEach((id, i) => {
    const from = order.indexOf(id);
    if (from === i) return;
    order.splice(i, 0, ...order.splice(from, 1));
    moves.push({ id, index: i + 1 });
  });
  return moves;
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

function statusMark(status, t, sz) {
  if (status === "working") {
    return svg("mods/workspace-chrome/spinner.svg").size(sz.spinner).flex_none().text_color(t.working).spin(900);
  }
  if (status === "blocked") {
    return div().size(sz.statusDot).flex_none().rounded(sz.statusDot / 2).bg(t.blocked);
  }
  if (status === "done") {
    return div().size(sz.statusDot).flex_none().rounded(sz.statusDot / 2).bg(t.done);
  }
  return null;
}

export default class SpaceTree extends View {
  init(_props, cx) {
    this.foldedSubs = new Set();
    this.gitCache = new Map();
    this.pendingGit = new Set();
    this.drag = null; // { source, over } row refs, see dragScope
    this.scroll = ScrollHandle.new();
    this.revealed = null;
    const saved = shared("space-tree.showAllPanes");
    this.showAllPanes = typeof saved === "boolean" ? saved : Boolean(_props?.showAllPanes ?? props()?.showAllPanes);
    if (!checking()) {
      this.ensureGitInfo(spaces(), panes(), cx);
      cx.spawn(async () => {
        for (;;) {
          const cmd = await nextCommand();
          if (cmd === "prev") this.stepVisible(-1);
          else if (cmd === "next") this.stepVisible(1);
        }
      });
    }
  }

  liveGroups() {
    return buildGroupedSpaces(spaces(), agents(), panes(), terminals(), this.gitCache, {
      showAllPanes: this.showAllPanes,
    });
  }

  stepVisible(step) {
    const target = nextVisibleNavTarget(visibleNavTargets(this.liveGroups(), this.foldedSubs), focused(), step);
    if (target) run(target.command, target.args);
  }

  startDrag(source) {
    if (this.pendingGit.size === 0) this.drag = { source, over: source };
  }

  dragOver(over, cx) {
    if (!this.drag || this.drag.over === over) return;
    this.drag.over = over;
    cx.notify();
  }

  trackDrag(e, cx) {
    if (!this.drag) return;
    const { position: p, bounds: b } = e;
    if (e.pressed_button !== "left") {
      this.drag = null;
      cx.notify();
    } else if (p.x < b.x || p.x >= b.x + b.width || p.y < b.y || p.y >= b.y + b.height) {
      this.dragOver(null, cx);
    }
  }

  drop(cx) {
    if (!this.drag) return;
    const { source, over } = this.drag;
    this.drag = null;
    cx.notify();
    const wanted = droppedOrder(this.liveGroups(), source, over);
    if (!wanted) return;
    for (const move of planMoves(spaces().map(s => s.id), wanted)) run("space.move", move);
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
            ["rev-parse", "--path-format=absolute", "--git-dir", "--git-common-dir"],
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

  toggleShowAllPanes(cx) {
    this.showAllPanes = !this.showAllPanes;
    setShared("space-tree.showAllPanes", this.showAllPanes);
    cx.notify();
  }

  renderChild(child, t, sz) {
    const mark = statusMark(child.status, t, sz);
    const row = h_flex()
      .id(`child-${child.id}`)
      .h(sz.childH)
      .px(sz.childPx)
      .gap(sz.childGap)
      .items_center()
      .rounded(sz.childRadius)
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
      .child(programIcon(child.program, sz.childIcon, t.dim))
      .child(div().flex_1().min_w(0).truncate().text_size(sz.childText).text_color(t.dim).child(child.title))
      .when(Boolean(mark), el => el.child(mark));

    if (!child.children.length) return row;

    return v_flex()
      .gap(sz.listGap)
      .child(row)
      .child(v_flex()
        .ml(sz.childIndentMl)
        .pl(sz.childIndentPl)
        .border_l(1)
        .border_color(t.border)
        .gap(sz.listGap)
        .mt(1)
        .mb(2)
        .children(child.children.map(grandchild => this.renderChild(grandchild, t, sz))));
  }

  renderAgent(a, t, sz) {
    const hasChildren = a.children.length > 0;
    const folded = this.foldedSubs.has(a.id);
    const mark = statusMark(a.status, t, sz);

    const row = h_flex()
      .id(`agent-${a.id}`)
      .h(sz.agentH)
      .px(sz.agentPx)
      .gap(sz.agentGap)
      .items_center()
      .rounded(sz.agentRadius)
      .cursor_pointer()
      .when(a.focused, el => el.bg(t.selected))
      .hover(s => s.bg(a.focused ? t.selected : t.hover))
      .on_click(() => {
        if (a.isAgent && a.address) run("agent.focus", { terminal: a.address });
        else if (a.pane) run("pane.focus", { pane: a.pane });
        else if (a.address) run("pane.focus", { terminal: a.address });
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
      .child(programIcon(a.program, sz.agentIcon, a.focused ? t.foreground : t.muted))
      .child(div().flex_1().min_w(0).truncate().text_size(sz.agentText).text_color(a.focused ? t.foreground : t.muted).child(a.title))
      .when(hasChildren, el => el.child(
        div()
          .id(`fold-${a.id}`)
          .flex_none()
          .px(5)
          .rounded(4)
          .bg(t.hover)
          .text_size(sz.foldText)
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
      .gap(sz.listGap)
      .child(row)
      .child(v_flex()
        .ml(sz.childIndentMl)
        .pl(sz.childIndentPl)
        .border_l(1)
        .border_color(t.border)
        .gap(sz.listGap)
        .mt(1)
        .mb(2)
        .children(a.children.map(child => this.renderChild(child, t, sz))));
  }

  dragBox(el, ref, scope, t) {
    if (!scope || scope.from === scope.to) return el;
    const { items, from, to } = scope;
    const edge = from < to ? items[to].refs.at(-1) : items[to]?.refs[0];
    return el
      .relative()
      .when(items[from].refs.includes(ref), el => el.opacity(0.5))
      .when(edge === ref, el => el.child(
        div().absolute().left(0).right(0).h(2).bg(t.accent)
          .when(from < to, line => line.bottom(0))
          .when(from > to, line => line.top(0)),
      ));
  }

  renderSpace(entry, index, colors, scope, t, sz) {
    const { space, agents: spaceAgents, isWorktree } = entry;
    const ref = `space:${space.id}`;
    const token = colors[space.id] ?? SPACE_PALETTE[index % SPACE_PALETTE.length];
    const fill = t[token] ?? t.accent;
    const showBranch = Boolean(space.branch && space.branch !== "main" && space.branch !== "master");
    const marker = isWorktree
      ? svg("mods/space-tree/worktree.svg").size(sz.worktreeIcon).flex_none().text_color(fill).opacity(space.active ? 1 : 0.8)
      : div()
          .size(sz.markerBox)
          .flex_none()
          .flex()
          .items_center()
          .justify_center()
          .child(div().size(sz.dotSize).rounded(3).bg(fill).opacity(space.active ? 1 : 0.8));

    const box = v_flex()
      .gap(sz.listGap)
      .on_mouse_move((_e, cx) => this.dragOver(ref, cx))
      .child(h_flex()
        .id(`space-${space.id}`)
        .h(sz.spaceH)
        .px(sz.spacePx)
        .gap(sz.spaceGap)
        .items_center()
        .rounded(sz.spaceRadius)
        .cursor_pointer()
        .when(space.active, el => el.bg(t.selected))
        .hover(s => s.bg(space.active ? t.selected : t.hover))
        .on_click(() => run("space.select", { id: space.id }))
        .on_mouse_down("left", () => this.startDrag(ref))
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
        .child(marker)
        .child(div()
          .flex_1()
          .min_w(0)
          .truncate()
          .text_size(sz.spaceText)
          .text_color(space.active ? t.foreground : t.muted)
          .when(space.active, el => el.font_medium())
          .child(space.name))
        .when(showBranch, el => el.child(
          div().flex_none().max_w(sz.branchMaxW).truncate().text_size(sz.branchText).text_color(t.dim).child(space.branch),
        )))
      .when(spaceAgents.length > 0, el => el.child(
        v_flex()
          .ml(sz.agentIndentMl)
          .pl(sz.agentIndentPl)
          .border_l(1)
          .border_color(t.border)
          .gap(sz.listGap)
          .mb(4)
          .children(spaceAgents.map(a => this.renderAgent(a, t, sz))),
      ));
    return this.dragBox(box, ref, scope, t);
  }

  render(cx) {
    const t = theme();
    const sz = resolveSizePreset(layoutOptions()?.space_tree_size ?? props()?.size);
    const colors = shared("space.colors") ?? {};

    this.ensureGitInfo(spaces(), panes(), cx);

    const groups = this.liveGroups();
    setAgentOrder(groupedAgentOrder(groups));

    const scope = this.drag && dragScope(groups, this.drag.source, this.drag.over);
    // scroll_to_item only reaches direct children, so labels and spaces are siblings in one flat list.
    const rows = [];
    let spaceIndex = 0;
    let active = null;
    let activeAt = -1;
    groups.forEach((g, idx) => {
      const prev = idx > 0 ? groups[idx - 1] : null;
      const divided = el => el.mt(4).pt(4).border_t(1).border_color(t.border);
      if (g.kind === "group") {
        const ref = `group:${g.key}`;
        const label = div()
          .px(sz.spacePx).pt(sz.groupLabelPt).pb(sz.groupLabelPb).text_size(sz.groupLabelText).font_semibold().text_color(t.dim).truncate()
          .on_mouse_down("left", () => this.startDrag(ref))
          .on_mouse_move((_e, cx) => this.dragOver(ref, cx))
          .child(g.label);
        rows.push(this.dragBox(v_flex().when(Boolean(prev), divided).child(label), ref, scope, t));
      }
      const entries = g.kind === "group" ? g.entries : [g.entry];
      entries.forEach((entry, i) => {
        if (entry.space.active) {
          active = entry.space.id;
          activeAt = rows.length;
        }
        const el = this.renderSpace(entry, spaceIndex++, colors, scope, t, sz);
        if (g.kind === "group") rows.push(i === entries.length - 1 ? el.mb(4) : el);
        else rows.push(prev?.kind === "group" ? divided(v_flex()).child(el) : el);
      });
    });

    // Only a change of active space scrolls: following its index would jump the list after a drag.
    if (active && active !== this.revealed) {
      this.scroll.scroll_to_item(activeAt);
      if (this.pendingGit.size === 0) this.revealed = active;
    }

    return v_flex()
      .id("space-tree")
      .size_full()
      .min_h(0)
      .bg(t.chrome)
      .text_color(t.foreground)
      .on_window_mouse_move((e, cx) => this.trackDrag(e, cx))
      .on_window_mouse_up("left", (_e, cx) => this.drop(cx))
      .child(h_flex()
        .h(sz.headerH)
        .flex_none()
        .px(sz.headerPx)
        .items_center()
        .child(div().flex_1().min_w(0).truncate().text_size(sz.headerText).font_semibold().text_color(t.dim).child("Spaces"))
        .child(div()
          .id("space-tree-toggle-panes")
          .size(sz.toggleBox)
          .flex_none()
          .flex()
          .items_center()
          .justify_center()
          .rounded(4)
          .cursor_pointer()
          .when(this.showAllPanes, el => el.bg(t.selected).text_color(t.foreground))
          .when(!this.showAllPanes, el => el.text_color(t.dim))
          .hover(s => s.bg(this.showAllPanes ? t.selected : t.hover).text_color(t.foreground))
          .on_click((_e, cx) => this.toggleShowAllPanes(cx))
          .child(svg("mods/space-tree/terminal.svg").size(sz.toggleIcon))))
      .child(v_flex()
        .id("space-tree-list")
        .flex_1()
        .min_h(0)
        .overflow_y_scrollbar()
        .track_scroll(this.scroll)
        .px(sz.listPx)
        .pb(8)
        .gap(sz.listGap)
        .when(groups.length === 0, el => el.child(div().px(8).py(8).text_size(sz.agentText).text_color(t.dim).child("No spaces")))
        .children(rows));
  }
}
