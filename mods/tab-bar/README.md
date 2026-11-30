# Tab Bar (`tab-bar`)

English | [한국어](README.KR.md)

![Tabs and Files, Changes, and Links buttons](../../images/tab-bar.svg)

A copy of the default `tabs` mod (Herdr 0.1.18) with two changes:

- The `+` button (new tab menu) is removed.
- A **Links** button next to Files and Changes opens the [`repo-links`](../repo-links/README.md) side panel. Whether the panel is open is remembered per space, like Files and Changes.

[`layouts/main-custom.json`](../../layouts/main-custom.json) uses this mod as its tab bar. See [Layout](../../README.md#layout-main-custom) for how to apply it.

> **Note:** Herdr updates do not reach this copy. After an update, compare it with `~/.config/herdr-app/mods/tabs/main.js` and port the changes by hand.
