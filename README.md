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

## Mods

### [Agent Switcher (`agent-switcher`)](mods/agent-switcher/README.md)

A dialog mod that searches the agents on this machine and jumps straight to one.

![Searching and selecting an agent](images/agent-switcher.svg)

### [Pane CWD (`pane-cwd`)](mods/pane-cwd/README.md)

A mod that copies the full path to the clipboard when you click the path in the `pane` header.

![Before clicking the path and after copying](images/pane-cwd.svg)
