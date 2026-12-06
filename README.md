# Herdr Mods Labs

English | [한국어](README.KR.md)

A collection of mods for the Herdr app.  
Each mod lives independently in its own `mods/<name>/` directory.

## Install and uninstall

Run the following commands to install or uninstall a mod and to run the tests.

```sh
# Install a mod
npm run install-mod -- agent-switcher

# Uninstall a mod
npm run uninstall-mod -- agent-switcher

# Run tests
npm test
```

- The install command creates a symbolic link under `mods/` in the Herdr app home directory that points to this repository.
- It never overwrites an existing file or another mod with the same name.
- The uninstall command removes only symbolic links that point to this repository.
- The default app home directory is `~/.config/herdr-app`.
- To use a different app home directory, set the `HERDR_APP_HOME` environment variable.
- If you move this repository, reinstall the symbolic links.
- To add a new mod, create `mod.json` and `main.js` under `mods/<name>/`, then run the install command with the new mod's name.

## Layout: `main-custom`

[`layouts/main-custom.json`](layouts/main-custom.json) is a copy of the default `main` layout that uses `pane-cwd` as the pane header, `tab-bar` as the tab bar, and `repo-links` as a side panel.

```sh
npm run install-mod -- pane-cwd
npm run install-mod -- tab-bar
npm run install-mod -- repo-links
ln -s "$PWD/layouts/main-custom.json" ~/.config/herdr-app/layouts/main-custom.json
herdr-app do layout.switch --name main-custom
```

- To go back to the default layout, run `herdr-app do layout.switch --name main`.
- Herdr may not reload linked files when you save them. Switch to another layout and back to load the changes.

## Mods

### [Agent Switcher (`agent-switcher`)](mods/agent-switcher/README.md)

A dialog mod that searches the agents on this machine and jumps straight to one.

![Searching and selecting an agent](images/agent-switcher.svg)

### [Pane CWD (`pane-cwd`)](mods/pane-cwd/README.md)

A mod that shows the pane's space name in the `pane` header and copies the full path to the clipboard when you click the path.

![Before clicking the path and after copying](images/pane-cwd.svg)

### [Tab Bar (`tab-bar`)](mods/tab-bar/README.md)

A copy of the default tab bar with the `+` button removed and a **Links** button added.

![Tabs and Files, Changes, and Links buttons](images/tab-bar.svg)

### [Repo Links (`repo-links`)](mods/repo-links/README.md)

A side panel with the focused pane's GitHub repository and, for `EDU-<number>` branches, the Jira issue.

![GitHub repository and Jira issue links panel](images/repo-links.svg)

### [Tmux Prefix (`tmux-prefix`)](mods/tmux-prefix/README.md)

A `Ctrl+Q` prefix popup for spaces, tabs, panes, and helper commands.
