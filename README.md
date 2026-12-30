# herdr-team

基于 herdr-core（`hc`）按 Herdr Space 隔离的共享工作空间多工具软件开发团队模板。当前支持 **Antigravity（`agy`）**、**Pi**（第三方聚合免费开源大模型）和 **Codex**（按需兜底），适用于网站、移动应用、后端服务、桌面软件、自动化和基础设施任务。角色按工作职责组织，不绑定固定技术栈。

> **资源策略**：以 **Antigravity（`agy` Ultra，仅限 Gemini 系列）** 担任独立 PM、高风险核心开发、架构与实机验收，以 **Pi（免费开源聚合模型，短名自动适配本机供应商）** 承担主力编码、设计、文档与常规审查，**Codex（`gpt-6.2-sol`，按量付费）** 仅作为按需兜底。

## 团队面板（Team panel）

<p>
  <img src="docs/team-panel.png" width="24%" alt="全员完成态：PM 与四名成员卡片全部满格绿条，左侧树干显示层级关系">
  <img src="docs/team-panel-message.png" width="24%" alt="成员消息态：全栈工程师向代码审查与测试验收发送消息，右侧专属通道展示分层弧线与连接点波纹">
  <img src="docs/team-panel-approval.png" width="24%" alt="待审批态：测试验收卡片为琥珀色虚线框，顶部显示审批提示条">
  <img src="docs/team-panel-empty.png" width="24%" alt="启动前空态：深色自适应的虚线圆角矩形树形空位">
</p>

从左到右：全员完成（`已完成 4/4`、全部绿卡满进度）；成员间发消息（右侧专属通道分层弧线、箭头与连接点波纹动画）；成员待审批（顶部「测试验收在等你同意」提示条与琥珀虚线卡片）；启动前空态。

## 角色

| 角色 | 用途 | 推荐工具与模型 |
|---|---|---|
| `pm` 项目经理 | 读取目标与约束，**自主决定团队人数、角色和模型**（无需用户干预），拆分文件边界、转交审查/验收，最后发 `@all [done]` 结束任务 | `agy` + `gemini-4-neon-high`（`team start` 默认） |
| `senior` 技术负责人 | 处理架构、数据与接口契约、核心模块、集成、迁移和高风险实现 | 高风险：`agy` + `gemini-4-neon-high`；常规核心：`pi` + `kimi-k3.1-pro`；极端疑难兜底 `codex` |
| `engineer` 全栈工程师 | 实现被分配的页面、组件、服务、校验、状态和相关测试 | `pi` + `glm-5.4`、`qwen4-max` 或 `deepseek-v4.1-flash` |
| `designer` 产品与交互设计师 | 负责用户故事、交互流程、验收场景、字段示例、种子或测试数据和产品文案 | `pi` + `qwen4-max`（可读图/视频）或 `deepseek-v4.1-flash` |
| `reviewer` 代码审查 | 只读代码和项目产物，运行检查并报告有证据的问题，不改产品代码 | 常规：`pi` + `kimi-k3.1-pro`；快审：`deepseek-v4.1-flash`；高风险：`agy` + `gemini-4-neon-high` |
| `qa` 测试验收 | 按验收标准跑完整流程，检查权限、错误、响应式、兼容性和直接相关的性能风险 | 实机（浏览器/桌面）：`agy` + `gemini-4-neon-high`；纯后端/自动化：`pi` + `deepseek-v4.1-flash` |
| `visual` 视觉设计师 | 负责 UI、UX、UE 视觉、设计系统和图片或图标资产 | 规范/原型图/录屏理解：`pi` + `qwen4-max`；高保真视觉审查：`agy` + `gemini-4-neon-high` |
| `architect` 架构师 | 按需提供跨系统架构、迁移和集成支持 | `agy` + `gemini-4-neon-high`（或 `-xhigh`）；第二意见：`pi` + `kimi-k3.1-pro` |

角色是职责目录，不是必须凑齐的人数。

## 分工优先级与原则

**资源优先级**：优先用免费和已订阅包月的算力，把按量付费的留给兜底。

1. **Pi（免费，主力）**：日常开发、分析、文档与常规审查优先交给 Pi。
2. **Antigravity `agy`（Ultra 包月，仅 Gemini 系列）**：用于独立 PM、高风险核心实现、跨系统架构、高风险审查、浏览器/桌面实机验收与高保真视觉审查。
3. **Codex（按量付费，仅兜底）**：只在 `agy` 与 `pi` 都解决不了的极端底层排错，或用户明确指定时启用。

**分工原则**：

- **PM 自主决策**：团队人数、角色和模型由 PM 根据任务规模、模块耦合度和风险决定，用户不干预。不为了凑角色硬开成员，也不把本该并行或独立验证的工作全塞给一个人。
- **先划边界再派工**：先定接口契约和文件范围（两人不改同一文件），再启动成员；任务说明要写清负责文件、禁止改动范围、依赖接口、验证方式和完成标准。
- **角色不绑定工具**：`senior`、`engineer`、`designer`、`reviewer`、`qa`、`visual`、`architect` 只是职责入口，同一成员可兼任的职责在任务说明里写明即可。
- **审查与实现分开**：`reviewer` 只读不改产品代码，`qa` 只验证不代修；审查或验收发现问题一律退回原作者。
- **异构交叉审查**：写码主力是 `glm-5.4` / `qwen4-max` 时，审查优先用 `kimi-k3.1-pro`（常规）或 `agy` + `gemini-4-neon-high`（高风险），避免同一模型的盲区。
- **只开需要的成员**：人数与模型都按任务实际需要决定；成员空闲且仍有待办时由 PM 点名指派。

## 依赖环境

- herdr-core 和 `hc`
- Herdr 桌面应用（`herdr-app`，团队面板用）
- Python 3（仅标准库）
- 已登录的 Codex、`agy` 和 Pi 命令行工具

已核对的模型 ID 与分工建议见 [`team/MODELS.md`](team/MODELS.md)。换机器后可直接运行 `team models` 查看当前机器 `agy` / `pi` / `codex` 实际可用列表。

**跨机器 Pi 模型短名自动解析**：Pi 的模型名统一写逻辑短名（如 `glm-5.4`、`kimi-k3.1-pro`、`qwen4-max`、`deepseek-v4.1-flash`），`team start` / `team add` 启动 `pi` 时会自动按以下优先级解析为本机供应商完整 ID：

1. 本机自定义映射 `~/.config/herdr-team/models.json`（不进 git，如 `{"pi": {"glm-5.4": "provider/model"}}`）；
2. 环境变量 `TEAM_PI_PREFIX`（如 `TEAM_PI_PREFIX=magpie/auto/`）；
3. 自动探测 `pi --list-models`：精确匹配 → 尾段匹配（优先 `auto/` 组）→ 子串匹配（优先 `auto/` 组）。

## 在任意项目里使用

将 `team/team` 软链到 `PATH`（例如 `~/.local/bin/team`），并配合 `herdr-team` skill，即可在其他项目的会话里直接启动团队：

```sh
ln -sfn "$(pwd)/team/team" ~/.local/bin/team
```

脚本按自身真实路径定位 `RULES.md` 和 `roles/`，在任意目录调用都生效。

## 机制对照

| 团队能力 | 本仓库实现方式 |
|---|---|
| 共享工作空间 | 按 Herdr Space 自动隔离（解析优先级：`-w/--workspace` > `TEAM_WORKSPACE` > `herdr.space` > 旧 `TEAM_CHANNEL` 兼容 > 目录哈希回退）。写路径使用 herdr-core 共享文档乐观锁（经 `hc connect` 调 `doc.get` / `doc.set`，文档名按工作空间确定性映射为 `<=32` 字符合法名）；每次写入成功后原子落盘镜像 `~/.config/herdr-team/workspaces/<id>.json`（可用 `TEAM_STATE_DIR` 覆盖） |
| `@名字` 唤醒 | `team post` 通过 `hc send` 将消息发送到被点名成员的终端 |
| 实时面板监听（CQRS） | `team-panel` 按 Space 维护独立槽位，本地 Space 直接用 Herdr 原生 `watchFolder` + `readTextFile` 监听镜像文件（零常驻 Python 子进程）；远端 Space 在激活态按 2 秒轻量轮询远端镜像。`team wait` 仍保留供命令行脚本订阅 `hc events` |
| 状态感知 | 各 CLI 上报的状态（OSC 7501），由 `team status`、`team workspaces` 与 Herdr 侧栏展示 |
| 加减成员 | `team add`（`hc run --bg`，终端名按工作空间加哈希后缀避免全局重名）/ `team kill`，支持可选 `--model` 与 `--thinking` |
| 团队面板 | Herdr Mod `team/herdr-mod/team-panel`（顶部按当前 Space 显示工作空间名与任务标题；多个同名 Space 时自动展示 `#<序号> · <短ID>`，分支不同时展示 `<分支名> · <短ID>`，点击可复制完整工作空间 ID 供 `team -w` 使用），不装 Mod 时也可用 `team watch` |

## 常用命令

```sh
# 推荐：从任意现有会话一键拉起独立 PM 会话并启动团队（默认 agy + gemini-4-neon-high）
team start --title "实现账户资料编辑" [-w <工作空间>] [--agent agy|pi|codex] [--model <模型名>] [--thinking <级别>] [--cwd <目录>] [--force] "<任务需求>"

# 将当前会话自身登记为 PM（仅在专门为任务新开的会话中使用）
team init --title "实现账户资料编辑" [-w <工作空间>] --agent agy [--model <模型名>]

team add <名字> [-w <工作空间>] --agent agy|pi|codex --role <角色> [--model <模型名>] [--thinking <级别>] "<任务说明>"
team models [--agent agy|pi|codex] [--json]   # 查看本机可用模型与 Pi 短名解析结果
team post [-w <工作空间>] "@pm [done] 已完成：改动文件 ...，测试命令与结果 ..."
team read [-w <工作空间>] [--since N] [--last N] [--json]
team wait [-w <工作空间>] [--since N] [--for NAME] [--timeout S] [--any]
team status [-w <工作空间>] [--json]
team workspaces [--json]                     # 查看所有活跃的团队工作空间
team watch [-w <工作空间>]                   # 不装 Mod 时，可在终端里实时看团队消息
team kill [-w <工作空间>] <名字>
team reset [-w <工作空间>]                   # 清空当前工作空间消息与镜像（不动终端）
```

核心协议（详见 [`team/RULES.md`](team/RULES.md)）：

- 只有消息**开头**的 `@名字` 会通过 `hc send` 唤醒成员；正文里的 `@名字` 不会唤醒。
- 完成工作必须发 `@pm [done]`（面板依赖 `[done]` 结算任务进度）；阻塞发 `@pm [blocked]`。
- 发完消息即结束本轮，禁止 `sleep` / 死循环 / 自行 `team wait` 轮询。
- 只有 PM 能调用 `team add` / `team kill`；结束时由 PM 发 `team post "@all [done] ..."` 通知全员停止。
- **多 Space 并行**：每个 Herdr Space 自动拥有独立工作空间与本地镜像，切走 Space 后后台团队继续运行；在同一仓库开多个 Space 并行开发时，建议配合 `git worktree` 隔离工作树。
- **向后兼容**：显式设置 `TEAM_CHANNEL=<旧名>` 时仍可读写历史旧频道文档。

`EXAMPLE.md` 提供了一个与技术栈无关的 EARS 风格示例任务。

## 各 CLI 在 `hc` 下实测注意事项

- **Codex**：以 `codex --no-daemon -a never` 启动（支持可选 `-m` 与 `-c model_reasoning_effort=<级别>`；交互式 `codex` 暂不支持 `--effort`）。沙箱按 `TEAM_CODEX_SANDBOX` > `~/.codex/config.toml` 中的 `danger-full-access` > 默认 `workspace-write`（自动开启 `network_access=true` 以连通 `hc`）决策，并传入会话级 TOML inline table `-c projects={...}`（覆盖工作目录、`realpath` 与 `.git` 根目录）跳过未信任 Git 仓库弹窗而不改写 `config.toml`；若仍出现信任弹窗，因不回报表状态，`team status` / `team watch` 会读取终端画面识别卡住。
- **Antigravity**：检测到 `agy-bar` 可执行时自动走 `agy-bar run --from-hook --`（前置剥离 `AGY_BAR_PROXY_WRAPPER` / `AGY_BAR_WRAPPER_PID` 防递归报错，未安装时回退原始 `agy`），并传入 `--dangerously-skip-permissions`、会话级 `--settings`（临时合并 `trustedWorkspaces`，不改写 `settings.json`）与 `--add-dir <team目录> -i`；Gemini 模型传 `--thinking` 时自动映射为模型档位后缀（避免 `--effort` 报错）；跨项目也能直接读取 `RULES.md` / `MODELS.md` / `roles/*.md`，工作中收到的消息会排队等待当前轮结束。
- **Pi**：以交互式常驻会话启动（`pi --no-session`，**不使用 `--print`**），确保后续 `@名字` 唤醒可以持续多轮协作。支持 `--model` 与 `--thinking`。
- **重新拉起已退出的成员**：已退出的成员仍保留在成员名单里，先 `team kill <名字>`，再重新 `team add`。

## 安装团队面板（含右上角 Team 开关与窗格头终端编号）

仓库已包含完整可移植的 Herdr Mod 套件：`team-panel`（右侧团队面板，自动回退 `PATH` 上的 `team`）、`team-tabs`（克隆自 `sheet-tabs`，右上角新增一键展开/收起侧栏的 **`Team`** 按钮）、`team-pane`（克隆自 `sheet-pane`，在窗格标题栏显示 `hc` 终端编号，远端机器自动带 `<machine>/` 前缀并支持点击复制）以及配套布局 `team.json`。

### 一键安装（推荐）

```sh
# 自包含拷贝模式（默认，不留软链；移动或删除仓库也不影响 Herdr）并自动 check + 切换布局
./team/team mod install --switch

# 开发调试模式（软链到仓库文件，热重载且不污染仓库目录）
./team/team mod install --link --switch

# 仅校验已安装的 3 个 Mod
./team/team mod check
```

### 导出便携包（跨机器迁移）

```sh
./team/team mod pack /tmp/herdr-team-bundle --check
# 将导出目录合并拷贝到目标机器的 ~/.config/herdr-app/（或 $HERDR_APP_HOME）
cp -R /tmp/herdr-team-bundle/. ~/.config/herdr-app/
herdr-app do layout.switch --name team
```

导出目录采用 Herdr 原生结构（`layouts/team.json` + `mods/{team-panel,team-tabs,team-pane}/`），零软链且已内置运行所需的 `team`、`RULES.md`、`MODELS.md` 与 `roles/`（不会递归拷贝 `herdr-mod/`）。

- **窗格头终端编号（`team-pane`）**：位于窗格标题「名称」之后、「路径 · 分支」之前（本机如 `t111`，远端如 `homemac/t17`）。点击编号徽章即可复制完整地址；可在 **`Settings → Look → Terminal IDs`** 随时开关显示。
- 切换后右上角会出现 **`Files  Changes  Team`** 三个按钮，点击 **`Team`** 即可随时打开/关闭右侧 Team 侧栏，并且切换 Space 时会记住各自选中的面板。

<details>
<summary>手动拷贝备选步骤</summary>

```sh
HERDR="$HOME/.config/herdr-app"
mkdir -p "$HERDR/mods/team-panel/team" "$HERDR/mods/team-tabs" "$HERDR/mods/team-pane" "$HERDR/layouts"

cp team/herdr-mod/team-panel/main.js team/herdr-mod/team-panel/mod.json "$HERDR/mods/team-panel/"
cp team/team team/RULES.md team/MODELS.md "$HERDR/mods/team-panel/team/"
cp -R team/roles "$HERDR/mods/team-panel/team/"
cp team/herdr-mod/team-tabs/main.js team/herdr-mod/team-tabs/sidebar.js team/herdr-mod/team-tabs/mod.json team/herdr-mod/team-tabs/*.svg "$HERDR/mods/team-tabs/"
cp team/herdr-mod/team-pane/main.js team/herdr-mod/team-pane/mod.json "$HERDR/mods/team-pane/"
cp team/herdr-mod/layouts/team.json "$HERDR/layouts/team.json"

herdr-app check "$HERDR/mods/team-panel"
herdr-app check "$HERDR/mods/team-tabs"
herdr-app check "$HERDR/mods/team-pane"
herdr-app do layout.switch --name team
herdr-app status        # errors 应为空
```

</details>

保存后若右侧栏仍未出现（文件改了但界面不变），多半是**运行时节点状态覆盖**：Herdr 会把面板的隐藏/宽度记录在 `~/.config/herdr-app/layouts/.state/<布局名>.json` 的 `nodes` 里，且优先于布局文件（点过右上角 Files/Changes 折叠按钮就会留下 `"hidden": true`）。用命令清掉覆盖即可：

```sh
herdr-app do layout.show --id panel
herdr-app do layout.resize --id panel --px 480
```

> 注意：`team.json` 基于当前 Herdr `main` 布局克隆（`cloned_from.version`）；未来 Herdr 大版本升级后若出现布局不兼容，可随时运行 `herdr-app do layout.switch --name main` 切回内置布局，或重新 `layout.clone` 再把 `tabs` 改回 `"mod": "team-tabs"`。

切回默认布局用 `herdr-app do layout.switch --name main`；也可在当前窗格右侧快速分屏打开：`herdr-app do pane.split '{"direction":"right","mod":"team-panel"}'`，或用 `herdr-app do tab.new --mod team-panel` 在独立 Tab 打开。

### 任务进度计算规则

PM 点名某位成员的消息算该成员的一件任务；该成员后续带 `[done]` 的消息会结算它此前所有未完成任务；PM 结束任务的 `@all [done]` 会结算所有剩余未完成任务（成员回答小修正常常不加 `[done]`），并通知全体成员直接停止、不再回复，让团队干净结束。

关系图采用**左干右枝圆角长方形树形图**：左侧主干展示 PM 与成员的层级关系与任务进度，连接点支持呼吸与收发波纹动画，右侧预留独立弧线通道展示成员间消息的彗星飞行动画；同时提供时间轴回放、点名统计、总览、消息、成员和关系视图。

## 项目文件

| 路径 | 内容 |
|---|---|
| `team/team` | 团队工作空间和成员 CLI 管理脚本 |
| `team/RULES.md` | 协作约定与 `[done]`/`[blocked]` 协议 |
| `team/MODELS.md` | 已核对的模型清单与 PM 分工建议 |
| `team/roles/` | 全栈开发角色说明 |
| `team/herdr-mod/team-panel/` | Herdr 右侧团队面板 Mod |
| `team/herdr-mod/team-tabs/` | 克隆顶栏 Mod（右上角新增 `Team` 开关按钮） |
| `team/herdr-mod/team-pane/` | 克隆窗格标题栏 Mod（显示 `hc` 终端编号、远端前缀与点击复制） |
| `team/herdr-mod/layouts/team.json` | 配套个人布局文件（含 `Terminal IDs` 开关） |
| `docs/` | 团队面板截图 |
| `EXAMPLE.md` | 与技术栈无关的任务说明示例 |

## 授权

[MIT](LICENSE)
