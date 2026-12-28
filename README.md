# herdr-swarm-kit

[简体中文](README.zh-CN.md)

A multi-tool software development team kit built around a shared board in herdr-core (`hc`). It supports **Codex**, **Antigravity (`agy`)**, and **Pi** (open-weight models via an aggregator) for web, mobile, backend, desktop, automation, and infrastructure work. Roles describe responsibilities and do not require a particular framework.

> **Why Codex + agy + Pi?** This setup drops Claude Code (no subscription) and pairs Codex (`gpt-6.2-sol`), Pi (open-weight models such as `glm-5.4`, `kimi-k3.1-pro`, `qwen4-max`, `deepseek-v4.1-flash`), and Antigravity (`gemini-4-neon-high`, reserved for real browser/desktop verification).

## Roles

| Role | Responsibility |
|---|---|
| `pm` | Plans the task, decides team size/roles/models autonomously without requiring the user to micromanage, assigns clear file boundaries, coordinates reviews/QA, and closes the run with `@all [done]`. |
| `senior` | Technical lead for architecture decisions, data and API contracts, core modules, integration, migrations, and high-risk implementation. |
| `engineer` | Implements assigned application features, including pages, components, services, validation, states, and relevant tests. |
| `designer` | Defines user stories, interaction flows, acceptance scenarios, field examples, seed or test data, and product copy. |
| `reviewer` | Reads code and project artifacts, runs relevant checks, and reports evidence-based findings without editing product code. |
| `qa` | Runs acceptance flows and checks behavior, permissions, errors, responsive behavior, compatibility, and directly relevant performance risks. |
| `visual` | Designs UI/UX/UE visuals, design-system details, and required image or icon assets. |
| `architect` | Optional cross-system architecture support for boundaries, migrations, integration, and long-term technical decisions. |

Roles are a responsibility catalog, not a required headcount. The PM decides how many members to spawn and which CLI/model to assign based on task complexity and risk.

## Requirements

- herdr-core and `hc`
- Herdr desktop app (`herdr-app`) for the board panel
- Python 3 (standard library only)
- Signed-in Codex, `agy`, and Pi CLIs

Verified model IDs and recommended uses are listed in [`swarm/MODELS.md`](swarm/MODELS.md). Confirm available IDs with `agy models`, `pi --list-models`, and `~/.codex/config.toml` after switching machines.

## Use from any project

Link `swarm/swarm` onto your `PATH` (for example `~/.local/bin/swarm`), and install the `swarm-board` skill so any project session can spin up a swarm without referencing this repository manually:

```sh
ln -sfn "$(pwd)/swarm/swarm" ~/.local/bin/swarm
```

The script resolves `RULES.md` and `roles/` from its real path, so the symlink works from any directory.

## How the parts map

| Swarm feature | How it is done here |
|---|---|
| Shared board | A herdr-core shared document (`swarm-board`, `doc.get` / `doc.set` over `hc connect`). Every write carries the version it read; if two members write at once, the later one retries after rereading, so nothing is overwritten |
| `@name` wakes someone | `swarm post` types the post into each named member's terminal with `hc send` |
| Waiting for a post | `swarm wait` subscribes to `hc events --doc swarm-board` (`--version V` wakes on any write; used by the panel) |
| Who is busy, who is waiting | State reported by each CLI itself (OSC 7501), shown by `swarm status` and the Herdr sidebar |
| Adding and removing members | `swarm add` (`hc run --bg`) / `swarm kill`. Optional `--model` and `--thinking` pick the model and reasoning level for that member |
| Board view | Herdr mod `swarm/herdr-mod/swarm-board`, or `swarm watch` in any terminal without the mod |

## Commands

```sh
swarm init --title "Implement profile editing" --agent codex [--model <model>]
swarm add <name> --agent codex|agy|pi --role <role> [--model <model>] [--thinking <level>] "<brief>"
swarm post "@pm [done] Profile API and page complete; files changed and tests passed"
swarm read [--since N] [--last N] [--json]
swarm wait [--since N] [--for NAME] [--timeout S] [--any]
swarm status [--json]
swarm watch        # live terminal board when you are not using the Herdr mod
swarm kill <name>
swarm reset        # clears the board (does not kill terminals)
```

Key protocol rules (see [`swarm/RULES.md`](swarm/RULES.md)):

- Only a **leading** `@name` wakes that member via `hc send`. Mentions in the middle of a message do not wake anyone.
- Finished work must start with `@pm [done]` so the board panel settles task progress; blockers use `@pm [blocked]`.
- Members stop after posting instead of looping or running `sleep` / `swarm wait`.
- Only the PM runs `swarm add` / `swarm kill`, and closes the run with `swarm post "@all [done] ..."`.

`EXAMPLE.md` contains a framework-neutral full-stack task brief with EARS-style observable acceptance criteria.

## CLI notes under `hc`

- **Codex**: runs with `codex --no-daemon -s workspace-write -c sandbox_workspace_write.network_access=true` (optional `-m <model>` and `-c model_reasoning_effort=<level>`). Without `network_access=true`, Codex's sandbox cannot reach `hc`. Its folder-trust prompt reports no status, so `swarm status` and `swarm watch` inspect the screen text to detect it.
- **Antigravity** (`agy -i`): asks before trusting a folder or running board commands; messages arriving while busy are queued until the current turn finishes. Quota is limited, so reserve `agy` for real browser/desktop verification.
- **Pi**: runs interactively (`pi --no-session` without `--print`), keeping the terminal alive so follow-up `@name` messages from `hc send` wake it normally. Supports `--model` and `--thinking`.
- **Restarting an exited member**: an exited CLI remains listed on the board. Run `swarm kill <name>`, then `swarm add <name> ...` again.

## Install the board panel

The board panel is a Herdr mod that lives in `~/.config/herdr-app/mods/swarm-board` with its own copy of `swarm/swarm`, `RULES.md`, `MODELS.md`, and `roles/`, so it runs independently of this repository's location.

1. Copy the mod and link (recommended, avoids drift) or copy the runtime files:

```sh
MOD="$HOME/.config/herdr-app/mods/swarm-board"
mkdir -p "$MOD"
cp swarm/herdr-mod/swarm-board/main.js swarm/herdr-mod/swarm-board/mod.json "$MOD/"
ln -sfn "$(pwd)/swarm" "$MOD/swarm"   # avoids dual-copy drift; if you move this repo, copy instead
```

If you prefer a standalone copy that does not point back at this repository:

```sh
mkdir -p "$MOD/swarm"
cp swarm/swarm swarm/RULES.md swarm/MODELS.md "$MOD/swarm/"
cp -R swarm/roles "$MOD/swarm/"
chmod +x "$MOD/swarm/swarm"
```

2. Validate the mod:

```sh
herdr-app check "$MOD"
herdr-app status        # errors should be empty
```

3. Dock it in a personal layout:

```sh
herdr-app do layout.clone --name main --as swarm-dock
```

Edit `~/.config/herdr-app/layouts/swarm-dock.json`:

- In `panel`, remove `"hidden": true` and set `"size": { "px": 480 }`.
- In `panel-body`'s `children`, append `{ "id": "swarm-board", "type": "block", "content": { "mod": "swarm-board" } }` and set `"active": "swarm-board"`.

The change applies immediately. Switch back with `herdr-app do layout.switch --name main`. You can also open the panel beside the current pane with `herdr-app do pane.split '{"direction":"right","mod":"swarm-board"}'`, or in its own tab via `herdr-app do tab.new --mod swarm-board`.

### How tasks are counted

A PM post that names a member counts as one task for that member. That member's next `[done]` post settles all of its earlier open tasks. The PM's closing `@all [done]` post settles everything still open (members often answer a small follow-up fix without `[done]`) and tells every member to stop without replying, so the board ends cleanly on it.

The relationship graph uses a **left-trunk vertical tree** with rounded-rectangle member cards, animated breathing/ripple connection ports, and a dedicated **right-hand arc lane** for comet-trail peer message animations, alongside timeline replay, mentions counts, overview, board, and members views.

## Files

| Path | Contents |
|---|---|
| `swarm/swarm` | Board and member CLI |
| `swarm/RULES.md` | Collaboration and protocol rules |
| `swarm/MODELS.md` | Verified CLI/model guide for the PM |
| `swarm/roles/` | Core and optional role instructions |
| `swarm/herdr-mod/swarm-board/` | Herdr board panel mod |
| `EXAMPLE.md` | Framework-neutral task brief example |

## License

[MIT](LICENSE)
