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
| `float.js` | The session that follows you between devices |
| `day.js` | My Day, watching, routines, alerts, ideas, looking at the screen |
| `desktop.js` | Windows, dock, dialogs and the built-in apps |
| `vendor/` | xterm.js, the terminal display (MIT) |
| `img/` | Logo, cut into the ribbon and the star |

## Real computers

Installed as a desktop app from the Claude desktop app, and once full access is allowed, ManaOS works on the real computer. Commands that only look run at once. Anything else Claude wants to run asks first (`lookOnly` in `host.js` decides). In a browser or on a phone this layer is off.

Projects are JSON files in `~/Projects`, synced live between devices. Each computer reports the state of its repos in its own file under `~/.config/machines`.

## The floating session

Each device saves its open windows, drafts and folders to `~/.config/sessions`. The newest session is picked up on the next device. Real paths are stored relative to a project or the home folder, so they open in the right place on another machine. Windows that need a computer wait while you are on a phone.

## Watching and routines

Watching is off until the person at the computer turns it on, applies to that computer only, and always shows in the top bar. It records app names and minutes. It never records window titles, keys or screen contents, and password managers appear as "Private". Records are private to the account and kept for about two weeks.

Routines are JSON files in `~/Routines`. Triggers are checked locally and cost nothing. A routine that uses Claude raises an alert and waits for a tap. A routine that runs a command must be approved once on each computer.

## Running it

There is no build step. Claude, account storage and downloads come from the claude.ai artifact runtime (`window.claude`). Opened anywhere else, ManaOS still runs: files are kept in the browser and Claude is offline.

To run it locally: `python3 -m http.server` in this folder, then open the address it prints.

ManaOS imitates Linux. It does not run Linux programs.
