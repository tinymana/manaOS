# ManaOS

A Linux-style operating system in a web page, with Claude running as process 1.

| File | What it holds |
| --- | --- |
| `index.html` | Page, styles, desktop markup |
| `kernel.js` | Filesystem, storage, processes, the Claude core and its tools |
| `shell.js` | The bash-like shell and every command |
| `packages.js` | Bundled apps and the `os` object that apps use |
| `desktop.js` | Windows, dock, dialogs and the built-in apps |
| `img/` | Logo, cut into the ribbon and the star |

There is no build step. Claude, account storage and downloads come from the claude.ai artifact runtime (`window.claude`). Opened anywhere else, ManaOS still runs: files are kept in the browser and Claude is offline.

To run it locally: `python3 -m http.server` in this folder, then open the address it prints.

ManaOS imitates Linux. It does not run Linux programs.
