# Repo Links (`repo-links`)

English | [한국어](README.KR.md)

![GitHub repository and Jira issue links panel](../../images/repo-links.svg)

A side panel that shows links for the focused pane's folder.

- **GitHub**: the repository of the `origin` remote. SSH, HTTPS and SSH host aliases (`git@github-work:...`) are recognized.
- **Jira**: when the branch name contains `EDU-<number>` (case-insensitive), a link to `https://goorm-io.atlassian.net/browse/EDU-<number>`.

Click a row to open it in the browser. The panel reads git only when it opens and when you press the refresh button, never in the background.

Open it with the **Links** button of [`tab-bar`](../tab-bar/README.md). See [Layout](../../README.md#layout-main-custom) for how to apply it.
