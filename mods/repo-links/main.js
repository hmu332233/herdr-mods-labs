// Side panel: the focused pane's GitHub repository and, when its branch names
// an EDU-1234 issue, the Jira issue. Read when the panel is shown and when
// refresh is pressed, never in the background.

import { View, div, svg } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { theme, focused, spaces, exec, layout, home } from "herdr";

const JIRA = "https://goorm-io.atlassian.net/browse/";

export function links(remote, branch) {
  const m = remote.trim().match(/^(?:[a-z+]+:\/\/)?(?:[^@/]+@)?([^/:]+)[:/](.+?)(?:\.git)?\/?$/i);
  return {
    branch: branch.trim() || null,
    repo: m && m[1].includes("github") ? m[2] : null,
    issue: branch.match(/EDU-\d+/i)?.[0].toUpperCase() ?? null,
  };
}

function find(node, id) {
  if (node?.id === id) return node;
  for (const child of node?.children ?? []) {
    const found = find(child, id);
    if (found) return found;
  }
  return null;
}

function shown() {
  const root = layout();
  return !find(root, "panel")?.hidden && find(root, "panel-body")?.active === "links";
}

export default class RepoLinks extends View {
  // The copy lives on while the panel is hidden: reading the layout is cheap,
  // git runs only when the panel turns visible.
  init(_props, cx) {
    cx.timer.every(300, cx => {
      const now = shown();
      if (now && !this.shown) this.refresh(cx);
      this.shown = now;
    });
  }

  refresh(cx) {
    this.info = null;
    const { cwd, space } = focused() ?? {};
    const on = spaces().find(s => s.id === space)?.machine ?? null;
    const git = (...args) => exec("git", args, { cwd, on, timeout: 5000 }).then(r => r.code === 0 ? r.stdout : "", () => "");
    cx.spawn(async cx => {
      const [remote, branch] = cwd ? await Promise.all([git("remote", "get-url", "origin"), git("branch", "--show-current")]) : ["", ""];
      this.info = { cwd, ...links(remote, branch) };
      cx.notify();
    });
    cx.notify();
  }

  link(id, icon, title, subtitle, url) {
    const t = theme();
    return h_flex().id(id).h(56).flex_none().px(12).gap(12).items_center().rounded(9).border_1().border_color(t.border)
      .when(Boolean(url), el => el.cursor_pointer().hover(s => s.bg(t.hover).border_color(t.accent)).on_click((_e, cx) => cx.open_url(url)))
      .when(!url, el => el.opacity(0.55))
      .child(div().size(32).flex_none().flex().items_center().justify_center().rounded(8).bg(t.raised)
        .child(svg(icon).size(16).text_color(url ? t.foreground : t.muted)))
      .child(v_flex().flex_1().min_w(0).gap(2)
        .child(div().truncate().text_size(13.5).font_semibold().text_color(url ? t.foreground : t.muted).child(title))
        .child(div().truncate().text_size(11.5).text_color(t.muted).child(subtitle)))
      .when(Boolean(url), el => el.child(svg("mods/repo-links/external.svg").size(14).flex_none().text_color(t.muted)));
  }

  render() {
    const t = theme();
    const i = this.info;
    const h = home();
    const where = i?.cwd?.startsWith(h + "/") ? "~" + i.cwd.slice(h.length) : i?.cwd;
    return v_flex().id("repo-links").size_full().min_h(0).rounded(10).overflow_hidden()
      .bg(t.background).border_1().border_color(t.border).text_color(t.foreground).text_size(13)
      .child(h_flex().h(42).flex_none().px(14).gap(8).items_center().border_b(1).border_color(t.border)
        .child(div().flex_1().font_semibold().child("Links"))
        .child(div().id("refresh").size(28).flex_none().flex().items_center().justify_center().rounded(7)
          .text_color(t.muted).hover(s => s.bg(t.hover).text_color(t.foreground))
          .on_click((_e, cx) => this.refresh(cx))
          .child(svg("mods/repo-links/refresh.svg").size(15).when(!i, el => el.spin(900)))))
      .child(v_flex().id("repo-links-body").flex_1().min_h(0).overflow_y_scrollbar().p(14).gap(16)
        .child(v_flex().gap(6)
          .child(h_flex().gap(8).items_center()
            .child(svg("mods/workspace-chrome/git-branch.svg").size(15).flex_none().text_color(t.accent))
            .child(div().flex_1().min_w(0).truncate().text_size(15).font_semibold()
              .child(i ? i.branch ?? "No branch" : "Loading…")))
          .when(Boolean(where), el => el.child(h_flex().gap(8).items_center()
            .child(svg("mods/workspace-chrome/folder.svg").size(15).flex_none().text_color(t.muted))
            .child(div().flex_1().min_w(0).truncate().text_size(12).text_color(t.muted).child(where)))))
        .when(Boolean(i), el => el.child(v_flex().gap(8)
          .child(div().text_size(11).font_semibold().text_color(t.muted).child("OPEN IN"))
          .child(this.link("github", "icons/gh.svg", i.repo ?? "No GitHub remote", "GitHub", i.repo && `https://github.com/${i.repo}`))
          .child(this.link("jira", "mods/repo-links/ticket.svg", i.issue ?? "No EDU issue", "Jira · goorm-io", i.issue && JIRA + i.issue)))));
  }
}
