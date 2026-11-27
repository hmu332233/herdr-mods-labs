# Pane CWD (`pane-cwd`)

English | [한국어](README.KR.md)

![Before clicking the path and after copying](../../images/pane-cwd.svg)

A mod that extends the default `pane` header: clicking the path in the header copies the full path to the clipboard and shows `"Copied ✓"` in its place for one second. [`layouts/main-cwd.json`](../../layouts/main-cwd.json), a copy of the default `main` layout, uses this mod as its header.

## Apply and revert

```sh
npm run install-mod -- pane-cwd
ln -s "$PWD/layouts/main-cwd.json" ~/.config/herdr-app/layouts/main-cwd.json
herdr-app do layout.switch --name main-cwd
```

To go back to the default layout, run `herdr-app do layout.switch --name main`.
