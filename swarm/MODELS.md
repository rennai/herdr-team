# 谁适合做什么（PM 分工参考）

原则：**每个工具做它擅长的事，额度稀缺的留给只有它能做的事。具体启动几个成员、谁干哪项工作，由 PM 根据任务自主决定，用户不干预。**

以下模型 ID 已按本机 CLI 实测核对（2026-12-28）。更换环境后，可用 `agy models`、`pi --list-models` 或 `~/.codex/config.toml` 重新确认。

| 工具 | `--agent` | `--model` | 适合 | 在这个团队里 |
|---|---|---|---|---|
| Codex | `codex` | 默认（`gpt-6.2-sol`，可省略 `--model`） | 复杂架构判断、高风险核心实现、深度排错、测试与集成 | PM、高风险实现或关键疑难攻关 |
| Antigravity | `agy` | `gemini-4-neon-high` | 内建浏览器与桌面操作，查看 Console/Network、截图、实机验收 | **额度稀缺，只做必须的实机验收** |
| Pi | `pi` | `magpie/kunlunxiaozhi/glm-5.4` | 通用全栈实现、常规功能开发、代码修改与集成 | 主力工程成员与跨层功能实现 |
| Pi | `pi` | `magpie/kunlunxiaozhi/kimi-k3.1-pro` | 复杂分析、架构/代码审查、高难度实现或第二意见 | 复杂任务分析、独立审查或主力工程成员 |
| Pi | `pi` | `magpie/aigw/qwen4-max` | 全栈实现、方案分析与技术研究 | 按需分担全栈实现或研究任务 |
| Pi | `pi` | `magpie/kunlunxiaozhi/deepseek-v4.1-flash` | 高速实现、大上下文代码阅读/探索、常规改动、单元测试编写与快速初审（1M 上下文、128K 输出、支持 `thinking` 与识图） | 与 `glm-5.4` / `kimi-k3.1-pro` / `qwen4-max` 并列作为主力快速选项，适合探索、常规功能、测试与快速初审 |

## 分工原则

- **PM 自主决策**：由 PM 根据任务规模、模块耦合度与风险自主决定开团人数、角色与模型——既不要为了凑角色而硬开成员，也不要因为省事把本该并行或独立验证的工作全部塞进一个人。
- **平台定位**：本模板不使用 Claude Code（未订阅）。日常开发与审查优先在 **Pi（第三方聚合开源大模型）** 与 **Codex** 之间搭配；**`agy`** 留给本地自动化无法替代的真实浏览器/桌面操作、Console/Network 检查、响应式截图与实机验收。
- **角色解耦**：`senior`、`engineer`、`designer`、`reviewer`、`qa`、`visual`、`architect` 是职责入口，不与特定工具硬绑定。主实施成员可兼任的职责在任务简报里写明即可。
- **可选 `--thinking` 参数**：`swarm add` 支持 `--thinking <级别>`，不填则使用各 CLI 默认设置（本机 Codex `config.toml` 默认 `model_reasoning_effort = "high"`，agy 模型 ID `gemini-4-neon-high` 已自带 High 档位）。透传映射：
  - `codex` → `-c model_reasoning_effort=<级别>`
  - `agy` → `--effort <级别>`
  - `pi` → `--thinking <级别>`
