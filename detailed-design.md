# 自动化测试用例开发与调试平台 — 详细设计需求规格说明书

**文档版本**：V1.1  
**编制日期**：2026年7月9日  
**上游文档**：[design.md](design.md)（系统需求规格说明书 V1.0）  
**状态**：草稿 / 评审中  
**变更记录**：V1.1 — 新增项目资源窗口、用例单文件模型、元数据/需求追溯、Git 集成及 UI 技术路线评估（DDR-1.11 ~ 1.13、§2.5）  

---

## 目录

1. [文档说明](#1-文档说明)
2. [总体架构设计](#2-总体架构设计)
3. [阶段一：核心 IDE 与执行引擎](#3-阶段一核心-ide-与执行引擎)
4. [阶段二：汽车电子协议与仿真](#4-阶段二汽车电子协议与仿真)
5. [阶段三：硬件抽象 / HIL / 集成](#5-阶段三硬件抽象--hil--集成)
6. [跨阶段：非功能需求与质量属性](#6-跨阶段非功能需求与质量属性)
7. [附录 A：REQ → DDR 追溯矩阵](#附录-areq--ddr-追溯矩阵)
8. [附录 B：术语表](#附录-b术语表)
9. [附录 C：参考标准](#附录-c参考标准)
10. [附录 D：验收检查清单](#附录-d验收检查清单)
11. [附录 E：UI 面板清单与默认布局](#附录-eui-面板清单与默认布局)

---

## 1. 文档说明

### 1.1 目的

本文档将 [design.md](design.md) 中的 16 条系统需求（REQ-01 ~ REQ-16）分解为**可开发、可评审、可验收**的详细设计需求（Detailed Design Requirements，简称 DDR）。每条 DDR 包含：

- 设计描述与边界
- 数据模型 / 接口契约（如适用）
- 模块职责划分
- 验收标准

### 1.2 实施阶段划分

| 阶段 | 目标 | 覆盖系统需求 |
|------|------|-------------|
| **阶段一** | 可用的测试 IDE + RF 执行 + 项目管理 + CLI 基础能力 | REQ-01, 02, 03, 04, 12, 13, 14, 15（部分） |
| **阶段二** | 汽车电子协议关键字与总线仿真 | REQ-05, 06, 07, 08, 09 |
| **阶段三** | 硬件抽象层、HIL 集成、COM/gRPC 完整对外接口 | REQ-10, 11, 16；完善 REQ-12, 15 |

### 1.3 编号规则

- **DDR-X.Y.Z**：详细设计需求编号，X 为阶段号，Y 为模块号，Z 为子项号
- **NFR-XX**：非功能需求编号
- 每条 DDR 均标注其追溯的上游 REQ 编号

---

## 2. 总体架构设计

### 2.1 分层架构

```mermaid
flowchart TB
    subgraph ui [PresentationLayer]
        VSCode[VSCode_Workbench_Recommended]
        ProjectExplorer[ProjectExplorer_Panel]
        GraphEditor[GraphCaseEditor_Webview]
        TextEditor[Monaco_RF_Editor]
        MetaPanel[TestCaseMetadata_Panel]
        LLMPanel[LLMAssistantPanel]
        GitUI[Git_Timeline_SCM]
    end

    subgraph core [CoreLayer]
        ProjectMgr[ProjectManager_tafproj]
        CaseModel[UnifiedCaseModel]
        SyncEngine[GraphTextSyncEngine]
        RFEngine[RFExecutionEngine]
        KeywordRegistry[KeywordRegistry]
        GitBridge[GitMetadataBridge]
    end

    subgraph domain [DomainLayer]
        UDS[UDS_ODX]
        CANLIN[CANLIN_DBC_LDF]
        XCP[XCP_Calibration]
        SOMEIP[SOMEIP]
        HIL[HIL_XIL_LABCAR]
        VDI[VirtualDeviceInterface]
    end

    subgraph integration [IntegrationLayer]
        COM[COM_Interop]
        gRPC[gRPC_Services]
        CLI[CLI_Tool]
    end

    VSCode --> LLMPanel
    ProjectExplorer --> ProjectMgr
    VSCode --> GraphEditor
    VSCode --> TextEditor
    VSCode --> MetaPanel
    VSCode --> GitUI
    ProjectExplorer --> ProjectMgr
    GraphEditor --> SyncEngine
    TextEditor --> SyncEngine
    MetaPanel --> CaseModel
    GitUI --> GitBridge
    GitBridge --> ProjectMgr
    SyncEngine --> CaseModel
    CaseModel --> RFEngine
    RFEngine --> KeywordRegistry
    KeywordRegistry --> domain
    domain --> VDI
    core --> COM
    core --> gRPC
    core --> CLI
```

### 2.2 核心设计决策

| 决策项 | 选定方案 | 理由 | 关联 REQ |
|--------|----------|------|----------|
| UI 框架 | **VS Code 扩展 + 定制发行版**（WPF 备选） | 复用 Git/Monaco/Workbench；见 §2.5 | REQ-13 |
| 用例统一模型 | JSON 中间表示（IR） | 支撑图形 ↔ 文本双向同步 | REQ-01 |
| RF 集成 | 嵌入式 Python + Robot Framework 7.x | 原生支持 Python 关键字扩展 | REQ-03, 04 |
| 协议模块 | 独立 Domain DLL + RF Library 包装 | 便于 COM/gRPC 复用，模块解耦 | REQ-11 |
| 项目文件 | JSON + `.tafproj` ZIP 压缩包 | 可读、可 diff、易版本管理 | REQ-14 |
| 进程模型 | IDE 主进程 + 执行引擎子进程 | 执行崩溃不影响 IDE，支持 CLI 独立调用 | REQ-12, NFR-02 |
| 日志 | Serilog 结构化日志 | 统一可配置，便于 CI 集成 | NFR-06 |
| UI 宿主（推荐） | **VS Code 定制发行版 + C# 后端服务** | 复用 Git/编辑器/面板生态，见 §2.5 | REQ-13 |
| 用例文件模型 | **一用例一文件** | 便于 Git diff、追溯与并行编辑 | REQ-01, 14 |

### 2.5 UI 技术路线评估

原方案为 **WPF + AvalonDock**；结合项目对 Git 历史、文件级用例管理、类 VS 布局的需求，**建议采用 VS Code 作为 UI 宿主**，C#/.NET 能力以独立后台服务形式提供。

#### 2.5.1 方案对比

| 维度 | A. WPF + AvalonDock | B. VS Code 扩展 + 后端服务（推荐） | C. Theia / Electron 自研 |
|------|---------------------|-----------------------------------|--------------------------|
| 类 VS 布局/停靠 | 需 AvalonDock 自建 | **内置**，Workbench API 直接扩展 | 需自建，成本高 |
| 文本编辑器 | AvalonEdit | **Monaco**（VS Code 同源） | Monaco 可嵌入 |
| Git 集成 | 需 LibGit2 自建 | **内置** Source Control / Timeline / Blame | 需插件或自建 |
| 文件变更历史 | 需自建 | **Timeline 视图 + Git Graph 扩展** | 依赖插件生态 |
| 图形化编辑器 | WPF 原生拖拽 | **Webview / Custom Editor API** | Web 技术友好 |
| RF 语法高亮 | 自建 TextMate | **TextMate Grammar 扩展** | 同 B |
| COM 互操作 | 原生 | 后端 C# 服务暴露 COM | 后端服务 |
| gRPC/CLI | 同 | 同 | 同 |
| 汽车/HIL 原生 SDK | P/Invoke 方便 | 后端 C# 服务 P/Invoke | 后端服务 |
| 开发与维护成本 | 高（全自建 IDE 壳） | **低**（专注领域扩展） | 中高 |

#### 2.5.2 推荐架构：VS Code 壳 + TAF 后端

```mermaid
flowchart LR
    subgraph vscode [VSCode_Workbench]
        Explorer[ProjectExplorer_Extension]
        GraphWebview[GraphEditor_Webview]
        MetaPanel[TestCaseMetadata_Panel]
        GitUI[BuiltIn_Git_Timeline]
        Monaco[Monaco_RF_Editor]
    end

    subgraph backend [TafBackendService_CSharp]
        ProjectMgr[ProjectManager]
        RFEngine[RFExecutionEngine]
        DomainLibs[DomainLibraries]
        GitBridge[GitMetadataBridge]
    end

    Explorer -->|gRPC| ProjectMgr
    Monaco -->|gRPC| ProjectMgr
    GraphWebview -->|gRPC| ProjectMgr
    MetaPanel -->|gRPC| ProjectMgr
    GitUI -->|git_cli| GitBridge
    ProjectMgr --> RFEngine
    RFEngine --> DomainLibs
```

| 组件 | 技术 | 说明 |
|------|------|------|
| IDE 壳 | VS Code（Code-OSS 定制发行版或 `.vsix` 扩展包） | 复用 Explorer、SCM、Timeline、Panel、Command |
| 图形编辑器 | Webview + React/Svelte + 拖拽库（如 `@dnd-kit`） | 类似 ECU-TEST 步骤流 |
| 后端服务 | `Taf.Server.exe`（.NET 8） | 项目模型、RF 执行、COM/gRPC、HIL/VDI |
| 通信 | gRPC（`localhost`）+ VS Code Language Server（可选） | 扩展 ↔ 后端 |
| Git | VS Code 内置 + `Taf.GitBridge` | 用例文件级 blame/log；扩展元数据与 commit 关联 |

#### 2.5.3 可复用的 VS Code 能力

| 需求 | VS Code 内置/生态 | TAF 定制点 |
|------|-------------------|-----------|
| 项目资源树 | Explorer `TreeDataProvider` | 展示 Suite/Case 层级与统计 |
| 一用例一文件 | 标准文件系统 | `.robot` / `.tcase` 扩展名关联 |
| Git 提交/历史 | Source Control、Timeline、GitLens（可选） | 用例属性显示 last commit |
| 文件 Diff | 内置 diff 编辑器 | 图形 IR diff（Webview） |
| 标签页/停靠 | Workbench 原生 | 无额外开发 |
| 输出/终端 | Output Channel、Terminal | 执行日志、CLI |
| 设置 | `contributes.configuration` | LLM、设备、RF 路径 |
| 命令面板 | Command Palette | Run Case、Sync View |

#### 2.5.4 决策结论

- **阶段一 UI**：以 VS Code 扩展 + `Taf.Server` 后端实现；WPF 方案保留为备选（企业内网无法安装 VS Code 时）。
- **定制发行版**：打包 `taf-vscode`（内置扩展 + 推荐主题 + 默认布局），用户感知为独立产品而非通用 VS Code。
- **验收口径不变**：REQ-13 验收项（停靠、标签页、类 VS 体验）由 VS Code Workbench 满足。

### 2.3 解决方案结构（建议）

```text
Taf.sln
├── Taf.Vscode/                 # VS Code 扩展（UI 宿主，推荐）
│   ├── src/explorer/             # 项目资源窗口
│   ├── src/graphEditor/          # 图形编辑器 Webview
│   ├── src/metadataPanel/        # 用例元数据面板
│   └── package.json
├── Taf.Server/                   # 后端服务（gRPC + RF 执行 + COM）
├── Taf.Core/                   # 项目模型、IR、同步引擎
├── Taf.Execution/              # RF 执行引擎（可嵌入 Taf.Server）
├── Taf.Keywords/               # 内置 RF 关键字包装
├── Taf.GitBridge/              # Git 元数据桥接（commit ↔ 用例）
├── Taf.Domain.Uds/             # UDS/ODX 模块
├── Taf.Domain.CanLin/          # CAN/LIN DBC/LDF 模块
├── Taf.Domain.Xcp/             # XCP 标定模块
├── Taf.Domain.SomeIp/          # SOME/IP 模块
├── Taf.Domain.Hil/             # XIL/LABCAR 模块
├── Taf.Vdi/                    # 虚拟设备接口与驱动
├── Taf.Integration.Com/        # COM 互操作
├── Taf.Integration.Grpc/       # gRPC 服务
├── Taf.Cli/                    # 命令行工具
├── Taf.Python/                 # Python 关键字与 RF 库
└── Taf.Shell/                  # WPF 备选壳（可选，非默认）
```

### 2.4 模块间通信

| 通信方式 | 使用场景 |
|----------|----------|
| 进程内事件总线（`IEventBus`） | UI ↔ Core 层解耦 |
| gRPC（本地 loopback） | IDE ↔ 执行引擎、CLI ↔ 执行引擎、远程 API |
| Named Pipe（备选） | 轻量级 IPC，CLI 无 gRPC 依赖场景 |
| COM | Windows 自动化、LabVIEW/VBA 集成 |

---

## 3. 阶段一：核心 IDE 与执行引擎

> **阶段目标**：交付可用的测试 IDE，支持双模式用例编辑、RF 执行、项目管理及 CLI 基础能力。

---

### DDR-1.1 统一用例模型（IR）

**追溯**：REQ-01  
**负责模块**：`Taf.Core`

#### DDR-1.1.1 IR Schema 定义

定义五级 JSON Schema，文件位于 `schemas/` 目录：

| 实体 | 说明 | 关键字段 |
|------|------|----------|
| `TestSuite` | 测试套件 | `id`, `name`, `settings`, `testCases[]`, `userKeywords[]` |
| `TestCase` | 测试用例 | `id`, `name`, `tags[]`, `documentation`, `setup`, `steps[]`, `teardown`, **`metadata`**（见 DDR-1.12） |
| `TestStep` | 测试步骤（容器或叶子） | `id`, `nodeType`, `children[]`, `keywordCall` |
| `KeywordCall` | 关键字调用 | `library`, `name`, `arguments[]`, `assign[]` |
| `Argument` | 参数 | `name`, `value`, `valueType`（literal/variable/expression） |

**`nodeType` 枚举**：

| 值 | 说明 |
|----|------|
| `Sequence` | 顺序执行块 |
| `Keyword` | 单关键字调用（叶子节点） |
| `If` | 条件分支 |
| `ElseIf` | 否则如果 |
| `Else` | 否则 |
| `For` | 循环（IN RANGE / IN LIST） |
| `While` | 条件循环 |
| `TryExcept` | 异常处理 |
| `Setup` | 用例/setup 块 |
| `Teardown` | 用例/teardown 块 |
| `Comment` | 注释步骤 |

**验收标准**：

- [ ] 提供 JSON Schema 文件，可通过 `ajv` 或等效工具校验示例用例
- [ ] Schema 版本字段 `irVersion` 当前值为 `"1.0"`

#### DDR-1.1.2 图形节点与 IR 映射

每种图形节点类型与 IR `nodeType` 一一对应，节点 UI 属性存储于 `metadata.ui`（位置、折叠状态等），不参与 RF 文本生成。

**验收标准**：

- [ ] 所有 `nodeType` 在图形编辑器中有对应 Visio 风格节点模板
- [ ] `metadata.ui` 字段在 IR ↔ RF 转换中被忽略，不影响语义

#### DDR-1.1.3 IR ↔ RF 双向转换器

| 组件 | 职责 |
|------|------|
| `IRToRobotWriter` | IR → `.robot` 文本，保留 Settings/Variables/Keywords 段 |
| `RobotParserToIR` | `.robot` 文本 → IR，基于 RF 官方解析器或自研 lexer |

**转换规则**：

- RF 变量 `${var}`、`@{list}`、`&{dict}` 在 IR 中以 `valueType: "variable"` 存储
- `[Documentation]`、`[Tags]`、`[Setup]`、`[Teardown]` 映射到 TestCase 对应字段
- 用户关键字（`*** Keywords ***`）映射到 `TestSuite.userKeywords[]`

**验收标准**：

- [ ] 提供 ≥10 个往返转换测试用例（含嵌套 If/For、Setup/Teardown）
- [ ] 往返转换后步骤数、关键字名、参数值、嵌套结构完全一致
- [ ] 解析失败时返回行号与错误描述

#### DDR-1.1.4 同步策略

| 机制 | 说明 |
|------|------|
| 编辑源锁 | 同一时刻仅一个视图（图形/文本）为"活跃编辑源" |
| 脏标记 | 编辑后标记 `isDirty`，切换视图时触发同步 |
| 增量同步 | 仅更新变更的 TestCase/TestStep，避免全量重写 |
| 防抖 | 文本编辑停止输入 300ms 后触发 IR 更新 |

**验收标准**：

- [ ] 100 步以内用例，视图切换耗时 < 500ms（不含 LLM 调用）
- [ ] 连续编辑 10 次切换视图，无数据丢失

#### DDR-1.1.5 冲突处理

当图形与文本在同一用例上均有未同步变更时：

1. 弹出冲突对话框，展示 unified diff
2. 用户选择"保留图形"或"保留文本"或"手动合并"
3. 选择结果写入 IR 并刷新另一视图

**验收标准**：

- [ ] 冲突场景可复现（单元测试覆盖）
- [ ] UI 显示 diff 预览，用户确认前不覆盖数据

---

### DDR-1.2 图形化编辑器

**追溯**：REQ-01, REQ-13  
**负责模块**：`Taf.Shell`（`GraphCaseEditor` 视图）

#### DDR-1.2.1 步骤流编辑器

- 基于 WPF `ItemsControl` + 自定义 `StepItemTemplate`
- 支持拖拽排序（` GongSolutions.WPF.DragDrop` 或自研）
- 支持多选、复制、粘贴、删除
- 步骤间显示连接线（Sequence 视觉）

**验收标准**：

- [ ] 拖拽 reorder 后 IR 步骤顺序同步更新
- [ ] 支持键盘快捷键：Delete、Ctrl+C/V、Ctrl+Z/Y

#### DDR-1.2.2 关键字面板

- 左侧停靠面板，树形分类：
  - BuiltIn（RF 标准库）
  - Collections / DateTime / …（各标准库）
  - Custom（项目 Python 关键字）
  - Domain（阶段二/三域关键字，阶段一显示占位）
- 双击或拖拽关键字到步骤区插入 `Keyword` 节点
- 搜索框：模糊匹配关键字名与 docstring

**验收标准**：

- [ ] 关键字面板加载 BuiltIn 全部公开关键字
- [ ] 拖拽插入后自动打开属性面板

#### DDR-1.2.3 步骤属性面板

- 右侧停靠面板，选中步骤后显示
- 根据 `KeywordSchema` 动态生成表单控件：
  - `string` → TextBox
  - `number` → NumericUpDown
  - `enum` → ComboBox
  - `boolean` → CheckBox
- 支持 `${variable}` 输入与变量选择器

**验收标准**：

- [ ] 属性变更实时写入 IR
- [ ] 必填参数缺失时步骤节点显示警告图标

#### DDR-1.2.4 撤销/重做

- Command Pattern 实现，栈深度 ≥ 50
- 覆盖：插入、删除、移动、属性修改、批量操作

**验收标准**：

- [ ] Ctrl+Z / Ctrl+Y 在图形编辑器中可用
- [ ] 撤销后 IR 与视图一致

#### DDR-1.2.5 多标签页编辑

- 支持同时打开多个 TestCase（图形视图）及 `.robot` 文件（文本视图）
- 同一 TestCase 不可在两个标签页重复打开
- 未保存标签显示 `*` 标记

**验收标准**：

- [ ] 至少同时打开 5 个标签页无性能劣化
- [ ] 关闭标签页时若有未保存变更，提示用户

---

### DDR-1.3 文本编辑器

**追溯**：REQ-01, REQ-04  
**负责模块**：`Taf.Shell`（`RFTextEditor` 视图）

#### DDR-1.3.1 语法高亮

- 集成 AvalonEdit
- 高亮规则：
  - Section 头（`*** Settings ***` 等）：加粗蓝色
  - 关键字行：深绿
  - 变量（`${}`、`@{}`、`&{}`）：橙色
  - 注释（`#`）：灰色
  - 标签（`[Tags]` 等）：紫色

**验收标准**：

- [ ] 打开标准 `.robot` 文件，各元素颜色正确
- [ ] 高亮不影响编辑性能（1000 行文件流畅滚动）

#### DDR-1.3.2 自动补全

- 触发：输入时、`Ctrl+Space`
- 补全源：关键字名、变量名、Settings 指令
- 显示关键字 docstring 摘要

**验收标准**：

- [ ] 输入 `Log` 后补全列表包含 BuiltIn.Log
- [ ] 补全项选择后正确插入

#### DDR-1.3.3 错误标记

- 解析失败行显示红色波浪线
- 悬停显示错误信息（行号、原因）
- 问题面板汇总所有错误

**验收标准**：

- [ ] 故意语法错误可在 1s 内标记
- [ ] 修复错误后标记自动清除

#### DDR-1.3.4 RF 标准结构支持

完整支持 `.robot` 四段结构：

```robot
*** Settings ***
*** Variables ***
*** Test Cases ***
*** Keywords ***
```

**验收标准**：

- [ ] 含四段的 `.robot` 文件可正确解析为 IR 并回写

---

### DDR-1.4 LLM 智能生成

**追溯**：REQ-02  
**负责模块**：`Taf.Core`（`LLMService`）、`Taf.Shell`（`LLMAssistantPanel`）

#### DDR-1.4.1 LLM 适配层

```csharp
public interface ILLMProvider
{
    Task<LLMResponse> CompleteAsync(LLMRequest request, CancellationToken ct);
    IReadOnlyList<ModelInfo> SupportedModels { get; }
}

public record LLMRequest(string SystemPrompt, string UserPrompt, LLMOptions Options);
public record LLMOptions(string Model, float Temperature, int MaxTokens, TimeSpan Timeout);
```

支持 Provider：

| Provider | 配置项 |
|----------|--------|
| OpenAI 兼容 API | `baseUrl`, `apiKey`, `model` |
| Azure OpenAI | `endpoint`, `deployment`, `apiKey` |
| Ollama（本地） | `baseUrl`（默认 `http://localhost:11434`） |

**验收标准**：

- [ ] 至少 OpenAI 兼容 API 与 Ollama 两种 Provider 可用
- [ ] Provider 切换无需重启 IDE

#### DDR-1.4.2 Prompt 模板

System Prompt 注入：

1. 当前项目可用关键字清单（名称 + 参数 + 简述）
2. IR JSON Schema 约束
3. 输出格式：纯 JSON，符合 IR `TestCase` 结构

User Prompt：用户自然语言描述。

**验收标准**：

- [ ] 生成结果可被 IR Schema 校验
- [ ] 无效 JSON 时自动重试 1 次并提示用户

#### DDR-1.4.3 生成流程

```mermaid
sequenceDiagram
    participant User
    participant LLMPanel
    participant LLMService
    participant SyncEngine

    User->>LLMPanel: 输入自然语言描述
    LLMPanel->>LLMService: GenerateTestCase(prompt)
    LLMService->>LLMService: 构建 Prompt + 调用 LLM
    LLMService-->>LLMPanel: IR TestCase JSON
    LLMPanel->>LLMPanel: 预览（图形+文本）
    User->>LLMPanel: 确认插入 / 取消
    LLMPanel->>SyncEngine: 合并到当前用例
```

**验收标准**：

- [ ] 用户可在预览阶段编辑生成结果
- [ ] 取消操作不修改当前用例

#### DDR-1.4.4 安全

- API Key 使用 Windows DPAPI 加密存储于 `%APPDATA%/Taf/settings.json`
- Prompt 不上传项目绝对路径、设备 IP 等敏感信息
- 提供"脱敏模式"开关，移除环境变量值

**验收标准**：

- [ ] 配置文件无明文 API Key
- [ ] 网络抓包验证 Prompt 不含设备映射 IP

#### DDR-1.4.5 可配置项

| 配置项 | 默认值 | 范围 |
|--------|--------|------|
| model | 用户指定 | Provider 支持的模型列表 |
| temperature | 0.3 | 0.0 ~ 1.0 |
| maxTokens | 4096 | 512 ~ 32768 |
| timeout | 60s | 10s ~ 300s |

**验收标准**：

- [ ] Tools → Options → LLM 面板可配置上述项
- [ ] 超时后显示友好错误，不阻塞 UI

---

### DDR-1.5 Python 自定义关键字

**追溯**：REQ-03  
**负责模块**：`Taf.Keywords`、`Taf.Python`

#### DDR-1.5.1 关键字发现

- 监视项目 `keywords/` 目录（可在 `keyword-paths.json` 增删路径）
- 使用 Python 反射解析 `@keyword` 装饰器（`robot.api.deco.keyword`）
- 解析结果缓存于 `KeywordRegistry`

**验收标准**：

- [ ] 新建 `.py` 文件并保存后，关键字出现在面板（≤ 1s，含 debounce）
- [ ] 非 `@keyword` 函数不出现在库中

#### DDR-1.5.2 元数据提取

从 Python 函数提取：

| 字段 | 来源 |
|------|------|
| `name` | 装饰器参数或函数名（空格替换为 RF 风格） |
| `arguments[]` | 函数签名（排除 `self`） |
| `defaults[]` | 默认参数值 |
| `documentation` | docstring |
| `tags[]` | 装饰器 `@keyword(tags=[...])` |

输出为 `KeywordSchema` JSON，供图形属性面板使用。

**验收标准**：

- [ ] 带类型注解的参数正确映射为 schema
- [ ] docstring 首行显示为关键字简述

#### DDR-1.5.3 热加载

- `FileSystemWatcher` 监视 `.py` 文件变更
- Debounce 500ms 后重新扫描
- 执行期间不热替换（排队到执行结束后）

**验收标准**：

- [ ] 修改关键字 docstring 后面板更新
- [ ] 执行中修改不导致当前 run 崩溃

#### DDR-1.5.4 RF 集成

- 执行前动态设置 `PYTHONPATH` 包含项目关键字目录
- RF Settings 自动注入：`Library  keywords/my_lib.py`
- 支持相对路径与绝对路径

**验收标准**：

- [ ] 自定义关键字可在图形/文本/CLI 三种入口执行通过
- [ ] 多关键字文件无 import 冲突

#### DDR-1.5.5 调试支持

- 关键字异常时，输出窗口显示完整 Python traceback
- 关联到失败步骤（图形高亮 / 文本行定位）
- 可选：集成 Python debugpy 断点调试（阶段一可选，不阻塞验收）

**验收标准**：

- [ ] 故意 `raise ValueError` 的关键字，输出窗口显示 traceback
- [ ] 失败步骤在图形视图中标红

---

### DDR-1.6 内置 RF 标准库

**追溯**：REQ-04  
**负责模块**：`Taf.Keywords`

#### DDR-1.6.1 预置库清单

| 库名 | RF 模块 | 阶段一批量内置 |
|------|---------|---------------|
| BuiltIn | `BuiltIn` | 是 |
| Collections | `Collections` | 是 |
| DateTime | `DateTime` | 是 |
| Dialogs | `Dialogs` | 是 |
| OperatingSystem | `OperatingSystem` | 是 |
| Process | `Process` | 是 |
| String | `String` | 是 |
| Telnet | `Telnet` | 是 |
| XML | `XML` | 是 |
| Remote | `Remote` | 配置启用 |

- Robot Framework 版本锁定：**7.x**（写入 `project.json` 的 `rfVersion` 字段）
- 安装包内置 Python 嵌入式运行时 + RF 及上述库

**验收标准**：

- [ ] 新项目无需额外安装即可使用 BuiltIn.Log 等关键字
- [ ] `rfVersion` 与内置 RF 版本一致

#### DDR-1.6.2 Remote Library 配置

UI：Project Settings → Libraries → Add Remote

| 配置项 | 说明 |
|--------|------|
| URI | 如 `http://localhost:8270/` |
| timeout | 默认 60s |
| retryCount | 连接失败重试次数，默认 3 |
| retryInterval | 重试间隔，默认 5s |

**验收标准**：

- [ ] 配置 Remote 库后，远程关键字出现在关键字面板
- [ ] 连接失败显示明确错误信息

#### DDR-1.6.3 关键字文档面板

- 选中关键字时，底部或侧边显示离线 help 文档
- 内置 BuiltIn 等标准库 HTML/libdoc 缓存
- 自定义关键字显示 docstring

**验收标准**：

- [ ] 离线环境下可查看 BuiltIn 关键字文档
- [ ] 文档内容与 RF 7.x 官方 libdoc 一致

---

### DDR-1.7 项目配置管理

**追溯**：REQ-14  
**负责模块**：`Taf.Core`（`ProjectManager`）

#### `.tafproj` 文件结构（一用例一文件）

```text
MyProject.tafproj/              # ZIP 压缩包，扩展名 .tafproj
├── project.json                # 项目元数据
├── devices.json                # 设备映射（阶段三完善，阶段一可为空）
├── environment.json            # 全局变量与环境
├── keyword-paths.json          # 自定义关键字搜索路径
├── suites/
│   ├── Regression/             # TestSuite 目录
│   │   ├── suite.json          # Suite 元数据（名称、Settings、用例索引）
│   │   ├── TC_001_Login.robot  # 单用例 RF 文本（主编辑源）
│   │   ├── TC_001_Login.tcase  # 单用例 IR + 扩展元数据（JSON）
│   │   ├── TC_002_Logout.robot
│   │   └── TC_002_Logout.tcase
│   └── Smoke/
│       └── ...
├── keywords/
│   └── my_keywords.py
└── resources/                  # 阶段二起存放 DBC/ODX/A2L 等
```

**一用例一文件规则（DDR-1.7.5）**：

| 规则 | 说明 |
|------|------|
| 文件命名 | `{CaseId}_{ShortTitle}.robot`，CaseId 项目内唯一 |
| Suite 组织 | 每个 TestSuite 对应 `suites/{SuiteName}/` 目录 |
| 双文件同步 | `.robot` 为 RF 执行源；`.tcase` 存 IR + 元数据（tags、requirements 等） |
| Git 友好 | 每个用例独立文件，提交/回滚/blame 粒度为单用例 |
| 统计 | `suite.json` 维护 `testCaseRefs[]`，Explorer 可汇总用例数 |

#### `suite.json` Schema

```json
{
  "id": "regression",
  "name": "Regression",
  "testCaseCount": 42,
  "testCaseRefs": [
    { "id": "TC_001", "file": "TC_001_Login.robot", "title": "用户登录" }
  ],
  "settings": {
    "libraries": ["BuiltIn"],
    "suiteSetup": null,
    "suiteTeardown": null
  }
}
```

#### `project.json` Schema

```json
{
  "schemaVersion": "1.0",
  "name": "MyProject",
  "rfVersion": "7.0",
  "pythonPath": "./python",
  "createdAt": "2026-07-09T00:00:00Z",
  "modifiedAt": "2026-07-09T00:00:00Z",
  "defaultSettings": {
    "libraries": ["BuiltIn", "Collections"],
    "variables": {}
  }
}
```

#### DDR-1.7.1 项目生命周期

| 操作 | 行为 |
|------|------|
| 新建 | 向导：名称、路径、模板（空项目 / 示例项目） |
| 打开 | 解压/读取 `.tafproj`，校验 `schemaVersion` |
| 保存 | 增量写入变更文件，更新 `modifiedAt` |
| 另存为 | 复制完整项目到新路径 |

**验收标准**：

- [ ] 新建 → 编辑 → 保存 → 关闭 → 重新打开，数据一致
- [ ] 损坏的 `.tafproj` 显示明确错误，不崩溃

#### DDR-1.7.2 最近项目列表

- 存储于 `%APPDATA%/Taf/recent.json`
- 最多 10 条，按最后打开时间排序
- 启动页显示最近项目

**验收标准**：

- [ ] 打开项目后出现在启动页
- [ ] 不存在路径的项目灰显并提示

#### DDR-1.7.3 项目级 Settings

- RF Variables：键值对，写入 `environment.json`
- 默认 Library 导入列表
- 执行选项：超时、日志级别

**验收标准**：

- [ ] 项目变量 `${PROJECT_VAR}` 在套件中可用
- [ ] Settings 变更保存后持久化

#### DDR-1.7.4 迁移策略

- `schemaVersion`  semver 格式（`major.minor`）
- 打开旧版本项目时自动运行迁移脚本
- 迁移前备份原文件为 `.bak`

**验收标准**：

- [ ] 提供迁移单元测试（1.0 → 未来 1.1 占位）
- [ ] 迁移失败回滚并提示

#### DDR-1.7.5 一用例一文件

- 新建用例：在 Suite 下创建 `.robot` + `.tcase`，自动更新 `suite.json` 的 `testCaseRefs` 与 `testCaseCount`
- 删除用例：移除文件并更新索引
- 重命名：同步重命名 `.robot` / `.tcase`，更新引用
- 移动 Suite：剪切/粘贴目录，更新 `project.json` 中的 suite 注册表

**验收标准**：

- [ ] 每个 TestCase 对应唯一 `.robot` 文件，无多用例合并单文件
- [ ] Git diff 仅显示变更用例文件
- [ ] Explorer 显示的用例数与 `suite.json` 一致

---

### DDR-1.8 CLI 命令行（基础版）

**追溯**：REQ-12  
**负责模块**：`Taf.Cli`

#### 命令清单（阶段一）

| 命令 | 参数 | 说明 |
|------|------|------|
| `taf run` | `--project <path>`, `--suite <name>`, `--case <name>`, `--output <dir>`, `--tags <tags>`, `--exclude <tags>` | 执行用例 |
| `taf status` | `--job-id <id>` | 查询执行状态 |
| `taf stop` | `--job-id <id>` | 停止执行 |
| `taf pause` | `--job-id <id>` | 暂停（阶段一占位，阶段三完善） |
| `taf resume` | `--job-id <id>` | 继续（阶段一占位） |
| `taf version` | — | 显示版本 |

#### 退出码

| 码 | 含义 |
|----|------|
| 0 | 全部通过 |
| 1 | 有失败用例 |
| 2 | 环境/配置错误 |
| 3 | 用户中断 |

#### 输出

- 控制台：实时日志（`-v` 详细模式）
- 文件：`output/log.html`、`output/report.html`、`output/output.xml`（JUnit 兼容）

#### IPC

- CLI 启动执行引擎子进程，通过 gRPC（默认 `localhost:50051`）通信
- 支持 `--engine-url` 连接已运行的引擎实例

**验收标准**：

- [ ] `taf run --project X --suite Y` 在无 GUI 环境可执行
- [ ] 退出码与 RF 执行结果一致
- [ ] Jenkins Pipeline 示例可跑通（文档提供 Groovy snippet）

---

### DDR-1.9 UI Shell

**追溯**：REQ-13  
**负责模块**：`Taf.Vscode`（推荐）或 `Taf.Shell`（WPF 备选）

#### DDR-1.9.1 默认布局

**VS Code Workbench 布局（推荐）**：

| 区域 | 默认位置 | 内容 | VS Code 实现 |
|------|----------|------|--------------|
| **Project Explorer** | 左侧 Activity Bar | 项目资源树、Suite/Case 统计 | 扩展 `TreeView`（见 DDR-1.11） |
| Editor | 中央 | 图形 Webview / Monaco RF 文本 | `CustomTextEditor` + Webview Panel |
| Keyword Panel | 左侧 Secondary Side Bar | 关键字库 | `ViewContainer` 贡献点 |
| **Test Case Metadata** | 右侧 Side Bar | Tags、需求追溯、Git 信息 | Webview View（见 DDR-1.12） |
| Properties | 右侧（Metadata 下方） | 当前步骤属性 | Webview View |
| Output | 底部 Panel | 执行日志、问题列表 | `OutputChannel` |
| **Timeline / Git** | Explorer 底部或 Source Control | 文件变更历史、commit | VS Code 内置 Timeline |

**WPF 备选布局**：AvalonDock 实现等价面板，面板 ID 与 VS Code 扩展对齐，便于未来统一。

**验收标准**：

- [ ] 全部必备面板可开关（View 菜单或命令面板）
- [ ] 面板可拖拽停靠、浮动、标签页组合
- [ ] 重启后布局恢复（VS Code `workbench.state` / WPF `.layout`）

#### DDR-1.9.2 布局持久化

- VS Code：Workbench 内置状态持久化 + 扩展 `defaultLayout` 贡献（首次安装）
- WPF 备选：`%APPDATA%/Taf/layouts/default.layout`
- 菜单 View → Reset Layout 恢复 TAF 默认布局

**验收标准**：

- [ ] 重启 IDE 后布局恢复
- [ ] Reset Layout 恢复出厂默认而非空布局

#### DDR-1.9.3 主题

- 浅色主题（默认，VS Light 风格）
- 深色主题（VS Dark 风格）
- Tools → Options → Environment → Theme 切换

**验收标准**：

- [ ] 两种主题下控件可读性良好
- [ ] 主题切换无需重启

#### DDR-1.9.4 菜单结构

```text
File      新建项目 | 打开 | 保存 | 另存为 | 最近 | 退出
Edit      撤销 | 重做 | 查找 | 替换
View      面板开关 | 主题 | 重置布局
Test      运行 | 调试 | 停止 | 切换视图（图形/文本）
Tools     选项 | LLM 配置 | 插件管理（阶段三）
Help      文档 | 关于
```

#### DDR-1.9.5 工具栏

- Run（F5）、Stop（Shift+F5）、Toggle View（Ctrl+Shift+V）
- 运行配置下拉：当前 Suite / Case

#### DDR-1.9.6 输出窗口

- Build/Execution 日志流
- 执行完成后显示 report.html 超链接
- 双击错误跳转至对应用例步骤

**验收标准**：

- [ ] 全部菜单项有对应功能或阶段标注
- [ ] F5 运行当前用例，输出窗口显示进度

---

### DDR-1.10 Excel 用例模板（基础版）

**追溯**：REQ-15  
**负责模块**：`Taf.Core`（`ExcelImportExport`）

#### DDR-1.10.1 模板列定义

| 列名 | 必填 | 说明 |
|------|------|------|
| CaseID | 是 | 用例唯一标识 |
| Title | 是 | 用例标题 |
| StepNo | 是 | 步骤序号（同 CaseID 内递增） |
| Keyword | 是 | 关键字名（含库前缀，如 `BuiltIn.Log`） |
| Args | 否 | 参数，`|` 分隔 |
| Expected | 否 | 预期结果（写入 documentation 或 Comment） |
| Tags | 否 | 用例标签，逗号分隔（仅首行有效） |
| RequirementID | 否 | 需求 ID，逗号分隔，映射至 `metadata.requirements[]` |
| Priority | 否 | P0/P1/P2（映射为 Tag） |

#### DDR-1.10.2 导入

- File → Import → Excel Test Cases
- 解析 Excel（`.xlsx`，使用 ClosedXML 或 EPPlus）
- 按 CaseID 分组生成 `TestCase` IR
- 预览后确认导入

**验收标准**：

- [ ] 提供官方 Excel 模板下载（Tools → Export Template）
- [ ] 50 条用例导入 < 5s

#### DDR-1.10.3 导出（阶段一基础版）

- 将选中 Suite 导出为 Excel
- 阶段三完善：样式、往返无损、Expected 列回写

**验收标准**：

- [ ] 导出文件可在 Excel 中打开，列结构符合模板
- [ ] 导出后再导入，关键字与参数一致

---

### DDR-1.11 项目资源窗口（Project Explorer）

**追溯**：REQ-13, REQ-14  
**负责模块**：`Taf.Vscode/src/explorer`、`Taf.Core`（`ProjectTreeService`）

#### DDR-1.11.1 树形结构

```text
📁 MyProject
├── 📊 统计  Suites: 3 | TestCases: 128 | Keywords: 15
├── 📂 TestSuites
│   ├── 📁 Regression (42)
│   │   ├── 📄 TC_001_Login.robot
│   │   ├── 📄 TC_002_Logout.robot
│   │   └── ...
│   ├── 📁 Smoke (10)
│   └── 📁 HIL_Calibration (8)
├── 📂 Keywords
│   └── my_keywords.py
├── 📂 Resources
│   ├── gateway.dbc
│   └── ecu.odx
└── 📂 Configuration
    ├── devices.json
    └── environment.json
```

| 节点类型 | 图标/标签 | 交互 |
|----------|-----------|------|
| Project | 根节点 | 显示汇总统计 |
| TestSuite | 文件夹 + `(count)` | 展开/折叠；右键：Run Suite、New Case |
| TestCase | 单文件图标 | 双击打开；状态装饰（通过/失败/未运行/已修改） |
| Resource | 按类型区分 | 双击打开对应编辑器 |

#### DDR-1.11.2 统计信息

项目根及每个 Suite 节点显示：

| 指标 | 来源 |
|------|------|
| TestSuite 数量 | `project.json` → `suites[]` |
| TestCase 总数 | 各 `suite.json` → `testCaseCount` 求和 |
| 当前 Suite 用例数 | 对应 `suite.json` |
| 自定义关键字数 | `KeywordRegistry` 扫描结果 |

- 统计栏固定在 Project Explorer 顶部（`TreeView` 上方 Toolbar）
- 数据变更时通过 `IEventBus` / VS Code `onDidChangeTreeData` 刷新

**验收标准**：

- [ ] 根节点显示正确的 Suite 总数与 Case 总数
- [ ] 新建/删除用例后 1s 内统计更新
- [ ] 用例数与磁盘文件数一致

#### DDR-1.11.3 上下文菜单

| 节点 | 菜单项 |
|------|--------|
| Project | 新建 Suite、刷新、在文件管理器中打开 |
| TestSuite | 新建 TestCase、Run Suite、Import Excel |
| TestCase | Run、Debug、Reveal in Explorer、查看 Git 历史 |
| Resource | 替换文件、移除引用 |

#### DDR-1.11.4 装饰与状态

- **Git 状态**：`U`/`M`/`D` 与 VS Code SCM 装饰一致（`gitDecorationProvider`）
- **执行状态**：最近运行结果图标（绿/红/灰）
- **脏标记**：未保存用例显示圆点

**验收标准**：

- [ ] Git 修改的用例文件在树上有 `M` 标记
- [ ] 执行失败后对应用例节点显示红色图标

---

### DDR-1.12 测试用例元数据与需求追溯

**追溯**：REQ-01, REQ-14, REQ-15  
**负责模块**：`Taf.Core`（`TestCaseMetadata`）、`Taf.Vscode/src/metadataPanel`

#### DDR-1.12.1 元数据模型

存储于 `.tcase` 文件的 `metadata` 段（与 IR 同文件）：

```json
{
  "irVersion": "1.0",
  "id": "TC_001",
  "name": "用户登录",
  "tags": ["smoke", "P0", "gateway"],
  "documentation": "验证合法用户可登录系统",
  "metadata": {
    "author": "zhangsan",
    "createdAt": "2026-07-01T10:00:00Z",
    "modifiedAt": "2026-07-09T08:30:00Z",
    "version": "1.3",
    "priority": "P0",
    "status": "Approved",
    "requirements": [
      {
        "id": "REQ-1234",
        "title": "用户登录功能",
        "url": "https://alm.example.com/req/1234",
        "status": "Implemented"
      }
    ],
    "linkedCases": ["TC_002"],
    "customFields": {}
  },
  "steps": []
}
```

| 字段 | 说明 | UI 展示 |
|------|------|---------|
| `tags[]` | RF 执行标签，同步至 `[Tags]` | 标签 chips，可编辑 |
| `requirements[]` | 需求追溯 | 表格：ID、标题、链接、状态 |
| `priority` | P0/P1/P2 | 下拉框，同步为 tag |
| `status` | Draft/Review/Approved/Deprecated | 状态徽章 |
| `version` | 用例版本号（语义化） | 只读/手动递增 |
| `author` | 作者 | 只读，首次创建写入 |
| `linkedCases` | 关联用例 | 超链接，点击跳转 |

#### DDR-1.12.2 Test Case Metadata 面板

- 位置：右侧 Side Bar，`TAF: Test Case Info`
- 选中 TestCase 时自动加载；无选中时显示提示
- 分区：
  1. **Overview**：ID、Title、Status、Version、Priority
  2. **Tags**：可增删，保存同步至 `.tcase` 与 `.robot` `[Tags]`
  3. **Requirements Tracking**：需求列表 CRUD，支持自 ALM 粘贴 ID 批量导入
  4. **Documentation**：Markdown 预览
  5. **Links**：关联用例、外部 URL

**验收标准**：

- [ ] 修改 Tags 后 RF 文本 `[Tags]` 行同步更新
- [ ] 需求 ID 可点击打开浏览器（若配置了 url）
- [ ] 元数据保存不触发步骤内容丢失

#### DDR-1.12.3 需求追溯报告

- 菜单 Test → Requirements Traceability Report
- 输出：HTML/Excel 矩阵（需求 × 用例覆盖）
- CLI：`taf report traceability --project X --output matrix.html`

**验收标准**：

- [ ] 报告列出所有 requirement 及覆盖它的 TestCase
- [ ] 未覆盖需求高亮显示

#### DDR-1.12.4 与 Excel 导入导出对齐

- Excel 列 `RequirementID` 映射至 `metadata.requirements[].id`
- 导出时 Requirements 列合并为逗号分隔

**验收标准**：

- [ ] Excel 往返后 requirements 数组完整

---

### DDR-1.13 Git 集成与文件历史

**追溯**：REQ-13, REQ-14  
**负责模块**：`Taf.Vscode`（内置 Git）、`Taf.GitBridge`

#### DDR-1.13.1 集成策略

| 能力 | 实现方式 | 说明 |
|------|----------|------|
| 仓库检测 | VS Code 内置 Git | 项目目录即为 Git 工作区（推荐）或 `.tafproj` 解压目录 |
| 提交/推送/拉取 | Source Control 视图 | 无需自研 |
| 文件 Diff | 内置 diff 编辑器 | `.robot` 文本 diff；`.tcase` JSON diff |
| 行级 Blame | Timeline + GitLens（可选） | 每行最后修改者与 commit |
| 变更历史 | **Timeline 视图** | 单文件 commit 列表 |
| 图形化 diff | TAF Webview | IR 步骤级 diff（增值功能，阶段一可选） |

**项目打开流程**：

1. 用户 Open Folder 或 Open `.tafproj`（解压至工作区）
2. 扩展检测 `.git`，启用 SCM
3. `Taf.GitBridge` 为用例文件解析 `.tcase` metadata，缓存 `lastCommit` 摘要

#### DDR-1.13.2 用例级 Git 信息展示

**Metadata 面板 Git 区块**：

| 字段 | 来源 |
|------|------|
| Last Commit | `git log -1 --format` 对应当前 `.robot` 文件 |
| Commit Hash | 短 hash，点击打开 `git show` |
| Author / Date | 最后提交者与时间 |
| Commit Message | 最后一行提交说明 |
| File History | 链接至 Timeline 视图 |

**Project Explorer 悬停提示**：

```text
TC_001_Login.robot
Last commit: a1b2c3d by zhangsan (2026-07-08)
"fix: 修正登录超时参数"
```

#### DDR-1.13.3 Taf.GitBridge 服务

```csharp
public interface IGitBridge
{
    Task<GitFileInfo?> GetFileInfoAsync(string repoPath, string relativePath);
    Task<IReadOnlyList<GitCommitSummary>> GetFileHistoryAsync(string repoPath, string relativePath, int limit);
    Task<string?> GetBlameForLineAsync(string repoPath, string relativePath, int line);
}
```

- 封装 LibGit2Sharp 或调用 `git` CLI
- gRPC 暴露给 VS Code 扩展（扩展内也可直接用 `vscode.git` API）

**验收标准**：

- [ ] Metadata 面板显示当前用例最后 commit 信息
- [ ] Timeline 视图可查看 `.robot` 历史版本
- [ ] 右键 TestCase → Open File History 跳转 Timeline

#### DDR-1.13.4 `.tafproj` 与 Git 协作

- **推荐**：项目以**文件夹 + Git** 管理，`.tafproj` 仅用于导出/归档/CI 打包
- `project.json` 中 `sourceLayout: "folder" | "archive"` 标识
- CI 可使用 Git 仓库直接 `taf run`，无需 `.tafproj` 打包

**验收标准**：

- [ ] 文件夹模式：Explorer 与 Git 对同一目录操作
- [ ] Export `.tafproj` 不包含 `.git` 目录

#### DDR-1.13.5 提交规范（建议）

- Commit message 模板：`test({CaseId}): {description}`
- 扩展可选 Commit Smart：仅 staged 用例文件时自动填充 CaseId

**验收标准**：

- [ ] 文档提供 Conventional Commits 建议与示例

---


## 4. 阶段二：汽车电子协议与仿真

> **阶段目标**：交付汽车电子领域关键字库，支持 UDS、CAN/LIN、总线仿真、XCP 及 SOME/IP。

---

### DDR-2.1 UDS 诊断 / ODX

**追溯**：REQ-05  
**负责模块**：`Taf.Domain.Uds`

#### DDR-2.1.1 ODX 解析器

- 支持 ASAM ODX 2.2.0
- 输入：`.pdx`（ZIP）或独立 `.odx` XML
- 解析内容：DIAG-LAYER、COMPARAM、PROTOCOL、BASE-VARIANT、ECU-VARIANT
- 输出：`DiagnosticDatabase` 对象模型

**验收标准**：

- [ ] 可解析标准 ODX 2.2.0 示例 PDX 包
- [ ] 解析错误报告文件名与 XPath

#### DDR-2.1.2 诊断数据库模型

```csharp
public class DiagnosticDatabase
{
    public string EcuName { get; set; }
    public IList<DiagnosticService> Services { get; set; }
    public IList<DataIdentifier> Dids { get; set; }
    public IList<DtcDefinition> Dtcs { get; set; }
    public IList<RoutineDefinition> Routines { get; set; }
}

public class DiagnosticService
{
    public byte ServiceId { get; set; }
    public string Name { get; set; }
    public IList<Parameter> RequestParams { get; set; }
    public IList<Parameter> ResponseParams { get; set; }
}
```

**验收标准**：

- [ ] 模型覆盖 ISO 14229 常用服务（0x10, 0x11, 0x14, 0x19, 0x22, 0x2E, 0x27, 0x31 等）
- [ ] 模型可序列化为 JSON 供 UI 绑定

#### DDR-2.1.3 RF 关键字

| 关键字 | 参数 | 说明 |
|--------|------|------|
| UDS Connect | ecu, channel, address | 建立诊断会话 |
| UDS Disconnect | — | 断开 |
| UDS Diagnostic Session Control | sessionType | 0x10 |
| UDS Read DTC | statusMask | 0x19 读 DTC |
| UDS Clear DTC | groupOfDtc | 0x14 |
| UDS Read Data By Identifier | did | 0x22 |
| UDS Write Data By Identifier | did, data | 0x2E |
| UDS Routine Control | routineId, controlType, data | 0x31 |
| UDS Security Access | level, key | 0x27 |
| UDS Send Raw | hexPayload | 原始 UDS 帧 |

**验收标准**：

- [ ] 各关键字可在图形模式拖拽调用
- [ ] 基于 ODX 的参数自动填充下拉（DID 列表等）

#### DDR-2.1.4 传输层抽象

```csharp
public interface IUdsTransport
{
    Task ConnectAsync(UdsConnectionConfig config);
    Task<byte[]> SendReceiveAsync(byte[] request, TimeSpan timeout);
    Task DisconnectAsync();
}
```

实现：

| 实现类 | 协议 |
|--------|------|
| `DoCanTransport` | ISO-TP over CAN（阶段二必须） |
| `DoIpTransport` | DoIP over Ethernet（阶段二可选） |

**验收标准**：

- [ ] DoCAN 支持单帧/多帧/流控
- [ ] 超时与 NRC Negative Response 正确上报

#### DDR-2.1.5 参数编解码

- 基于 ODX `DATA-OBJECT-PROP`、`COMPU-METHOD`（LINEAR, TEXTTABLE, IDENTICAL）
- 自动转换物理值 ↔ 原始字节

**验收标准**：

- [ ] LINEAR 编解码精度误差 < 1e-6
- [ ] TEXTTABLE 枚举显示友好名称

#### DDR-2.1.6 UI：ODX 资源管理器

- 项目树 Resources → ODX 节点
- 双击打开服务浏览器：树形浏览 Service/DID/DTC
- 拖拽 DID 到用例生成 `Read Data By Identifier` 步骤

**验收标准**：

- [ ] 导入 PDX 后资源管理器显示 ECU 名称
- [ ] 服务浏览器搜索可用

---

### DDR-2.2 CAN/LIN DBC/LDF

**追溯**：REQ-06  
**负责模块**：`Taf.Domain.CanLin`

#### DDR-2.2.1 解析器

- DBC：支持 CAN 2.0 消息、信号、节点、属性、VAL_TABLE
- LDF：支持 LIN 帧、信号、调度表、节点属性
- 输出统一 `BusDatabase` 模型

```csharp
public class BusDatabase
{
    public BusType Type { get; }  // CAN | LIN
    public IList<MessageDefinition> Messages { get; }
    public IList<NodeDefinition> Nodes { get; }
}
```

**验收标准**：

- [ ] 可解析 Vector 示例 DBC 与 LDF
- [ ] 多路复用信号（DBC MUX）正确解析

#### DDR-2.2.2 RF 关键字

| 关键字 | 参数 | 说明 |
|--------|------|------|
| CAN Send Message | channel, messageNameOrId, signals | 发送报文 |
| CAN Wait Message | channel, messageNameOrId, timeout | 等待报文 |
| CAN Get Signal | channel, message, signal | 读取信号物理值 |
| CAN Set Signal | channel, message, signal, value | 设置信号值 |
| CAN Assert Signal | channel, message, signal, expected, tolerance | 断言 |
| LIN Send Frame | channel, frameName, signals | LIN 发送 |
| LIN Schedule Table | channel, tableName | 切换调度表 |

**验收标准**：

- [ ] 信号赋值后报文 DLC 与 DBC 定义一致
- [ ] 物理值与原始值换算正确（factor/offset）

#### DDR-2.2.3 多通道

- `devices.json` 中 CAN 设备映射：`logicalName → { driver, channel, bitrate }`
- 关键字 `channel` 参数接受逻辑名或数字索引

**验收标准**：

- [ ] 至少 2 路 CAN 通道同时收发互不干扰
- [ ] 通道未配置时返回明确错误

#### DDR-2.2.4 错误帧注入

| 错误类型 | 说明 |
|----------|------|
| BitError | 指定位翻转 |
| StuffError | 填充错误 |
| CRCError | CRC 篡改 |
| FrameLoss | 丢弃帧 |
| Delay | 延迟发送 |

配置 via 关键字 `CAN Inject Error` 或图形属性面板。

**验收标准**：

- [ ] 虚拟 CAN 驱动上可模拟 FrameLoss
- [ ] 注入后 DUT 行为可验证（日志记录注入事件）

#### DDR-2.2.5 录制与导出（可选）

- 运行时缓存报文，支持导出 BLF 或 ASC
- 关键字：`CAN Start Recording`、`CAN Stop Recording`、`CAN Export Log`

**验收标准**：

- [ ] 导出 ASC 可在 CANoe/CANalyzer 中打开
- [ ] 标记为可选，不阻塞阶段二核心验收

---

### DDR-2.3 残余总线仿真

**追溯**：REQ-07  
**负责模块**：`Taf.Domain.CanLin`（`BusSimulator`）

#### DDR-2.3.1 仿真节点配置

配置文件 `resources/simulation/{nodeName}.sim.json`：

```json
{
  "nodeName": "ECU_Gateway",
  "dbcFile": "gateway.dbc",
  "messages": [
    {
      "name": "EngineStatus",
      "cycleMs": 100,
      "signals": { "EngineSpeed": 800, "EngineRunning": 1 }
    },
    {
      "name": "DoorEvent",
      "trigger": "onChange",
      "signals": { "DoorOpen": 0 }
    }
  ]
}
```

**验收标准**：

- [ ] 从 DBC 节点选择可用报文列表
- [ ] 周期报文抖动 ≤ ±5ms（100ms 周期基准）

#### DDR-2.3.2 信号变化脚本

- 内置规则：`ramp`（线性变化）、`sine`（正弦）、`random`（随机）
- Python 回调：指定 `.py` 中 `def on_tick(signals, dt)` 函数

**验收标准**：

- [ ] ramp 规则下信号值按预期变化
- [ ] Python 回调异常不导致仿真崩溃

#### DDR-2.3.3 仿真引擎

- 独立后台线程/任务
- 状态机：Stopped → Running ↔ Paused
- 关键字：`Bus Sim Start`、`Bus Sim Stop`、`Bus Sim Pause`

**验收标准**：

- [ ] 启动仿真后 CAN 监视器可见周期报文
- [ ] Stop 后总线静默

#### DDR-2.3.4 VDI 集成

- 虚拟 CAN 驱动默认启用，无需硬件即可仿真
- 真实硬件驱动接入后，仿真与实测可切换（`devices.json` 配置）

**验收标准**：

- [ ] 无硬件环境下仿真可独立运行
- [ ] 切换驱动后配置热重载

#### DDR-2.3.5 UI：Bus Simulator 面板

- View → Bus Simulator
- 节点列表、报文监视器（实时信号值表格）
- Start/Stop 按钮，信号手动 override 滑块

**验收标准**：

- [ ] 面板实时刷新率 ≥ 10Hz
- [ ] 手动 override 立即反映到总线

---

### DDR-2.4 XCP 标定

**追溯**：REQ-08  
**负责模块**：`Taf.Domain.Xcp`

#### DDR-2.4.1 传输协议

| 传输 | 协议 | 阶段 |
|------|------|------|
| XCP on CAN | CAN + XCP CTO/DTO | 阶段二必须 |
| XCP on Ethernet | UDP/TCP | 阶段二必须 |

- 支持 XCP 1.x（ASAM XCP）
- 连接参数：masterId, slaveId, baudRate / ip, port

**验收标准**：

- [ ] 虚拟 XCP Slave 上 CONNECT 成功
- [ ] 断开重连 3 次内成功

#### DDR-2.4.2 A2L 解析

- 支持 ASAM A2L 关键条目：`CHARACTERISTIC`、`MEASUREMENT`、`RECORD_LAYOUT`、`COMPU_METHOD`
- 简化模式：CSV 变量列表（name, address, type, unit）作为 A2L 替代

**验收标准**：

- [ ] 解析示例 A2L 后变量数 > 0
- [ ] CSV 简化格式可导入

#### DDR-2.4.3 RF 关键字

| 关键字 | 参数 | 说明 |
|--------|------|------|
| XCP Connect | transport, config | 建立连接 |
| XCP Disconnect | — | 断开 |
| XCP Read Variable | name | 读取单个变量 |
| XCP Write Variable | name, value | 写入标定值 |
| XCP Start DAQ | listName | 启动 DAQ |
| XCP Stop DAQ | listName | 停止 DAQ |
| XCP Get DAQ Values | listName | 获取最新采样 |

**验收标准**：

- [ ] Read/Write 物理值与 A2L 类型匹配
- [ ] DAQ 采样率误差 ≤ ±10%

#### DDR-2.4.4 DAQ 配置 UI

- XCP DAQ Configurator 面板
- 从 A2L 浏览变量，添加到 DAQ 列表
- 配置采样率（event channel）

**验收标准**：

- [ ] UI 配置可保存至项目
- [ ] 加载后 DAQ 列表可一键启动

#### DDR-2.4.5 STIM（可选）

- 支持 STIM 写入周期性激励
- 优先级低于 DAQ，资源不足时可延期

**验收标准**：

- [ ] 标记可选；实现时 STIM 基本写入可用

---

### DDR-2.5 SOME/IP

**追溯**：REQ-09（中优先级）  
**负责模块**：`Taf.Domain.SomeIp`

#### DDR-2.5.1 SD 配置

配置文件 `resources/someip/services.json`：

```json
{
  "services": [
    {
      "serviceId": 4660,
      "instanceId": 1,
      "majorVersion": 1,
      "minorVersion": 0,
      "eventGroups": [1, 2]
    }
  ]
}
```

**验收标准**：

- [ ] 配置加载后可发起 SD Offer/Find
- [ ] 服务 ID 与 AUTOSAR 命名一致

#### DDR-2.5.2 RF 关键字

| 关键字 | 说明 |
|--------|------|
| SOME/IP Find Service | 服务发现 |
| SOME/IP Offer Service | 提供服务 |
| SOME/IP Subscribe Event | 订阅 EventGroup |
| SOME/IP Call Method | 同步/异步方法调用 |
| SOME/IP Send Event | 发送 Event |
| SOME/IP Start Simulation | 启动 SOME/IP 仿真节点 |

**验收标准**：

- [ ] 本地 loopback 上 Find/Offer 互通
- [ ] Method 调用返回 payload 正确解析

#### DDR-2.5.3 服务描述导入

- 优先支持简化 JSON/FIDL 格式
- 可选：ARXML 子集导入（阶段二可选）

**验收标准**：

- [ ] JSON 服务描述可导入并生成关键字参数 schema
- [ ] ARXML 为可选增强

#### DDR-2.5.4 以太网虚拟仿真

- 内置 SOME/IP SD + Service 虚拟节点
- 可与真实以太网 NIC 切换

**验收标准**：

- [ ] 无硬件时仿真节点可互相通信
- [ ] Wireshark 可抓包（真实 NIC 模式）

---

## 5. 阶段三：硬件抽象 / HIL / 集成

> **阶段目标**：交付 VDI 硬件抽象层、LABCAR HIL 集成、COM/gRPC 完整对外接口及 CLI 增强。

---

### DDR-3.1 虚拟设备接口（VDI）

**追溯**：REQ-16  
**负责模块**：`Taf.Vdi`

#### DDR-3.1.1 设备接口定义

**基础接口**：

```csharp
public interface IDeviceDriver : IAsyncDisposable
{
    string DeviceId { get; }
    DeviceType Type { get; }
    Task<DriverResult> InitializeAsync(DeviceConfig config);
}

public enum DeviceType
{
    AnalogInput, AnalogOutput, DigitalIO, PowerSupply,
    Pwm, CanBus, FaultInjection, Serial, Ssh, Custom
}
```

**功能接口**（按设备类型组合实现）：

```csharp
public interface IAnalogInput
{
    Task<double> ReadAIAsync(int channel);
    Task<double[]> ReadAIMultipleAsync(int[] channels);
}

public interface IAnalogOutput
{
    Task WriteAOAsync(int channel, double value);
}

public interface IDigitalIO
{
    Task<bool> ReadDIAsync(int channel);
    Task WriteDOAsync(int channel, bool value);
}

public interface IPowerSupply
{
    Task SetVoltageAsync(double voltage);
    Task SetCurrentLimitAsync(double current);
    Task<PowerSupplyMeasure> MeasureAsync();
}

public interface IPwm
{
    Task SetPwmAsync(int channel, double frequencyHz, double dutyCycle);
    Task<PwmMeasurement> MeasurePwmAsync(int channel);
}

public interface ICanDevice
{
    Task SendAsync(CanFrame frame);
    Task<CanFrame> ReceiveAsync(TimeSpan timeout);
    Task<CanFrame> ReceiveAsync(int filterId, TimeSpan timeout);
}

public interface IFaultInjection
{
    Task SetFaultAsync(int channel, FaultType faultType);
    Task ClearFaultAsync(int channel);
}

public enum FaultType
{
    OpenCircuit, ShortCircuit, ShortToBattery, ShortToGround
}

public interface ISerialDevice
{
    Task OpenAsync(SerialConfig config);
    Task<string> SendCommandAsync(string command, TimeSpan timeout);
    Task CloseAsync();
}

public interface ISshDevice
{
    Task ConnectAsync(SshConfig config);
    Task<string> ExecuteAsync(string command, TimeSpan timeout);
    Task DisconnectAsync();
}
```

**`DeviceConfig` Schema**：

```json
{
  "deviceId": "psu_main",
  "type": "PowerSupply",
  "driver": "Virtual",
  "parameters": {
    "channels": 1,
    "maxVoltage": 30.0,
    "maxCurrent": 5.0
  }
}
```

**验收标准**：

- [ ] 9 类设备接口均定义 XML 文档注释
- [ ] `DeviceConfig` 有 JSON Schema 校验文件

#### DDR-3.1.2 内置 VirtualDriver

每类设备提供虚拟实现，返回可配置模拟数据：

| 设备 | 模拟行为 |
|------|----------|
| AI | 返回配置默认值或 sine 波形 |
| AO | 记录写入值，可读回 |
| DI/DO | 可配置初始状态 |
| PowerSupply | 模拟电压/电流读回 |
| PWM | 记录设定值，Measure 返回设定 |
| CAN | 与 BusSimulator 联动 |
| FaultInjection | 日志记录，不影响虚拟 AI/DI |
| Serial | echo 模式 |
| SSH | 返回 mock 命令输出 |

**验收标准**：

- [ ] 无真实硬件时全部 VDI 关键字可执行
- [ ] 虚拟数据可通过 UI 配置

#### DDR-3.1.3 插件机制

```csharp
public interface IDeviceDriverFactory
{
    string DriverName { get; }
    IReadOnlyList<DeviceType> SupportedTypes { get; }
    IDeviceDriver CreateDriver(DeviceConfig config);
}
```

- 插件存放：`plugins/drivers/*.dll`
- 启动时反射加载实现 `IDeviceDriverFactory` 的类型
- Tools → Plugin Manager 列出已加载驱动

**验收标准**：

- [ ] 示例第三方驱动 DLL 可加载
- [ ] 驱动加载失败不影响 IDE 启动

#### DDR-3.1.4 供应商适配器模板

提供空壳模板项目：

| 模板 | 说明 |
|------|------|
| `Taf.Vdi.Template.NI` | NI-DAQmx 占位 |
| `Taf.Vdi.Template.Vector` | Vector XL Driver Library 占位 |
| `Taf.Vdi.Template.DSpace` | dSPACE XIL API 占位 |

模板含 README 与 `IDeviceDriverFactory` 实现骨架。

**验收标准**：

- [ ] 模板可编译通过
- [ ] 文档说明各 SDK 接入点

#### DDR-3.1.5 设备映射 UI

- Project Settings → Device Mapping
- 表格：Logical Name | Device Type | Driver | Physical ID | Channels
- RF 关键字使用 Logical Name，运行时解析为物理设备

**验收标准**：

- [ ] 映射保存至 `devices.json`
- [ ] 逻辑名重复时校验报错

#### DDR-3.1.6 RF 关键字命名规范

| 设备 | 关键字前缀 | 示例 |
|------|-----------|------|
| 模拟量输入 | VDI Read AI | `VDI Read AI  psu_sensor  0` |
| 模拟量输出 | VDI Write AO | `VDI Write AO  dac_out  0  3.3` |
| 数字量输入 | VDI Read DI | `VDI Read DI  gpio  3` |
| 数字量输出 | VDI Write DO | `VDI Write DO  relay  1  ${TRUE}` |
| 电源 | VDI Set Power Supply | `VDI Set Power Supply  psu_main  12.0  2.0` |
| PWM | VDI Set PWM / VDI Measure PWM | — |
| 故障注入 | VDI Set Fault | `VDI Set Fault  fi_ch0  OpenCircuit` |
| 串口 | VDI Serial Send | `VDI Serial Send  com1  AT\\r\\n` |
| SSH | VDI SSH Execute | `VDI SSH Execute  target  ls -la` |

**验收标准**：

- [ ] 全部关键字可在图形面板拖拽
- [ ] 参数与 `DeviceConfig` 一致

---

### DDR-3.2 HIL XIL / LABCAR

**追溯**：REQ-10  
**负责模块**：`Taf.Domain.Hil`

#### DDR-3.2.1 XIL API 封装

- 基于 ASAM XIL API 1.x
- C# 封装层：`IHilPort`、`IHilVariable`、`IHilExperiment`
- 实现方式：P/Invoke 官方 native DLL 或 ETAS 提供的 .NET binding

**验收标准**：

- [ ] 封装层接口与 XIL API 概念模型一致
- [ ] 无 LABCAR 环境时可 Mock 运行基本流程

#### DDR-3.2.2 LABCAR 特性

| 特性 | 说明 |
|------|------|
| RTIO 映射 | 加载 RTIO 映射表，逻辑名 ↔ 物理通道 |
| 实验环境 | 加载 `.exp` 实验配置文件 |
| ECU 网络 | 多 ECU 拓扑配置 |

配置文件路径存于 `resources/hil/labcar.json`。

**验收标准**：

- [ ] RTIO 映射文件可导入并在 UI 显示
- [ ] .exp 加载失败有明确错误

#### DDR-3.2.3 模型变量访问

| 关键字 | 说明 |
|--------|------|
| HIL Connect Experiment | 连接实验 |
| HIL Disconnect Experiment | 断开 |
| HIL Get Model Variable | 读取模型变量 |
| HIL Set Model Variable | 写入模型变量 |
| HIL Map Variable To VDI | 模型变量 ↔ VDI 逻辑名绑定 |

**验收标准**：

- [ ] Get/Set 变量值与 LABCAR 一致（集成测试环境）
- [ ] 变量类型自动转换（int/float/bool/array）

#### DDR-3.2.4 VDI 映射

- HIL 通道与 VDI 逻辑名双向绑定
- 用例中可混用 HIL 关键字与 VDI 关键字

**验收标准**：

- [ ] 绑定配置保存至 `devices.json` 的 `hilMappings` 段
- [ ] 绑定后 VDI Read AI 返回模型变量值

#### DDR-3.2.5 连接管理

- 状态：Disconnected → Connecting → Connected → Error
- 自动重连策略（可配置次数）
- 状态栏显示 HIL 连接指示器

**验收标准**：

- [ ] 连接/断开状态 UI 实时更新
- [ ] 实验异常断开时关键字返回明确错误

---

### DDR-3.3 COM + gRPC 对外接口

**追溯**：REQ-11  
**负责模块**：`Taf.Integration.Com`、`Taf.Integration.Grpc`

#### gRPC Service 定义（Protobuf v1）

**TestExecutionService**：

```protobuf
service TestExecutionService {
  rpc RunSuite(RunSuiteRequest) returns (RunSuiteResponse);
  rpc StopRun(StopRunRequest) returns (StopRunResponse);
  rpc GetStatus(GetStatusRequest) returns (GetStatusResponse);
  rpc StreamLog(StreamLogRequest) returns (stream LogEntry);
}
```

**DiagnosticService**：

```protobuf
service DiagnosticService {
  rpc Connect(UdsConnectRequest) returns (UdsConnectResponse);
  rpc SendUds(SendUdsRequest) returns (SendUdsResponse);
  rpc ReadDtc(ReadDtcRequest) returns (ReadDtcResponse);
}
```

**BusService**：

```protobuf
service BusService {
  rpc SendFrame(SendFrameRequest) returns (SendFrameResponse);
  rpc SubscribeSignals(SubscribeSignalsRequest) returns (stream SignalUpdate);
  rpc StartSimulation(StartSimRequest) returns (StartSimResponse);
  rpc StopSimulation(StopSimRequest) returns (StopSimResponse);
}
```

**CalibrationService**：

```protobuf
service CalibrationService {
  rpc XcpConnect(XcpConnectRequest) returns (XcpConnectResponse);
  rpc ReadVar(ReadVarRequest) returns (ReadVarResponse);
  rpc WriteVar(WriteVarRequest) returns (WriteVarResponse);
}
```

**DeviceService**：

```protobuf
service DeviceService {
  rpc ListDevices(ListDevicesRequest) returns (ListDevicesResponse);
  rpc ReadAI(ReadAIRequest) returns (ReadAIResponse);
  rpc WriteDO(WriteDORequest) returns (WriteDOResponse);
  // ... 其他 VDI 操作
}
```

**ProjectService**：

```protobuf
service ProjectService {
  rpc OpenProject(OpenProjectRequest) returns (OpenProjectResponse);
  rpc GetSuiteList(GetSuiteListRequest) returns (GetSuiteListResponse);
}
```

#### DDR-3.3.1 COM 互操作

| ProgID | 接口 | 说明 |
|--------|------|------|
| `Taf.Application` | `ITafApplication` | 应用入口 |
| `Taf.TestRunner` | `ITafTestRunner` | 用例执行 |
| `Taf.Diagnostics` | `ITafDiagnostics` | UDS 操作 |
| `Taf.Bus` | `ITafBus` | CAN/LIN 操作 |
| `Taf.Devices` | `ITafDevices` | VDI 操作 |

- 注册方式：安装程序写 Registry `HKCR`
- COM 方法签名与 gRPC 语义一致，返回 HRESULT

**验收标准**：

- [ ] VBScript/PowerShell 可创建 `Taf.TestRunner` 并调用 Run
- [ ] COM 与 gRPC 同一底层实现，结果一致

#### DDR-3.3.2 gRPC 服务端部署

| 模式 | 说明 |
|------|------|
| Embedded | IDE 启动时自动启动 gRPC（默认 port 50051） |
| Standalone | 独立 `Taf.Server.exe`，无 UI |

配置：`settings.json` → `grpc.port`, `grpc.mode`

**验收标准**：

- [ ] Standalone 模式可远程调用（防火墙允许）
- [ ] Embedded 模式 CLI 可连接

#### DDR-3.3.3 认证

- 本地 token：首次启动生成，存于 `%APPDATA%/Taf/grpc.token`
- 客户端需在 metadata 携带 `authorization: Bearer <token>`
- 可选：Windows 集成认证（企业版）

**验收标准**：

- [ ] 无 token 请求被拒绝（UNAUTHENTICATED）
- [ ] token 可 Regenerate

#### DDR-3.3.4 版本策略

- Proto package：`taf.v1`
- 新增字段使用 optional/repeated，不修改已有 field number
- 废弃 RPC 标记 `deprecated` 保留 ≥2 个 minor 版本

**验收标准**：

- [ ] 版本兼容性测试（v1 客户端 + v1.1 服务端）

#### DDR-3.3.5 客户端 SDK

提供示例：

- `examples/csharp/GrpcClient`
- `examples/python/grpc_client`

**验收标准**：

- [ ] 示例可编译/运行，完成 RunSuite + GetStatus 流程
- [ ] README 含 API 概述

---

### DDR-3.4 CLI 完整版

**追溯**：REQ-12（完善）  
**负责模块**：`Taf.Cli`

#### 新增命令

| 命令 | 参数 | 说明 |
|------|------|------|
| `taf device list` | `--project` | 列出设备映射 |
| `taf device read` | `--name`, `--channel` | 读取 VDI 值 |
| `taf bus simulate start` | `--project`, `--node` | 启动总线仿真 |
| `taf bus simulate stop` | `--project` | 停止仿真 |
| `taf project validate` | `--project` | 校验项目完整性 |

#### 并行执行

- `taf run --parallel N`：最多 N 个 suite 并行（独立进程）
- 各进程独立 output 目录：`output/run_{index}/`

#### Jenkins 集成

文档提供 Pipeline 示例：

```groovy
stage('Test') {
  steps {
    bat 'taf run --project MyProject.tafproj --suite Regression --output results'
    junit 'results/output.xml'
    archiveArtifacts 'results/log.html, results/report.html'
  }
}
```

**验收标准**：

- [ ] `--parallel 2` 两 suite 同时执行互不干扰
- [ ] pause/resume 在执行引擎运行时可用
- [ ] GitLab CI YAML 示例文档齐全

---

## 6. 跨阶段：非功能需求与质量属性

| 编号 | 类别 | 详细指标 | 验收方法 |
|------|------|----------|----------|
| NFR-01 | 性能 | 1000 步用例 IR 加载 < 2s；视图切换 < 500ms（100 步）；CAN 发送延迟 < 5ms（硬件依赖） | 性能基准测试脚本 |
| NFR-02 | 可靠性 | 执行引擎崩溃不影响 IDE；崩溃后自动重启引擎；项目 auto-save 每 5min | 故障注入测试 |
| NFR-03 | 可扩展性 | 新域关键字库 = 新 DLL + RF wrapper，IDE 零修改；驱动插件 DLL 热加载 | 插件模板验证 |
| NFR-04 | 安全 | 项目文件不含明文密码；SSH 私钥使用 OS 凭据管理器；gRPC token 认证 | 安全审计清单 |
| NFR-05 | 可维护性 | 模块间仅通过接口 + `IEventBus` 通信；圈复杂度 ≤ 15（核心模块） | 静态分析 |
| NFR-06 | 日志 | Serilog 结构化日志；级别 Trace~Fatal 可配置；日志输出至文件 + 输出窗口 | 日志配置测试 |
| NFR-07 | 国际化 | 资源文件（.resx）预留；阶段一 UI 中文；阶段三可选英文 | 资源完整性检查 |
| NFR-08 | 部署 | Windows 10/11 x64；安装包含 Python 3.11 嵌入式 + RF 7.x；MSI 或 Inno Setup | 干净 VM 安装测试 |
| NFR-09 | 可用性 | 新用户 30min 内可完成：新建项目 → 编写用例 → 运行 → 查看报告 | 可用性走查 |
| NFR-10 | 兼容 | 项目文件 forward compatible；RF 版本升级需 migration 工具 | 兼容性测试矩阵 |

---

## 附录 A：REQ → DDR 追溯矩阵

| 系统需求 | 需求摘要 | 详细设计章节 | 阶段 | 优先级 |
|----------|----------|-------------|------|--------|
| REQ-01 | 双模式用例编辑 | DDR-1.1, DDR-1.2, DDR-1.3, DDR-1.12 | 一 | 高 |
| REQ-02 | LLM 智能生成 | DDR-1.4 | 一 | 高 |
| REQ-03 | Python 自定义关键字 | DDR-1.5 | 一 | 高 |
| REQ-04 | 内置 RF 标准库 | DDR-1.6 | 一 | 高 |
| REQ-05 | UDS 诊断（ODX） | DDR-2.1 | 二 | 高 |
| REQ-06 | CAN/LIN（DBC/LDF） | DDR-2.2 | 二 | 高 |
| REQ-07 | 残余总线仿真 | DDR-2.3 | 二 | 高 |
| REQ-08 | XCP 标定 | DDR-2.4 | 二 | 高 |
| REQ-09 | SOME/IP | DDR-2.5 | 二 | 中 |
| REQ-10 | HIL XIL（LABCAR） | DDR-3.2 | 三 | 高 |
| REQ-11 | COM + gRPC 接口 | DDR-3.3 | 三 | 高 |
| REQ-12 | CLI 命令行 | DDR-1.8, DDR-3.4 | 一/三 | 高 |
| REQ-13 | VS 风格 UI | DDR-1.9, DDR-1.11, §2.5 | 一 | 高 |
| REQ-14 | 项目配置管理 | DDR-1.7, DDR-1.11, DDR-1.13 | 一 | 高 |
| REQ-15 | Excel 用例模板 | DDR-1.10, DDR-1.12, DDR-3.4 | 一/三 | 中 |
| REQ-16 | VDI 虚拟设备接口 | DDR-3.1 | 三 | 高 |

### DDR → REQ 反向索引

| DDR 编号 | 标题 | 追溯 REQ |
|----------|------|----------|
| DDR-1.1 | 统一用例模型（IR） | REQ-01 |
| DDR-1.2 | 图形化编辑器 | REQ-01, REQ-13 |
| DDR-1.3 | 文本编辑器 | REQ-01, REQ-04 |
| DDR-1.4 | LLM 智能生成 | REQ-02 |
| DDR-1.5 | Python 自定义关键字 | REQ-03 |
| DDR-1.6 | 内置 RF 标准库 | REQ-04 |
| DDR-1.7 | 项目配置管理 | REQ-14 |
| DDR-1.8 | CLI 基础版 | REQ-12 |
| DDR-1.9 | UI Shell | REQ-13 |
| DDR-1.10 | Excel 模板基础版 | REQ-15 |
| DDR-1.11 | 项目资源窗口 | REQ-13, REQ-14 |
| DDR-1.12 | 用例元数据与需求追溯 | REQ-01, REQ-14, REQ-15 |
| DDR-1.13 | Git 集成与文件历史 | REQ-13, REQ-14 |
| DDR-2.1 | UDS/ODX | REQ-05 |
| DDR-2.2 | CAN/LIN DBC/LDF | REQ-06 |
| DDR-2.3 | 残余总线仿真 | REQ-07 |
| DDR-2.4 | XCP 标定 | REQ-08 |
| DDR-2.5 | SOME/IP | REQ-09 |
| DDR-3.1 | VDI 虚拟设备接口 | REQ-16 |
| DDR-3.2 | HIL XIL/LABCAR | REQ-10 |
| DDR-3.3 | COM + gRPC | REQ-11 |
| DDR-3.4 | CLI 完整版 | REQ-12, REQ-15 |

---

## 附录 B：术语表

| 术语 | 英文 | 说明 |
|------|------|------|
| IR | Intermediate Representation | 用例中间表示，JSON 格式，图形与文本的桥梁 |
| RF | Robot Framework | 开源自动化测试框架 |
| ODX | Open Diagnostic Data Exchange | ASAM 诊断数据交换标准 |
| DBC | Database CAN | CAN 报文数据库文件格式 |
| LDF | LIN Description File | LIN 总线描述文件 |
| UDS | Unified Diagnostic Services | ISO 14229 统一诊断服务 |
| XCP | Universal Measurement and Calibration Protocol | ASAM 标定协议 |
| SOME/IP | Scalable service-Oriented MiddlewarE over IP | 车载以太网中间件 |
| VDI | Virtual Device Interface | 本系统定义的虚拟设备抽象接口 |
| HAL | Hardware Abstraction Layer | 硬件抽象层 |
| HIL | Hardware-in-the-Loop | 硬件在环仿真 |
| XIL | eXchangeable Instrumentation Library | ASAM 标准仪器库 API |
| LABCAR | — | ETAS 公司 HIL 仿真平台 |
| DoCAN | Diagnostics over CAN | ISO 15765 诊断传输 |
| DoIP | Diagnostics over IP | ISO 13400 诊断传输 |
| DAQ | Data Acquisition | XCP 数据采集 |
| STIM | Stimulation | XCP 数据激励 |
| SD | Service Discovery | SOME/IP 服务发现 |
| A2L | ASAM MCD-2 MC | 标定变量描述文件 |
| PDX | Package ODX | ODX 打包格式 |
| tafproj | TAF Project | 本项目专用工程文件扩展名 |
| ALM | Application Lifecycle Management | 需求/缺陷管理系统（Jira、Polarion 等） |
| Timeline | — | VS Code 内置文件变更历史视图 |
| tcase | TAF Test Case | 单用例 IR + 元数据 JSON 文件扩展名 |

---

## 附录 E：UI 面板清单与默认布局

### E.1 必备面板（阶段一）

| 面板 ID | 标题 | 位置 | 对应 DDR |
|---------|------|------|----------|
| `taf.projectExplorer` | TAF: Project | 左侧 Activity Bar | DDR-1.11 |
| `taf.keywordPanel` | TAF: Keywords | 左侧 Secondary Side Bar | DDR-1.2.2 |
| `taf.testCaseMetadata` | TAF: Test Case Info | 右侧 Side Bar | DDR-1.12 |
| `taf.stepProperties` | TAF: Properties | 右侧 Side Bar | DDR-1.2.3 |
| `taf.output` | TAF: Output | 底部 Panel | DDR-1.9.6 |
| `taf.llmAssistant` | TAF: AI Assistant | 右侧 Side Bar（可合并） | DDR-1.4 |
| `workbench.view.scm` | Source Control | 左侧 Activity Bar | DDR-1.13（内置） |
| `timeline` | Timeline | Explorer 底部 | DDR-1.13（内置） |

### E.2 阶段二/三增量面板

| 面板 ID | 标题 | 阶段 |
|---------|------|------|
| `taf.odxExplorer` | TAF: ODX Services | 二 |
| `taf.busSimulator` | TAF: Bus Simulator | 二 |
| `taf.xcpDaq` | TAF: XCP DAQ Config | 二 |
| `taf.deviceMapping` | TAF: Device Mapping | 三 |

### E.3 默认布局示意

```text
┌──────────┬─────────────────────────────────────┬──────────────┐
│ Project  │  Editor (Graph / RF Text)           │ Test Case    │
│ Explorer │                                     │ Metadata     │
│──────────│                                     │──────────────│
│ Keywords │                                     │ Properties   │
├──────────┴─────────────────────────────────────┴──────────────┤
│ Output / Terminal / Timeline                                   │
└───────────────────────────────────────────────────────────────┘
```

---

## 附录 C：参考标准

| 标准 | 版本 | 关联模块 |
|------|------|----------|
| ASAM ODX | 2.2.0 | DDR-2.1 |
| ISO 14229 (UDS) | — | DDR-2.1 |
| ISO 15765 (DoCAN) | — | DDR-2.1 |
| ISO 13400 (DoIP) | — | DDR-2.1 |
| ASAM XCP | 1.x | DDR-2.4 |
| ASAM A2L (MCD-2 MC) | — | DDR-2.4 |
| AUTOSAR SOME/IP | — | DDR-2.5 |
| ASAM XIL API | 1.x | DDR-3.2 |
| Robot Framework User Guide | 7.x | DDR-1.3, 1.6 |
| JSON Schema | draft 2020-12 | DDR-1.1, 1.7, 3.1 |

---

## 附录 D：验收检查清单

### 阶段一验收

- [ ] 新建 `.tafproj` 或 Git 文件夹项目并保存/重新打开
- [ ] Project Explorer 显示 Suite/Case 层级与用例统计
- [ ] 每个 TestCase 为独立 `.robot` 文件
- [ ] Test Case Metadata 面板编辑 tags 与 requirements
- [ ] Metadata 面板显示最后 Git commit 信息
- [ ] Timeline 可查看用例文件历史版本
- [ ] 图形编辑器拖拽关键字创建用例
- [ ] 切换至文本视图，RF 语法正确（Monaco）
- [ ] 文本修改后切换回图形，步骤同步
- [ ] 自定义 Python 关键字被发现并执行
- [ ] BuiltIn.Log 等标准关键字可用
- [ ] LLM 生成用例并插入（需配置 API）
- [ ] F5 运行用例，输出窗口显示结果
- [ ] `taf run` CLI 无 GUI 执行通过
- [ ] Excel 导入生成用例（含 RequirementID）
- [ ] VS Code Workbench 布局拖拽并持久化

### 阶段二验收

- [ ] 导入 ODX/PDX，UDS 关键字读写 DID
- [ ] 导入 DBC，CAN 发送/接收/信号断言
- [ ] 总线仿真节点产生周期报文
- [ ] XCP 连接并 Read/Write 变量
- [ ] SOME/IP Find/Offer 与 Method 调用（loopback）
- [ ] 错误帧注入日志可验证

### 阶段三验收

- [ ] 全部 9 类 VDI 虚拟驱动关键字执行通过
- [ ] 第三方驱动 DLL 插件加载
- [ ] LABCAR 实验连接与模型变量读写（测试环境）
- [ ] gRPC RunSuite + StreamLog 远程调用
- [ ] COM Taf.TestRunner.Run 调用成功
- [ ] `taf run --parallel 2` 并行执行
- [ ] Excel 导出再导入往返一致

### 非功能验收

- [ ] 1000 步用例加载 < 2s
- [ ] 执行引擎 kill 后 IDE 仍可用
- [ ] 配置文件中无明文密钥
- [ ] 干净 Windows VM 安装成功

---

**文档结束**
