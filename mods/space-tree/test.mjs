import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("./main.js", import.meta.url), "utf8");
const logic = source.slice(source.indexOf("const SIZE_PRESETS"), source.indexOf("function programIcon"));
const { resolveSizePreset, spaceCwd, parseRepoInfo, buildGroupedSpaces, groupedAgentOrder, visibleNavTargets, nextVisibleNavTarget, dragScope, droppedOrder, planMoves } = await import(
  `data:text/javascript,${encodeURIComponent(logic)}`
);

const claude = { key: "claude", name: "Claude Code", icon: "icons/claude.svg", tint: false, shell: false, agent: true };
const codex = { key: "codex", name: "Codex", icon: "icons/codex.svg", tint: true, shell: false, agent: true };
const zsh = { key: "shell", name: "zsh", icon: "icons/shell.svg", tint: true, shell: true, agent: false };

// 1. spaceCwd: prefers first pane's live cwd, falls back to space.folder
assert.equal(
  spaceCwd(
    { id: "sp-1", folder: "/stale/worktree", tabs: ["tab-1", "tab-2"] },
    [
      { pane: "p0", tab: "tab-other", cwd: "/other/repo" },
      { pane: "p1", tab: "tab-1", cwd: "" },
      { pane: "p2", tab: "tab-2", cwd: "/live/herdr-mods-labs" },
    ],
  ),
  "/live/herdr-mods-labs",
);
assert.equal(
  spaceCwd(
    { id: "sp-2", folder: "/fallback/folder", tabs: ["tab-3"] },
    [{ pane: "p3", tab: "tab-3", cwd: "" }],
  ),
  "/fallback/folder",
);
assert.equal(spaceCwd({ id: "sp-3", folder: "/only/folder" }, []), "/only/folder");
assert.equal(spaceCwd({ id: "sp-4" }, []), "");
assert.equal(
  spaceCwd(
    { id: "sp-5", folder: "/stale/worktree", tabs: [{ id: "tb-1", name: "1" }, { id: "tb-2", name: "2" }] },
    [{ pane: "p5", tab: "tb-1", cwd: "/live/actual-repo" }],
  ),
  "/live/actual-repo",
);

// 2. parseRepoInfo: standard .git, linked worktree common-dir, bare .git, invalid
assert.deepEqual(parseRepoInfo("/repo/app/.git\n"), {
  repoKey: "/repo/app/.git",
  repoName: "app",
  isWorktree: false,
});
assert.deepEqual(parseRepoInfo("/repo/app/.git/\n"), {
  repoKey: "/repo/app/.git",
  repoName: "app",
  isWorktree: false,
});
assert.deepEqual(parseRepoInfo("/repo/app/.git\n/repo/app/.git\n"), {
  repoKey: "/repo/app/.git",
  repoName: "app",
  isWorktree: false,
});
assert.deepEqual(parseRepoInfo("/repo/app/.git/worktrees/feat\n/repo/app/.git\n"), {
  repoKey: "/repo/app/.git",
  repoName: "app",
  isWorktree: true,
});
assert.deepEqual(parseRepoInfo("/srv/git/bare-repo.git\n"), {
  repoKey: "/srv/git/bare-repo.git",
  repoName: "bare-repo",
  isWorktree: false,
});
assert.equal(parseRepoInfo(""), null);
assert.equal(parseRepoInfo("   \n"), null);
assert.equal(parseRepoInfo("/a/.git\n/b/.git\n/c/.git\n"), null);
assert.equal(parseRepoInfo(null), null);

// 3. buildGroupedSpaces: 2+ spaces in same repo grouped, single-space repo solo, live cwd overrides stale folder
const spaces = [
  { id: "sp-main", name: "app", folder: "/repo/app", tabs: ["tab-1"], machine: null, branch: "main", active: true },
  { id: "sp-shell", name: "scratch", folder: "/tmp/scratch", tabs: ["tab-shell"], machine: null, branch: null, active: false },
  { id: "sp-wt", name: "app-feat", folder: "/repo/stale-other", tabs: ["tab-2"], machine: null, branch: "feat/tree", active: false },
  { id: "sp-solo-repo", name: "solo-repo", folder: "/repo/solo", tabs: ["tab-3"], machine: null, branch: "fix/bug", active: false },
];

const panes = [
  { pane: "p1", terminal: "t1", tab: "tab-1", cwd: "/repo/app", program: claude },
  { pane: "p-zsh", terminal: "t-zsh", tab: "tab-shell", cwd: "/tmp/scratch", program: zsh },
  // Live cwd moved into /repo/app-feat, overriding stale space.folder (/repo/stale-other)
  { pane: "p2", terminal: "t2", tab: "tab-2", cwd: "/repo/app-feat", program: codex },
  { pane: "p3", terminal: "t3", tab: "tab-3", cwd: "/repo/solo", program: claude },
];

const gitMap = new Map([
  [":/repo/app", { repoKey: "/repo/app/.git", repoName: "app", isWorktree: false }],
  [":/repo/app-feat", { repoKey: "/repo/app/.git", repoName: "app", isWorktree: true }],
  [":/repo/stale-other", { repoKey: "/repo/other/.git", repoName: "other", isWorktree: false }],
  [":/repo/solo", { repoKey: "/repo/solo/.git", repoName: "solo", isWorktree: false }],
  [":/tmp/scratch", null],
]);

const agents = [
  { address: "t1", pane: "p1", space: "sp-main", status: "working", pane_name: "Lead", program: claude, focused: true },
  { address: "t2", pane: "p2", space: "sp-wt", status: "idle", title: "Worktree agent", program: codex, focused: false },
  { address: "t3", pane: "p3", space: "sp-solo-repo", status: "blocked", title: "Solo fix", program: claude, focused: false },
];

const terminals = [
  { address: "t1", state: "live", parent: null, name: "Lead", program: claude, status: "working" },
  { address: "t-zsh", state: "live", parent: null, name: "zsh", program: zsh, status: null },
  { address: "t10", state: "live", parent: "t1", name: "sub-agent", agent: "claude-code", program: claude, status: "working" },
  { address: "t11", state: "live", parent: "t1", name: "build-log", program: zsh, status: null },
  { address: "t12", state: "finished", parent: "t1", name: "done-old", agent: "claude-code", program: claude, status: "done" },
  { address: "t13", state: "live", parent: "t10", name: "grandchild", agent: "codex", program: codex, status: "done" },
];

const groups = buildGroupedSpaces(spaces, agents, panes, terminals, gitMap);

// sp-main and sp-wt share repo "app", sp-solo-repo gets its own repo label "solo"; sp-shell (non-git) -> solo
assert.deepEqual(
  groups.map(g => (g.kind === "group" ? [g.kind, g.label, g.entries.map(e => e.space.id)] : [g.kind, g.entry.space.id])),
  [
    ["group", "app", ["sp-main", "sp-wt"]],
    ["solo", "sp-shell"],
    ["group", "solo", ["sp-solo-repo"]],
  ],
);

// Entries propagate isWorktree from gitMap (no nestedWorktree)
assert.equal("nestedWorktree" in groups[0].entries[0], false);
assert.equal("nestedWorktree" in groups[0].entries[1], false);
assert.equal(groups[0].entries[0].isWorktree, false);
assert.equal(groups[0].entries[1].isWorktree, true);
assert.equal(groups[1].entry.isWorktree, false);

// Plain shell space has 0 agents
assert.deepEqual(groups[1].entry.agents, []);

// Main space agent has live hc run children (agent + shell) and grandchild; finished child ignored
const mainEntry = groups[0].entries[0];
assert.equal(mainEntry.agents.length, 1);
const lead = mainEntry.agents[0];
assert.equal(lead.id, "t1");
assert.equal(lead.title, "Lead");
assert.equal(lead.focused, true);
assert.equal(lead.children.length, 2);

const subAgent = lead.children[0];
assert.equal(subAgent.id, "t10");
assert.equal(subAgent.pane, null);
assert.equal(subAgent.isAgent, true);
assert.equal(subAgent.title, "sub-agent");
assert.equal(subAgent.status, "working");
assert.equal(subAgent.children.length, 1);
assert.equal(subAgent.children[0].id, "t13");
assert.equal(subAgent.children[0].isAgent, true);
assert.equal(subAgent.children[0].status, "done");

const subShell = lead.children[1];
assert.equal(subShell.id, "t11");
assert.equal(subShell.isAgent, false);
assert.equal(subShell.title, "build-log");
assert.equal(subShell.status, null);

// 4. groupedAgentOrder follows rendered order (including agent children, excluding shell children)
assert.deepEqual(groupedAgentOrder(groups), ["t1", "t10", "t13", "t2", "t3"]);

// 5. showAllPanes: includes non-agent shell panes and mod panes without duplicating agents
const panesWithExtras = [
  ...panes,
  { pane: "p1-shell", terminal: "t1-shell", tab: "tab-1", name: "dev-server", title: "zsh", cwd: "/repo/app", program: zsh, focused: false },
  { pane: "p-mod", terminal: null, mod: "notes", tab: "tab-shell", name: null, title: "Notes", cwd: null, program: null, focused: true },
];
const allPaneGroups = buildGroupedSpaces(spaces, agents, panesWithExtras, terminals, gitMap, { showAllPanes: true });

// sp-main now has its agent (not duplicated) + its shell pane
const mainAllItems = allPaneGroups[0].entries[0].agents;
assert.deepEqual(
  mainAllItems.map(i => [i.id, i.pane, i.isAgent, i.title]),
  [
    ["t1", "p1", true, "Lead"],
    ["t1-shell", "p1-shell", false, "dev-server"],
  ],
);

// sp-shell now has both its zsh pane and its mod pane
const shellAllItems = allPaneGroups[1].entry.agents;
assert.deepEqual(
  shellAllItems.map(i => [i.id, i.pane, i.isAgent, i.title, i.focused]),
  [
    ["t-zsh", "p-zsh", false, "zsh", false],
    ["p-mod", "p-mod", false, "Notes", true],
  ],
);

// groupedAgentOrder still includes only agents even when showAllPanes is enabled
assert.deepEqual(groupedAgentOrder(allPaneGroups), ["t1", "t10", "t13", "t2", "t3"]);

// 6. '+' new space button is removed from header
assert.equal(source.includes('id("space-new")'), false);

// 7. resolveSizePreset: compact default, comfortable & large scale up monotonically
const compact = resolveSizePreset("compact");
const comfortable = resolveSizePreset("comfortable");
const large = resolveSizePreset("large");
assert.deepEqual(resolveSizePreset(undefined), compact);
assert.deepEqual(resolveSizePreset("unknown"), compact);
assert.ok(compact.spaceH < comfortable.spaceH && comfortable.spaceH < large.spaceH);
assert.ok(compact.agentText < comfortable.agentText && comfortable.agentText < large.agentText);

// 8. visibleNavTargets: default (showAllPanes=false, unfolded) follows sidebar visual order
const defaultTargets = visibleNavTargets(groups);
assert.deepEqual(
  defaultTargets.map((t) => [t.kind, t.key, t.command, t.args]),
  [
    ["item", "item:t1", "agent.focus", { terminal: "t1" }],
    ["child", "child:t10", "agent.focus", { terminal: "t10" }],
    ["child", "child:t13", "agent.focus", { terminal: "t13" }],
    ["child", "child:t11", "terminal.peek", { terminal: "t11" }],
    ["item", "item:t2", "agent.focus", { terminal: "t2" }],
    ["space", "space:sp-shell", "space.select", { id: "sp-shell" }],
    ["item", "item:t3", "agent.focus", { terminal: "t3" }],
  ],
);

// 9. visibleNavTargets: foldedSubs omits folded children
const foldedTargets = visibleNavTargets(groups, new Set(["t1"]));
assert.deepEqual(
  foldedTargets.map((t) => t.key),
  ["item:t1", "item:t2", "space:sp-shell", "item:t3"],
);

// 10. visibleNavTargets: showAllPanes includes shell/mod panes and removes bare space fallback for sp-shell
const allPaneTargets = visibleNavTargets(allPaneGroups);
assert.deepEqual(
  allPaneTargets.map((t) => [t.kind, t.key, t.command, t.args]),
  [
    ["item", "item:t1", "agent.focus", { terminal: "t1" }],
    ["child", "child:t10", "agent.focus", { terminal: "t10" }],
    ["child", "child:t13", "agent.focus", { terminal: "t13" }],
    ["child", "child:t11", "terminal.peek", { terminal: "t11" }],
    ["item", "item:t1-shell", "pane.focus", { pane: "p1-shell" }],
    ["item", "item:t2", "agent.focus", { terminal: "t2" }],
    ["item", "item:t-zsh", "pane.focus", { pane: "p-zsh" }],
    ["item", "item:p-mod", "pane.focus", { pane: "p-mod" }],
    ["item", "item:t3", "agent.focus", { terminal: "t3" }],
  ],
);

// 11. nextVisibleNavTarget: forward, backward, wrap-around, peeked child, mod pane, hidden pane, empty space, edge cases
assert.equal(nextVisibleNavTarget(defaultTargets, { space: "sp-main", pane: "p1", terminal: "t1" }, 1)?.key, "child:t10");
assert.equal(nextVisibleNavTarget(defaultTargets, { space: "sp-main", pane: "p1", terminal: "t1" }, -1)?.key, "item:t3");
assert.equal(nextVisibleNavTarget(defaultTargets, { space: "sp-solo-repo", pane: "p3", terminal: "t3" }, 1)?.key, "item:t1");

// Peeked child takes precedence even if underlying parent t1 is marked focused
assert.equal(nextVisibleNavTarget(defaultTargets, { space: "sp-main", pane: "p1", terminal: "t1", shown: "t10" }, 1)?.key, "child:t13");
assert.equal(nextVisibleNavTarget(defaultTargets, { space: "sp-main", pane: null, terminal: "t10" }, 1)?.key, "child:t13");

// Mod pane match by pane id when terminal is null
assert.equal(nextVisibleNavTarget(allPaneTargets, { space: "sp-shell", pane: "p-mod", terminal: null }, 1)?.key, "item:t3");
assert.equal(nextVisibleNavTarget(allPaneTargets, { space: "sp-shell", pane: "p-mod", terminal: null }, -1)?.key, "item:t-zsh");

// Hidden pane inside a space that has visible items lands on first visible item (+1) or item before space (-1)
const unfocusedTargets = defaultTargets.map((t) => (t.kind === "item" ? { ...t, focused: false } : t));
assert.equal(nextVisibleNavTarget(unfocusedTargets, { space: "sp-main", pane: "p-hidden", terminal: "t-hidden" }, 1)?.key, "item:t1");
assert.equal(nextVisibleNavTarget(unfocusedTargets, { space: "sp-main", pane: "p-hidden", terminal: "t-hidden" }, -1)?.key, "item:t3");

// Empty space match (sp-shell when showAllPanes is false)
assert.equal(nextVisibleNavTarget(defaultTargets, { space: "sp-shell", pane: "p-zsh", terminal: "t-zsh" }, 1)?.key, "item:t3");
assert.equal(nextVisibleNavTarget(defaultTargets, { space: "sp-shell", pane: "p-zsh", terminal: "t-zsh" }, -1)?.key, "item:t2");

// Edge cases: single target, empty list, null currentFocus
assert.equal(nextVisibleNavTarget([defaultTargets[0]], { space: "sp-main", pane: "p1", terminal: "t1" }, 1), null);
assert.equal(nextVisibleNavTarget([], { space: "sp-main" }, 1), null);
assert.equal(nextVisibleNavTarget(unfocusedTargets, null, 1)?.key, "item:t1");
assert.equal(nextVisibleNavTarget(unfocusedTargets, null, -1)?.key, "item:t3");

// 12. Drag reorder: repo "app" (a1 a2 a3), non-git "solo", one-entry repo "lib", and "app" again on machine "box"
const dragSpace = (id, folder, machine = null) => ({ id, folder, machine, tabs: [] });
// spaces() order interleaves the repos, so the displayed order differs from it
const dragSpaces = [
  dragSpace("a1", "/app"),
  dragSpace("solo", "/tmp"),
  dragSpace("a2", "/app-2"),
  dragSpace("lib", "/lib"),
  dragSpace("a3", "/app-3"),
  dragSpace("b1", "/app", "box"),
  dragSpace("b2", "/tmp", "box"),
];
const appRepo = { repoKey: "/app/.git", repoName: "app", isWorktree: false };
const dragGroups = buildGroupedSpaces(dragSpaces, [], [], [], new Map([
  [":/app", appRepo],
  [":/app-2", appRepo],
  [":/app-3", appRepo],
  [":/lib", { repoKey: "/lib/.git", repoName: "lib", isWorktree: false }],
  ["box:/app", appRepo],
]));
const [appRef, libRef, boxRef] = dragGroups.filter((g) => g.kind === "group").map((g) => `group:${g.key}`);
const liveIds = dragSpaces.map((s) => s.id);

// Drops, then replays the planned moves the way space.move does: remove, then insert at the 1-based index
function dropAndApply(source, over) {
  const wanted = droppedOrder(dragGroups, source, over);
  if (!wanted) return null;
  const order = [...liveIds];
  for (const { id, index } of planMoves(liveIds, wanted)) {
    order.splice(order.indexOf(id), 1);
    order.splice(index - 1, 0, id);
  }
  assert.deepEqual(order, wanted);
  return order.join(" ");
}

// Within a group: lands after the target moving down, before it moving up
assert.equal(dropAndApply("space:a1", "space:a2"), "a2 a1 a3 solo lib b1 b2");
assert.equal(dropAndApply("space:a1", "space:a3"), "a2 a3 a1 solo lib b1 b2");
assert.equal(dropAndApply("space:a3", "space:a1"), "a3 a1 a2 solo lib b1 b2");

// Whole blocks: group past a solo, solo past a group (hit on its label or any of its spaces), one-entry group
assert.equal(dropAndApply(appRef, "space:solo"), "solo a1 a2 a3 lib b1 b2");
assert.equal(dropAndApply(appRef, "space:lib"), "solo lib a1 a2 a3 b1 b2");
assert.equal(dropAndApply("space:solo", appRef), "solo a1 a2 a3 lib b1 b2");
assert.equal(dropAndApply("space:solo", "space:a2"), "solo a1 a2 a3 lib b1 b2");
assert.equal(dropAndApply("space:lib", "space:a3"), "lib a1 a2 a3 solo b1 b2");
assert.equal(dropAndApply(libRef, "space:solo"), "a1 a2 a3 lib solo b1 b2");
assert.equal(dropAndApply("space:b2", boxRef), "a1 a2 a3 solo lib b2 b1");

// Rejected: another group or block from inside a group, another machine, itself, nothing, or a row that is gone
for (const [source, over] of [
  ["space:a1", "space:lib"],
  ["space:a1", "space:solo"],
  ["space:a1", appRef],
  [appRef, boxRef],
  ["space:solo", "space:b2"],
  ["space:a1", "space:a1"],
  [appRef, "space:a2"],
  ["space:lib", libRef],
  ["space:a1", null],
  ["space:a1", "space:gone"],
  ["space:gone", "space:a1"],
]) assert.equal(droppedOrder(dragGroups, source, over), null, `${source} -> ${over}`);

// A lone space resolves to its whole block, so the target is the whole "lib" group
const lone = dragScope(dragGroups, "space:solo", "space:lib");
assert.equal(lone.items[lone.to].refs[0], libRef);

assert.deepEqual(planMoves(["a", "b"], ["a", "b"]), []);

console.log("space tree checks passed");
