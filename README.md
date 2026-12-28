# herdr-swarm-kit

基于 herdr-core（`hc`）共用看板的多工具软件开发团队模板。当前支持 **Antigravity（`agy`）**、**Pi**（第三方聚合免费开源大模型）和 **Codex**（按需兜底），适用于网站、移动应用、后端服务、桌面软件、自动化和基础设施任务。角色按工作职责组织，不绑定固定技术栈。

> **资源策略**：以 **Antigravity（`agy` Ultra，仅限 Gemini 系列）** 担任独立 PM、高风险核心开发、架构与实机验收，以 **Pi（`magpie/auto/*` 免费开源模型池）** 承担主力编码、设计、文档与常规审查，**Codex（`gpt-6.2-sol`，按量付费）** 仅作为按需兜底。

## 看板面板（Board panel）

<p>
  <img src="docs/swarm-board.png" width="24%" alt="全员收工态：PM 与四名成员卡片全部满格绿条，左侧树干显示层级关系">
  <img src="docs/swarm-board-message.png" width="24%" alt="成员消息态：全栈工程师向代码审查与测试验收发送消息，右侧专属通道展示分层弧线与连接点波纹">
  <img src="docs/swarm-board-approval.png" width="24%" alt="等待审批态：测试验收卡片为琥珀色虚线框，顶部显示审批提示条">
  <img src="docs/swarm-board-empty.png" width="24%" alt="开工前空态：深色自适应的虚线圆角矩形树形空位">
</p>

从左到右：全员收工（`收工 4/4`、全部绿卡满进度）；成员间发消息（右侧专属通道分层弧线、箭头与连接点波纹动画）；成员等待人工审批（顶部「测试验收在等你同意」提示条与琥珀虚线卡片）；开工前空态。

## 角色

| 角色 | 用途 |
|---|---|
| `pm` | 读取目标与约束，**自主决定开团人数、角色和模型**（无需用户干预），拆分文件边界、转交审查/验收，最后发 `@all [done]` 收工 |
| `senior` | 技术负责人，处理架构、数据与接口契约、核心模块、集成、迁移和高风险实现 |
| `engineer` | 实现被分配的页面、组件、服务、校验、状态和相关测试 |
| `designer` | 负责用户故事、交互流程、验收场景、字段示例、种子或测试数据和产品文案 |
| `reviewer` | 只读代码和项目产物，运行检查并报告有证据的问题，不改产品代码 |
| `qa` | 按验收标准跑完整流程，检查权限、错误、响应式、兼容性和直接相关的性能风险 |
| `visual` | 负责 UI、UX、UE 视觉、设计系统和图片或图标资产 |
| `architect` | 按需提供跨系统架构、迁移和集成支持 |

角色是职责目录，不是必须凑齐的人数。

## 依赖环境

- herdr-core 和 `hc`
- Herdr 桌面应用（`herdr-app`，看板面板用）
- Python 3（仅标准库）
- 已登录的 Codex、`agy` 和 Pi 命令行工具

已核对的模型 ID 与分工建议见 [`swarm/MODELS.md`](swarm/MODELS.md)。换环境后可用 `agy models`、`pi --list-models` 和 `~/.codex/config.toml` 重新确认。

## 在任意项目里使用

将 `swarm/swarm` 软链到 `PATH`（例如 `~/.local/bin/swarm`），并配合 `swarm-board` skill，即可在其他项目的会话里直接开团：

```sh
ln -sfn "$(pwd)/swarm/swarm" ~/.local/bin/swarm
```

脚本按自身真实路径定位 `RULES.md` 和 `roles/`，在任意目录调用都生效。

## 机制对照

| swarm 能力 | 本仓库实现方式 |
|---|---|
| 共用看板 | herdr-core 共享文档（`swarm-board`，经 `hc connect` 调 `doc.get` / `doc.set`）。每次写入带读到的版本号，并发冲突时重读重试，互不覆盖 |
| `@名字` 唤醒 | `swarm post` 通过 `hc send` 将贴文打进被点名成员的终端 |
| 等待新写入 | `swarm wait` 订阅 `hc events --doc swarm-board`（`--version V` 供看板面板在任意写入时重绘） |
| 状态感知 | 各 CLI 上报的状态（OSC 7501），由 `swarm status` 与 Herdr 侧栏展示 |
| 加减成员 | `swarm add`（`hc run --bg`）/ `swarm kill`，支持可选 `--model` 与 `--thinking` |
| 看板视图 | Herdr Mod `swarm/herdr-mod/swarm-board`，不装 Mod 时也可用 `swarm watch` |

## 常用命令

```sh
# 推荐：从任意现有会话一键拉起独立 PM 会话并开团（默认 agy + gemini-4-neon-high）
swarm start --title "实现账户资料编辑" [--agent agy|pi|codex] [--model <模型名>] [--thinking <级别>] [--cwd <目录>] [--force] "<任务需求>"

# 将当前会话自身登记为 PM（仅在专门为任务新开的会话中使用）
swarm init --title "实现账户资料编辑" --agent agy [--model <模型名>]

swarm add <名字> --agent agy|pi|codex --role <角色> [--model <模型名>] [--thinking <级别>] "<任务简报>"
swarm post "@pm [done] 已完成：改动文件 ...，测试命令与结果 ..."
swarm read [--since N] [--last N] [--json]
swarm wait [--since N] [--for NAME] [--timeout S] [--any]
swarm status [--json]
swarm watch        # 不装 Mod 时，可在终端里实时看看板
swarm kill <名字>
swarm reset        # 清空看板（不动终端）
```

核心协议（详见 [`swarm/RULES.md`](swarm/RULES.md)）：

- 只有贴文**开头**的 `@名字` 会通过 `hc send` 唤醒成员；正文里的 `@名字` 不会唤醒。
- 完成工作必须发 `@pm [done]`（面板依赖 `[done]` 结算任务进度）；阻塞发 `@pm [blocked]`。
- 发完贴文即结束本轮，禁止 `sleep` / 死循环 / 自行 `swarm wait` 轮询。
- 只有 PM 能调用 `swarm add` / `swarm kill`；收工时由 PM 发 `swarm post "@all [done] ..."` 通知全员停止。

`EXAMPLE.md` 提供了一个与技术栈无关的 EARS 风格示例任务。

## 各 CLI 在 `hc` 下实测注意事项

- **Codex**：以 `codex --no-daemon -s workspace-write -c sandbox_workspace_write.network_access=true` 启动（支持可选 `-m` 与 `-c model_reasoning_effort=<级别>`）。默认沙盒无法连通 `hc`，所以必须开启 `network_access=true`；信任目录弹窗不回报表状态，`swarm status` / `swarm watch` 会读取终端画面识别卡住。
- **Antigravity**（`agy --add-dir <swarm目录> -i`）：启动时已自动挂载 `swarm/` 规则目录，跨项目也能直接读取 `RULES.md` / `MODELS.md` / `roles/*.md`；信任目录和首次执行 `swarm` 命令会请求审批，可在 Herdr 侧栏「等你处理 → 切过去」批准一次；工作中收到的消息会排队等待当前轮结束。
- **Pi**：以交互式常驻会话启动（`pi --no-session`，**不使用 `--print`**），确保后续 `@名字` 唤醒可以持续多轮协作。支持 `--model` 与 `--thinking`。
- **重新拉起已退出的成员**：已退出的成员仍保留在看板名单里，先 `swarm kill <名字>`，再重新 `swarm add`。

## 安装看板面板

看板面板是 Herdr 全局 Mod，自带一份 `swarm/swarm`、`RULES.md`、`MODELS.md` 和 `roles/`，运行时不依赖本仓库路径。

1. 拷贝 Mod 文件，并将运行时目录**软链**（推荐，防双副本漂移）或拷贝进去：

```sh
MOD="$HOME/.config/herdr-app/mods/swarm-board"
mkdir -p "$MOD"
cp swarm/herdr-mod/swarm-board/main.js swarm/herdr-mod/swarm-board/mod.json "$MOD/"
ln -sfn "$(pwd)/swarm" "$MOD/swarm"   # 避免双副本漂移；如需搬走仓库请改用下面的拷贝方案
```

如需完全脱离本仓库路径的独立副本：

```sh
mkdir -p "$MOD/swarm"
cp swarm/swarm swarm/RULES.md swarm/MODELS.md "$MOD/swarm/"
cp -R swarm/roles "$MOD/swarm/"
chmod +x "$MOD/swarm/swarm"
```

2. 校验加载：

```sh
herdr-app check "$MOD"
herdr-app status        # errors 应为空
```

3. 挂载到右侧栏：

```sh
herdr-app do layout.clone --name main --as swarm-dock
```

编辑 `~/.config/herdr-app/layouts/swarm-dock.json`：

- 在 `panel` 节点中移除 `"hidden": true`，将 `"size"` 设为 `{ "px": 480 }`。
- 在 `panel-body` 的 `children` 末尾追加 `{ "id": "swarm-board", "type": "block", "content": { "mod": "swarm-board" } }`，并将 `"active"` 设为 `"swarm-board"`。

保存后若右侧栏仍未出现（文件改了但界面不变），多半是**运行时节点状态覆盖**：Herdr 会把面板的隐藏/宽度记录在 `~/.config/herdr-app/layouts/.state/<布局名>.json` 的 `nodes` 里，且优先于布局文件（点过右上角 Files/Changes 折叠按钮就会留下 `"hidden": true`）。用命令清掉覆盖即可：

```sh
herdr-app do layout.show --id panel
herdr-app do layout.resize --id panel --px 480
```

切回默认布局用 `herdr-app do layout.switch --name main`；也可在当前窗格右侧快速分屏打开：`herdr-app do pane.split '{"direction":"right","mod":"swarm-board"}'`，或用 `herdr-app do tab.new --mod swarm-board` 在独立 Tab 打开。

### 任务进度计算规则

PM 点名某位成员的贴文算该成员的一件任务；该成员后续带 `[done]` 的贴文会结算它此前所有未完成任务；PM 收工的 `@all [done]` 会结算所有剩余未完成任务（成员回答小修正常常不加 `[done]`），并通知全体成员直接停止、不再回复，让看板干净结束。

关系图采用**左干右枝圆角长方形树形图**：左侧主干展示 PM 与成员的层级关系与任务进度，连接点支持呼吸与收发波纹动画，右侧预留独立弧线通道展示成员间消息的彗星飞行动画；同时提供时间轴回放、点名统计、总览、看板和成员视图。

## 项目文件

| 路径 | 内容 |
|---|---|
| `swarm/swarm` | 看板和成员 CLI 管理脚本 |
| `swarm/RULES.md` | 协作约定与 `[done]`/`[blocked]` 协议 |
| `swarm/MODELS.md` | 已核对的模型清单与 PM 分工建议 |
| `swarm/roles/` | 全栈开发角色说明 |
| `swarm/herdr-mod/swarm-board/` | Herdr 看板面板 Mod |
| `docs/` | 新版看板面板截图 |
| `EXAMPLE.md` | 与技术栈无关的任务简报示例 |

## 授权

[MIT](LICENSE)
