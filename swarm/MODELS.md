# 谁适合做什么（PM 分工参考）

原则：**优先用免费和已订阅包月的算力，把按量付费的留给兜底；具体启动几个成员、谁干哪项工作，由 PM 根据任务自主决定，用户不干预。**

## 资源与成本定位

- **Pi（`pi`，逻辑短名自动解析）**：免费聚合开源大模型，1M 上下文，日常开发、分析、文档与常规审查主力。
- **Antigravity（`agy`，Ultra 包月，仅限 Gemini 系列）**：用于独立 PM、高风险核心实现、跨系统架构、高风险审查、浏览器/桌面实机验收与高保真视觉审查。
- **Codex（`codex`，按量付费）**：默认 `gpt-6.2-sol`（`high`），**仅作按需兜底**（在 `agy` 与 `pi` 均无法解决的极端底层疑难排错或用户明确指定时启用）。

## 跨机器 Pi 供应商自动解析

不同机器上的 Pi 供应商前缀可能不同（例如某台是 `magpie/auto/`，另一台是别的网关或直连供应商），因此文档与任务派工统一使用**逻辑短名**（如 `glm-5.4`、`kimi-k3.1-pro`、`qwen4-max`、`deepseek-v4.1-flash`）。`swarm start` / `swarm add` 启动 `pi` 时会自动按以下优先级解析为本机真实 ID：

1. **本机自定义映射（最高优先级，不进 git）**：`~/.config/herdr-swarm-kit/models.json`，支持 `{"pi": {"glm-5.4": "provider/model"}}` 或顶层 `{"glm-5.4": "provider/model"}`。
2. **环境变量前缀**：设置 `SWARM_PI_PREFIX`（如 `SWARM_PI_PREFIX=magpie/auto/`）且未传 `/` 时自动拼接。
3. **自动探测本机 `pi --list-models`**：精确匹配 → 尾段匹配（多路由组时**优先 `auto/` 组**）→ 子串匹配（同样优先 `auto/` 组）。

换新机器后，可直接运行 `swarm models` 查看当前机器 `agy` / `pi` / `codex` 实际可用的模型及短名解析结果。

| 工具 | `--agent` | `--model`（推荐） | 能力与特点 | 在这个团队里 |
|---|---|---|---|---|
| Antigravity | `agy` | `gemini-4-neon-high` | Ultra 包月主力；内置浏览器与桌面操作，协议纪律与全局规划强（超复杂架构/排错可按需用 `gemini-4-neon-xhigh`） | 独立 PM（`swarm start` 默认）、高风险核心开发（`senior`）、跨系统架构（`architect`）、高风险审查（`reviewer`）、实机验收（`qa`）与高保真视觉审查（`visual`） |
| Pi | `pi` | `glm-5.4` | 免费；1M 上下文 / `thinking` / 识图 | 全栈工程主力（`engineer`）与常规功能开发 |
| Pi | `pi` | `kimi-k3.1-pro` | 免费；1M 上下文 / `thinking` / 识图 | 复杂分析、常规核心实现、独立代码审查（与 `glm-5.4` 异构交叉） |
| Pi | `pi` | `qwen4-max` | 免费；1M 上下文 / `thinking`；**输入支持文本、图像、视频，输出仅文本** | 产品与交互设计（`designer`）、视觉规范与原型图/录屏视频理解（`visual`）、大段代码生成 |
| Pi | `pi` | `deepseek-v4.1-flash` | 免费；1M 上下文 / `thinking` / 识图 | 高速实现、大上下文代码探索、单元测试与纯后端接口验收（`qa`）、快速初审 |
| Codex | `codex` | 默认（`gpt-6.2-sol`，可省略 `--model`） | 按量付费；复杂代码与底层排错极稳 | **按需兜底**，仅在 `agy` 与 `pi` 均无法解决的极端疑难排错或用户明确指定时启用 |

## 分工原则

- **PM 自主决策**：由 PM 根据任务规模、模块耦合度与风险自主决定团队人数、角色与模型——既不要为了凑角色而硬开成员，也不要把本该并行或独立验证的工作全部塞进一个人。
- **允许范围限制**：本项目仅允许使用上表列出的 `agy`（Gemini 系列）、`pi`（开源聚合模型，支持短名自动解析）和按需 `codex` 模型。
- **角色解耦**：`senior`、`engineer`、`designer`、`reviewer`、`qa`、`visual`、`architect` 是职责入口，不与特定工具硬绑定。主实施成员可兼任的职责在任务说明里写明即可。
- **异构交叉审查**：写码主力用 `glm-5.4` / `qwen4-max` 时，审查优先用 `kimi-k3.1-pro`（常规）或 `agy` + `gemini-4-neon-high`（高风险），避免同模型盲区。
- **可选 `--thinking` 参数**：`swarm start` / `swarm add` 支持 `--thinking <级别>`，不填则使用各 CLI 默认设置（`gemini-4-neon-high` 已自带 High 档位，本机 Codex 默认 `model_reasoning_effort = "high"`）。透传映射：
  - `codex` → `-c model_reasoning_effort=<级别>`
  - `agy` → Gemini 模型自动映射模型档位后缀（如 `gemini-4-neon-high` + `--thinking xhigh` → `gemini-4-neon-xhigh`，因 `agy` 对 Gemini 模型不接受独立 `--effort`）；非 Gemini 模型透传 `--effort <级别>`
  - `pi` → `--thinking <级别>`
