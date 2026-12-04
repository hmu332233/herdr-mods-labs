// Side panel: GitHub repo, current branch PR (state + CI), and Jira issue.
// Reuses Herdr's live pane branch + per-repo cache for 0ms reopen,
// refreshing PR status in the background only when opened or clicked.

import { View, div, svg } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { theme, focused, spaces, panes, exec, layout, home, checking } from "herdr";

const JIRA = "https://goorm-io.atlassian.net/browse/";
const SKIP_PR = new Set(["main", "master", "develop"]);
const PR_FIELDS = "number,title,url,state,isDraft,statusCheckRollup";
const FAIL_CHECK = /^(FAILURE|ERROR|TIMED_OUT|CANCELLED|ACTION_REQUIRED|STARTUP_FAILURE)$/i;
const WAIT_CHECK = /^(PENDING|EXPECTED)$/i;

export function links(remote, branch) {
  const m = remote.trim().match(/^(?:[a-z+]+:\/\/)?(?:[^@/]+@)?([^/:]+)[:/](.+?)(?:\.git)?\/?$/i);
  return {
    branch: branch.trim() || null,
    repo: m?.[1].includes("github") ? m[2] : null,
    issue: branch.match(/EDU-\d+/i)?.[0].toUpperCase() ?? null,
  };
}

function checkStatus(rollup) {
  if (!Array.isArray(rollup) || !rollup.length) return null;
  if (rollup.some(c => FAIL_CHECK.test(c?.conclusion || c?.state || ""))) return "Checks failed";
  if (rollup.some(c => (c?.status && c.status !== "COMPLETED") || WAIT_CHECK.test(c?.state || ""))) return "Checks running";
  return "Checks passed";
}

export function parsePr(raw) {
  let pr;
  try { pr = JSON.parse(raw); } catch { return null; }
  if (!pr?.url || !pr?.number) return null;

  const state = pr.isDraft ? "Draft" : pr.state ? pr.state[0] + pr.state.slice(1).toLowerCase() : null;
  return {
    title: pr.title ? `#${pr.number} ${pr.title}` : `#${pr.number}`,
    url: pr.url,
    subtitle: ["Pull Request", state, checkStatus(pr.statusCheckRollup)].filter(Boolean).join(" · "),
  };
}

const find = (node, id) =>
  node?.id === id ? node : (node?.children ?? []).reduce((hit, child) => hit || find(child, id), null);

const isOpen = () => {
  const root = layout();
  return !find(root, "panel")?.hidden && find(root, "panel-body")?.active === "links";
};

export default class RepoLinks extends View {
  init(_props, cx) {
    this.remotes = new Map();
    this.prs = new Map();
    if (checking()) return;
    cx.timer.every(300, cx => {
      const open = isOpen();
      if (open && !this.open) this.refresh(cx);
      this.open = open;
    });
  }

  refresh(cx, force = false) {
    const seq = (this.seq = (this.seq ?? 0) + 1);
    const focus = focused();
    const cwd = focus?.cwd ?? null;
    if (!cwd) { this.info = { cwd: null }; cx.notify(); return; }

    const on = spaces().find(s => s.id === focus.space)?.machine ?? null;
    const key = `${on ?? ""}:${cwd}`;
    const cachedRemote = force ? null : this.remotes.get(key) ?? null;
    const liveBranch = force ? null : panes().find(p => p.pane === focus.pane)?.branch ?? null;
    const run = (cmd, args, ms) => exec(cmd, args, { cwd, on, timeout: ms }).then(r => (r.code === 0 ? r.stdout : ""), () => "");
    const getPr = () => run("gh", ["pr", "view", "--json", PR_FIELDS], 8000);

    // Kick off gh in parallel with git whenever we already know it's a feature branch.
    const earlyPr = liveBranch && !SKIP_PR.has(liveBranch) ? getPr() : null;

    const show = (remote, branch) => {
      const base = { cwd, ...links(remote, branch) };
      const prKey = `${key}:${base.branch}`;
      const wantPr = Boolean(base.repo && base.branch && !SKIP_PR.has(base.branch));
      const pr = force ? null : this.prs.get(prKey) ?? null;
      this.info = { ...base, pr, prLoading: wantPr && !pr };
      cx.notify();
      return { wantPr, prKey };
    };

    const loadPr = (cx, prKey) => cx.spawn(async cx => {
      const pr = parsePr(await (earlyPr ?? getPr()));
      if (seq !== this.seq) return;
      pr ? this.prs.set(prKey, pr) : this.prs.delete(prKey);
      this.info = { ...this.info, pr, prLoading: false };
      cx.notify();
    });

    // Fast path: cached remote + live branch -> instant render, 0 git calls.
    if (cachedRemote && liveBranch) {
      const { wantPr, prKey } = show(cachedRemote, liveBranch);
      if (wantPr) loadPr(cx, prKey);
      return;
    }

    // Cold path: fetch missing git info, then load PR.
    this.info = null;
    cx.notify();
    cx.spawn(async cx => {
      const [remote, branch] = await Promise.all([
        cachedRemote ?? run("git", ["remote", "get-url", "origin"], 5000),
        liveBranch ?? run("git", ["branch", "--show-current"], 5000),
      ]);
      if (seq !== this.seq) return;
      if (remote) this.remotes.set(key, remote);
      const { wantPr, prKey } = show(remote, branch);
      if (wantPr) loadPr(cx, prKey);
    });
  }

  render() {
    const colors = theme();
    const info = this.info;
    const homeDir = home();
    const cwdLabel = info?.cwd?.startsWith(homeDir + "/") ? "~" + info.cwd.slice(homeDir.length) : info?.cwd;

    const row = (icon, text, color, isTitle = false) => h_flex().gap(8).items_center()
      .child(svg(icon).size(15).flex_none().text_color(color))
      .child(div().flex_1().min_w(0).truncate().text_size(isTitle ? 15 : 12)
        .when(isTitle, el => el.font_semibold()).text_color(isTitle ? colors.foreground : colors.muted).child(text));

    const card = ([id, icon, title, subtitle, url]) => h_flex().id(id).h(56).flex_none().px(12).gap(12).items_center()
      .rounded(9).border_1().border_color(colors.border)
      .when(Boolean(url), el => el.cursor_pointer().hover(s => s.bg(colors.hover).border_color(colors.accent)).on_click((_e, cx) => cx.open_url(url)))
      .when(!url, el => el.opacity(0.55))
      .child(div().size(32).flex_none().flex().items_center().justify_center().rounded(8).bg(colors.raised)
        .child(svg(icon).size(16).text_color(url ? colors.foreground : colors.muted)))
      .child(v_flex().flex_1().min_w(0).gap(2)
        .child(div().truncate().text_size(13.5).font_semibold().text_color(url ? colors.foreground : colors.muted).child(title))
        .child(div().truncate().text_size(11.5).text_color(colors.muted).child(subtitle)))
      .when(Boolean(url), el => el.child(svg("mods/repo-links/external.svg").size(14).flex_none().text_color(colors.muted)));

    const cards = info ? [
      ["github", "icons/gh.svg", info.repo ?? "No GitHub remote", "GitHub", info.repo && `https://github.com/${info.repo}`],
      ["pr", "mods/repo-links/pull-request.svg", info.pr?.title ?? (info.prLoading ? "Checking PR…" : "No pull request"), info.pr?.subtitle ?? "Pull Request", info.pr?.url],
      ["jira", "mods/repo-links/ticket.svg", info.issue ?? "No EDU issue", "Jira · goorm-io", info.issue && JIRA + info.issue],
    ] : [];

    return v_flex().id("repo-links").size_full().min_h(0).rounded(10).overflow_hidden()
      .bg(colors.background).border_1().border_color(colors.border).text_color(colors.foreground).text_size(13)
      .child(h_flex().h(42).flex_none().px(14).gap(8).items_center().border_b(1).border_color(colors.border)
        .child(div().flex_1().font_semibold().child("Links"))
        .child(div().id("refresh").size(28).flex_none().flex().items_center().justify_center().rounded(7)
          .text_color(colors.muted).hover(s => s.bg(colors.hover).text_color(colors.foreground))
          .on_click((_e, cx) => this.refresh(cx, true))
          .child(svg("mods/repo-links/refresh.svg").size(15).when(!info || info.prLoading, el => el.spin(900)))))
      .child(v_flex().id("repo-links-body").flex_1().min_h(0).overflow_y_scrollbar().p(14).gap(16)
        .child(v_flex().gap(6)
          .child(row("mods/workspace-chrome/git-branch.svg", info ? info.branch ?? "No branch" : "Loading…", colors.accent, true))
          .when(Boolean(cwdLabel), el => el.child(row("mods/workspace-chrome/folder.svg", cwdLabel, colors.muted))))
        .when(Boolean(info), el => el.child(v_flex().gap(8)
          .child(div().text_size(11).font_semibold().text_color(colors.muted).child("OPEN IN"))
          .children(cards.map(card)))));
  }
}
