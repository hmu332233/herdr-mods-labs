# Tmux Prefix (`tmux-prefix`)

English | [한국어](README.KR.md)

A `Ctrl+Q` prefix popup for spaces, tabs, panes, and helper commands. Customized from [`tmux-prefix` in `herdrdev/herdr-layout-examples`](https://github.com/herdrdev/herdr-layout-examples/tree/main/tmux-prefix) with a `Ctrl+Q` prefix, Korean IME physical key fallback, and function bindings.

## Install and run

```sh
npm run install-mod -- tmux-prefix
herdr-app check ~/.config/herdr-app/mods/tmux-prefix
```

## Keybindings

Add these entries to `~/.config/herdr-app/keys.json` so `Ctrl+Q` opens and closes the popup.

```json
{
	"global": {
		"ctrl-q": "mod.open:tmux-prefix"
	},
	"terminal": {
		"ctrl-q": "mod.open:tmux-prefix"
	},
	"mod:tmux-prefix": {
		"ctrl-q": "tmux-prefix.close"
	}
}
```

The popup defines 19 bindings after `Ctrl+Q`.

| Key | Action | Command or behavior | Repeatable |
| --- | --- | --- | --- |
| `n` | New space | `space.new` | No |
| `t` | New tab | `tab.new` | No |
| `v` | Split right | `pane.split` (`direction: "right"`) | No |
| `-` | Split down | `pane.split` (`direction: "down"`) | No |
| `x` | Close pane | `pane.close` | No |
| `h` | Focus left | `pane.go` (`direction: "left"`) | Yes |
| `j` | Focus down | `pane.go` (`direction: "down"`) | Yes |
| `k` | Focus up | `pane.go` (`direction: "up"`) | Yes |
| `l` | Focus right | `pane.go` (`direction: "right"`) | Yes |
| `left` | Previous pane | Cycles to the previous pane in `panes()` order via `pane.focus` | Yes |
| `right` | Next pane | Cycles to the next pane in `panes()` order via `pane.focus` | Yes |
| `up` | Previous sidebar item | `space-tree.prev` when visible, else `space.prev` | Yes |
| `down` | Next sidebar item | `space-tree.next` when visible, else `space.next` | Yes |
| `z` | Zoom pane | `pane.zoom` | No |
| `b` | Toggle sidebar | `layout.toggle` (`id: "sidebar"`) | No |
| `o` | Open in Zed | Runs `zed` in the focused folder | No |
| `p` | Copy terminal ID | Copies `focused().terminal` via `pbcopy` | No |
| `r` | Restart agent | `mod.open` (`name: "agent-restart"`) | No |
| `u` | Switch agent | `mod.open` (`name: "agent-switcher"`) | No |

## Notes

- Press `Esc` or `Ctrl+Q` to close the popup without running a command.
- Repeatable bindings keep the popup open for 500 ms so you can press another key in sequence.
- When a Korean IME produces non-ASCII characters in `e.key_char`, the mod falls back to the physical key `e.key`.
- Optional bindings depend on local tools and mods. Binding `o` requires `zed`, binding `p` uses macOS `pbcopy`, binding `r` opens `agent-restart`, and binding `u` opens `agent-switcher`.
- Original `tmux-prefix` source comes from [`herdrdev/herdr-layout-examples`](https://github.com/herdrdev/herdr-layout-examples/tree/main/tmux-prefix).
