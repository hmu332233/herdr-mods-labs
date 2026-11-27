# Agent Switcher (`agent-switcher`)

English | [한국어](README.KR.md)

![Searching and selecting an agent](../../images/agent-switcher.svg)

A mod that searches the agents on this machine and moves you to the selected one. Built against the mod API of Herdr app 0.1.16.

## Install and run

```sh
npm run install-mod -- agent-switcher
herdr-app check ~/.config/herdr-app/mods/agent-switcher
herdr-app do mod.open --name agent-switcher
```

## Usage

- Type a search term to find an agent.
- Press `↑`/`↓` and `Enter`, or click an item, to move to that agent.
- Press `Esc` to close the window.
- To bind a shortcut, check your existing settings for key conflicts, then add your key with `"mod.open:agent-switcher"` to the `global` section of `~/.config/herdr-app/keys.json`.

> **Note:** In the sidebar's `priority` sort, the order among agents in the same state is approximated with the change sequence (`seq`) that the app exposes. The sidebar's internal state-change timestamps are not exposed to other mods, so the order may differ from the actual sidebar.
