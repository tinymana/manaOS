# ManaOS

A Linux-style operating system in a web page, with Claude running as process 1.

| File | What it holds |
| --- | --- |
| `index.html` | Page, styles, desktop markup |
| `kernel.js` | Filesystem, storage, processes, the Claude core and its tools |
| `shell.js` | The bash-like shell and every command |
| `packages.js` | Bundled apps and the `os` object that apps use |
| `host.js` | The real computer: files, commands, git, approval rules, project data |
| `projects.js` | Projects, the real terminal, the real computer's files |
| `desktop.js` | Windows, dock, dialogs and the built-in apps |
| `vendor/` | xterm.js, the terminal display (MIT) |
| `img/` | Logo, cut into the ribbon and the star |

## Real computers

Installed as a desktop app from the Claude desktop app, and once full access is allowed, ManaOS works on the real computer. Commands that only look run at once. Anything else Claude wants to run asks first (`lookOnly` in `host.js` decides). In a browser or on a phone this layer is off.

Projects are JSON files in `~/Projects`, synced live between devices. Each computer reports the state of its repos in its own file under `~/.config/machines`.

## Running it

There is no build step. Claude, account storage and downloads come from the claude.ai artifact runtime (`window.claude`). Opened anywhere else, ManaOS still runs: files are kept in the browser and Claude is offline.

To run it locally: `python3 -m http.server` in this folder, then open the address it prints.

ManaOS imitates Linux. It does not run Linux programs.
