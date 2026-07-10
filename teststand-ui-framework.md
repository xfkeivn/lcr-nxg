# NI TestStand Sequence Editor 界面技术框架分析

**文档版本**：V1.0  
**编制日期**：2026年7月10日  
**分析来源**：本机安装 `TestStand 2023 Q4`（`C:\Program Files\National Instruments\TestStand 2023`）  
**关联文档**：[design.md](design.md)、[detailed-design.md](detailed-design.md)  

---

## 目录

1. [概述](#1-概述)
2. [总体技术架构](#2-总体技术架构)
3. [Sequence Editor 界面布局](#3-sequence-editor-界面布局)
4. [测试序列表编辑器（核心）](#4-测试序列表编辑器核心)
5. [步骤类型与图标机制](#5-步骤类型与图标机制)
6. [扩展与定制机制](#6-扩展与定制机制)
7. [TAF 对标实现方案](#7-taf-对标实现方案)
8. [能否做出类似编辑器？结论与路线图](#8-能否做出类似编辑器结论与路线图)

---

## 1. 概述

NI TestStand Sequence Editor（`SeqEdit.exe`）是一款面向测试开发工程师的**桌面序列 IDE**，其最核心的交互是 **Sequence View（测试序列表/grid）**：以表格行形式展示步骤，支持嵌套（If/For/Sequence Call）、图标、状态颜色、Setup/Teardown 分组，以及右侧步骤属性编辑。

本机分析结论：**TestStand 不是单一框架应用，而是多层混合架构**——.NET WinForms 壳 + 第三方 UI 库 + 原生 C++ 引擎 + CEF 浏览器 + 插件式步骤类型 DLL。

---

## 2. 总体技术架构

### 2.1 技术栈一览

| 层级 | 技术 | 关键文件 | 职责 |
|------|------|----------|------|
| 运行时 | .NET Framework 4.8 | `Bin\SeqEdit.exe.config` | 托管 UI 宿主 |
| 主程序 | C# WinForms | `Bin\SeqEdit.exe` | 窗口、菜单、视图编排 |
| UI 控件（表格/工具栏） | **DevExpress WinForms v20.1** | `DevExpress.XtraGrid.dll`、`XtraBars.dll`、`XtraTreeList.dll` | 网格、菜单栏、树 |
| UI 控件（停靠/MDI） | **Infragistics WinForms v19.2** | `Infragistics4.Win.*.dll` | 停靠面板、MDI 标签、工具栏 |
| UI 主题 | Infragistics Style Library | `DefaultSequenceEditorTheme.isl` | VS2005 风格停靠、Flat Tab |
| 序列表格适配 | 自研 FlexGrid 适配层 | `FlexGAdapter.dll` | **步骤列表渲染核心** |
| UI 原生桥 | C++ | `tsui.dll`、`tsuisupp.dll` | Win32 UI 与 Engine 桥接 |
| .NET 互操作 | C# | `TSDotNetSupport.dll` | Engine API 的 .NET 包装 |
| 执行引擎 | C++ | `TSEngine.dll` | 序列文件、步骤、变量、执行 |
| 内嵌 Web | **CEF (Chromium)** | `libcef.dll`、`CEFBrowserSubProcess.exe` | HTML 报告/部分视图 |
| 步骤类型插件 | C++ MFC DLL | `Components\StepTypes\*\*.dll` | 各步骤类型编辑/图标/逻辑 |
| 序列视图 API | COM/.NET ActiveX | `NationalInstruments.TestStand.Interop.UI` | 第三方 UI 嵌入 SequenceView |

### 2.2 架构图

```mermaid
flowchart TB
    subgraph winforms [.NET_WinForms_Shell]
        SeqEdit[SeqEdit.exe]
        DevExpress[DevExpress_XtraGrid_Bars_TreeList]
        Infragistics[Infragistics_UltraDock_UltraToolbars]
        DotNet[TSDotNetSupport.dll]
    end

    subgraph native [Native_C++]
        Engine[TSEngine.dll]
        TSUI[tsui.dll]
        FlexGrid[FlexGAdapter.dll]
        StepPlugins[StepType_DLLs]
    end

    subgraph embed [Embedded]
        CEF[libcef.dll]
    end

    SeqEdit --> DevExpress
    SeqEdit --> Infragistics
    SeqEdit --> DotNet
    DotNet --> Engine
    SeqEdit --> TSUI
    TSUI --> FlexGrid
    Engine --> StepPlugins
    SeqEdit --> CEF
```

### 2.3 与常见 IDE 框架对比

| 框架 | TestStand | TAF（当前设计） |
|------|-----------|-----------------|
| UI 宿主 | WinForms 桌面 EXE | VS Code 扩展 |
| 布局 | Infragistics Dock | VS Code Workbench |
| 步骤列表 | FlexGrid 表格行 | React Webview 序列表 |
| 属性面板 | WinForms/DevExpress 控件 | Webview Side Panel |
| 引擎 | TSEngine（闭源） | Robot Framework + C# 后端 |
| 扩展 | StepType DLL | Python 关键字 + Domain DLL |

---

## 3. Sequence Editor 界面布局

### 3.1 主要窗口区域

基于 NI 文档 `Doc\UsingtheTestStandUserInterfaces.html` 及本地 `DefaultUIConfigurationFile.xml` 分析：

```text
┌─────────────────────────────────────────────────────────────────────────┐
│  Menu Bar + Toolbars (Infragistics UltraToolbars + DevExpress Bars)     │
├──────────┬──────────────────────────────────────────────┬───────────────┤
│ Workspace│  Sequence View (步骤列表 - FlexGAdapter)      │ Step Settings │
│  Tree    │  ┌────┬──────────────────┬─────────┬────────┐ │ (属性 Tab)    │
│          │  │Icon│ Step Description │ Module  │ Status │ │               │
│  - Seqs  │  ├────┼──────────────────┼─────────┼────────┤ │  Args/Exprs   │
│  - Types │  │ ▶  │ Action: Log      │ BuiltIn │ Normal │ │  Pre/Post     │
│  - Files │  │ ▼  │ If (condition)   │ Flow    │ Normal │ │  Run Options  │
│          │  │    │   Action: ...    │         │        │ │               │
├──────────┴──────────────────────────────────────────────┴───────────────┤
│  Variables / Sequences / Types / Report / Output (Tabbed Panes)         │
└─────────────────────────────────────────────────────────────────────────┘
```

### 3.2 停靠与主题配置

`DefaultSequenceEditorTheme.isl` 关键配置：

| 组件 | 配置 | 效果 |
|------|------|------|
| UltraTabbedMdiManager | `ViewStyle=VisualStudio2005` | 类 VS 标签页 MDI |
| UltraDockManager | `WindowStyle=Windows` | Windows 风格停靠 |
| UltraToolbars | Flat 样式 | 扁平工具栏 |

### 3.3 配置文件

| 文件 | 作用 |
|------|------|
| `DefaultUIConfigurationFile.xml` | 步骤列表列、颜色表达式、图标开关 |
| `DefaultSequenceEditorTheme.isl` | Infragistics 主题 |
| `SeqEdit.aliases` | 路径别名 |

---

## 4. 测试序列表编辑器（核心）

这是 TestStand 最值得 TAF 对标的组件。

### 4.1 核心实现：`FlexGAdapter.dll` + `SequenceView`

| 特性 | 实现方式 | 配置/API |
|------|----------|----------|
| 表格行展示 | FlexGrid 适配器渲染每步一行 | `DefaultUIConfigurationFile.xml` |
| 步骤图标 | `StepIconsEnabled=true`，16px | `Step.LargeIconIndex` / API |
| 嵌套缩进 | Block 结构 + 树形展开 | `BlockDisplayOptions`（含 ShowStepIcons） |
| 步骤颜色 | 表达式驱动 | `ItemTextColorExpression`（Normal/Skip/Pass/Fail） |
| 注释行 | Comments 区域 | `ShowComments=true` |
| 网格线 | 水平线 | `HorizLines=true` |
| 列 | Description / Module / ... | 可配置列集合 |

**步骤颜色表达式（本机真实配置）**：

```javascript
Step.TS.Mode == "Normal" ? tsDefaultColor :
Step.TS.Mode == "Skip"   ? tsGray :
Step.TS.Mode == "Pass"   ? RGB(0,155,101) :
Step.TS.Mode == "Fail"   ? RGB(196,0,12) :
tsDefaultColor
```

### 4.2 Sequence View 行为模型

```mermaid
flowchart LR
    UserEdit[用户编辑步骤] --> FlexGrid[FlexGAdapter渲染]
    FlexGrid --> Engine[TSEngine步骤模型]
    Engine --> SeqFile[.seq序列文件]
    UserEdit --> Settings[Step Settings面板]
    Settings --> Engine
    Engine --> Exec[执行引擎]
    Exec --> FlexGrid
```

| 交互 | 行为 |
|------|------|
| 单击行 | 选中步骤，右侧 Step Settings 加载属性 |
| 双击 | 进入内联编辑或打开步骤类型对话框 |
| 拖拽 | 调整步骤顺序（同层级内） |
| 右键 | 插入步骤、复制、禁用(Skip)、Breakpoint |
| 展开/折叠 | If/For/Sequence 块的 Block 结构 |
| 执行态 | 当前步骤高亮，Pass/Fail 着色 |

### 4.3 步骤 Block 类型（Flow Control）

来自 `Components\StepTypes\FlowControl` 等插件：

| 类型 | 视觉 | 嵌套 |
|------|------|------|
| Action | 普通行 + 模块图标 | 否 |
| If / Else | 块头 + 缩进子步骤 | 是 |
| For / While | 块头 + 循环体 | 是 |
| Sequence Call | 调用图标 + 参数 | 可展开 |
| Label / Goto | 跳转标记 | 否 |
| Statement (Expression) | 表达式行 | 否 |
| Setup / Cleanup | 特殊分组 | 块级 |

---

## 5. 步骤类型与图标机制

### 5.1 图标存储位置

安装目录中**几乎没有独立 `.ico`/`.png` 文件**。图标来源：

| 来源 | 位置 | 用途 |
|------|------|------|
| StepType 插件 | `Components\StepTypes\*\*.dll` 内 `.rc` 资源 | 步骤类型 Large/Small Icon |
| DevExpress | `DevExpress.Images.v20.1.dll` | 工具栏/菜单通用图标 |
| Engine 索引 | `Step.SmallIconIndex` / `LargeIconIndex` | 运行时按索引取图标 |

> **法律提示**：TestStand 及 DevExpress 内嵌图标受许可协议保护，**不应提取用于 TAF 产品**。TAF 应使用自有 SVG/Codicons 图标集。

### 5.2 步骤类型插件架构

```text
Components/StepTypes/
├── FlowControl/       # If/For/While 等（C++ MFC, .vcxproj）
├── SyncSteps/         # Wait/Semaphore 等
├── CallExec/          # 调用外部程序
├── LabVIEWUtilitySteps/
└── MsgBox/
```

每个 StepType DLL 提供：

- 编辑对话框或 Edit Tab Panel
- Large/Small 图标资源
- 执行时 Engine 回调

---

## 6. 扩展与定制机制

NI 官方支持的 UI 扩展路径（合法）：

| 方式 | 语言 | 路径/文档 |
|------|------|-----------|
| Operator UI 示例 | C# / LabVIEW / CVI | `UserInterfaces\Full-Featured\` |
| TestStand UI Controls | ActiveX / .NET | `SequenceView`、`ReportView` 等 |
| 自定义 StepType Edit Tab | C# WinForms | [NI 文档：Custom Step Type Edit Tabs](https://www.ni.com/en/support/documentation/supplemental/18/creating-custom-step-type-edit-tabs-in-the-sequence-editor.html) |
| 基类 | .NET | `StepTypeSettingsPanel`（`NationalInstruments.TestStand.SeqEdit.Support`） |
| UI 控件 | .NET | `TSButton`、`TSComboBox`、`TSFlowControl` 等 |

---

## 7. TAF 对标实现方案

### 7.1 设计原则

**学 TestStand 的交互与信息架构，不复制其技术栈与视觉资产。**

| TestStand 特性 | TAF 对标组件 | 技术 |
|----------------|-------------|------|
| Workspace 树 | Project Explorer | VS Code `TreeDataProvider` |
| Sequence View 表格 | **Sequence Step List Editor** | React Webview Custom Editor |
| Step Settings | Properties + Metadata 面板 | Webview View |
| Variables 窗口 | Variables Panel | Webview / TreeView |
| 执行高亮 | 步骤行状态色 | CSS + 执行引擎 gRPC 推送 |
| 双模式编辑 | 序列表 ↔ RF 文本 | IR 同步引擎 |
| 步骤图标 | 自有 SVG 映射 | Codicons + 自定义 |

### 7.2 TAF 序列表编辑器设计（DDR-TS-01）

#### 7.2.1 界面布局（对标 TestStand Sequence View）

```text
┌──────────────────────────────────────────────────────────────────┐
│  Toolbar: Insert | Delete | MoveUp | MoveDown | Skip | Breakpoint │
├────┬───┬────────────────────────────┬──────────────┬───────────────┤
│ #  │Ico│ Description                │ Keyword/Lib  │ Status        │
├────┼───┼────────────────────────────┼──────────────┼───────────────┤
│ 1  │ ● │ BuiltIn.Log                │ BuiltIn      │ Normal        │
│ 2  │ ◆ │ IF  ${var} > 0             │ Flow         │ Normal        │
│ 2.1│ ● │   UDS Read DTC             │ UDS          │ Normal        │
│ 2.2│ ● │   CAN Assert Signal        │ CAN          │ Normal        │
│ 3  │ ▣ │ FOR  ${i}  IN RANGE  10    │ Flow         │ Normal        │
│ 3.1│ ● │   BuiltIn.Log  ${i}        │ BuiltIn      │ Normal        │
└────┴───┴────────────────────────────┴──────────────┴───────────────┘
```

#### 7.2.2 技术选型

| 组件 | 推荐方案 | 备选 |
|------|----------|------|
| 序列表格 | **@tanstack/react-table** + 自研树形行 | AG Grid Community |
| 拖拽排序 | **@dnd-kit/sortable** | react-beautiful-dnd |
| 嵌套 Block | 递归行模型 + 缩进 + 展开折叠 | Sequential Workflow Designer |
| 图标 | VS Code Codicons + TAF SVG | Tabler Icons |
| 属性面板 | 右侧 Webview，动态表单 | — |
| 宿主 | VS Code Custom Editor（`.tcase`） | Webview Panel |
| 数据 | TAF IR JSON | — |
| 后端 | `Taf.Server` gRPC | — |

**为何不用 DevExpress/FlexGrid**：TAF 基于 VS Code，应使用 Web 技术；DevExpress 授权费用高且与 VS Code 生态不兼容。

#### 7.2.3 行数据模型

```typescript
interface SequenceStepRow {
  id: string;
  stepNumber: string;          // "1", "2.1", "3.1"
  nodeType: StepNodeType;      // Keyword | If | For | ...
  icon: string;                // codicon 或 svg id
  description: string;         // 显示文本
  library: string;             // BuiltIn | UDS | CAN | ...
  status: 'Normal' | 'Skip' | 'Pass' | 'Fail' | 'Running';
  indentLevel: number;
  expanded: boolean;
  children?: SequenceStepRow[];
  keywordCall?: KeywordCall;   // 对应 IR
}
```

#### 7.2.4 与 TestStand 功能对标表

| TestStand 功能 | TAF 阶段 | 优先级 |
|----------------|--------|--------|
| 步骤列表表格 | 阶段一 POC | 高 |
| 嵌套 If/For 缩进 | 阶段一 | 高 |
| 步骤图标 | 阶段一 | 高 |
| 单击选中 → 属性面板 | 阶段一 | 高 |
| 拖拽排序 | 阶段一 | 高 |
| Skip/启用禁用 | 阶段一 | 高 |
| 执行态高亮 Pass/Fail | 阶段一 | 高 |
| Breakpoint | 阶段二 | 中 |
| 注释行 (Comments) | 阶段一 | 中 |
| Setup/Teardown 分组 | 阶段一 | 高 |
| 表达式内联编辑 | 阶段二 | 中 |
| 步骤类型插件 DLL | 阶段三（Python 关键字替代） | 中 |

#### 7.2.5 步骤图标映射（TAF 自有）

| nodeType / 库 | 图标 | 色 |
|---------------|------|-----|
| Keyword (BuiltIn) | `codicon-symbol-method` | 默认 |
| UDS | `taf-icon-uds` (SVG) | 蓝 |
| CAN/LIN | `taf-icon-can` (SVG) | 绿 |
| XCP | `taf-icon-xcp` (SVG) | 紫 |
| If/Else | `codicon-git-branch` | 橙 |
| For/While | `codicon-loop` | 橙 |
| Sequence/Block | `codicon-list-tree` | 灰 |
| Setup | `codicon-debug-start` | 青 |
| Teardown | `codicon-debug-stop` | 青 |
| Skip 状态 | 行文字 `tsGray` | 灰 |
| Fail 状态 | 行文字 | `#C4000C` |
| Pass 状态 | 行文字 | `#009B65` |

### 7.3 系统架构（TAF 序列表编辑器）

```mermaid
flowchart TB
    subgraph vscode [VSCode_Extension]
        CustomEditor[SequenceEditor_CustomEditor]
        PropsPanel[StepProperties_WebviewView]
        Explorer[ProjectExplorer]
    end

    subgraph webview [React_Webview]
        StepTable[SequenceStepTable]
        DnDKit[dnd_kit_Sortable]
        IconMap[StepIconRegistry]
    end

    subgraph backend [Taf_Server]
        IRService[IR_SyncService]
        RFEngine[RF_ExecutionEngine]
    end

    Explorer -->|open .tcase| CustomEditor
    CustomEditor --> StepTable
    StepTable --> DnDKit
    StepTable -->|select row| PropsPanel
    CustomEditor <-->|postMessage/gRPC| IRService
    RFEngine -->|execution state| CustomEditor
    IRService -->|IR JSON| StepTable
```

### 7.4 通信协议（Extension ↔ Webview ↔ Server）

**Webview → Extension**：

| message.type |  payload | 行为 |
|--------------|----------|------|
| `step.select` | `{ stepId }` | 更新属性面板 |
| `step.insert` | `{ afterId, nodeType }` | IR 插入步骤 |
| `step.delete` | `{ stepId }` | IR 删除 |
| `step.reorder` | `{ stepId, newIndex }` | IR 排序 |
| `step.update` | `{ stepId, keywordCall }` | IR 更新参数 |
| `step.toggleSkip` | `{ stepId }` | 切换 Skip 标签 |
| `save` | `{ ir }` | 写入 `.tcase` + 同步 `.robot` |

**Server → Webview（执行态）**：

| message.type | payload |
|--------------|---------|
| `exec.stepStart` | `{ stepId }` |
| `exec.stepEnd` | `{ stepId, status: Pass/Fail }` |
| `exec.highlight` | `{ stepId }` |

---

## 8. 能否做出类似编辑器？结论与路线图

### 8.1 结论

**可以。** TestStand 序列表编辑器的核心交互（表格步骤行、嵌套、图标、属性面板、执行高亮）均可在 TAF 中实现，且无需 WinForms/DevExpress：

- **宿主**：VS Code Custom Editor（优于 TestStand 的 WinForms MDI）
- **序列表**：React + TanStack Table + dnd-kit（对标 FlexGAdapter）
- **数据**：TAF IR JSON（对标 TSEngine 步骤模型）
- **执行**：Robot Framework（对标 TestStand Engine）

TAF 甚至在 **Git 集成、双模式 RF 文本同步、跨平台潜力** 上可优于 TestStand。

### 8.2 实施路线图

#### 阶段 A：POC（2–3 周）

| 任务 | 交付物 |
|------|--------|
| VS Code 扩展脚手架 | `Taf.Vscode/`（Vite + React） |
| 序列表组件 | `SequenceStepTable.tsx`（10 行 mock 数据） |
| 嵌套缩进 + 展开折叠 | If/For 块展示 |
| 行选中 → 属性面板 | 动态表单 POC |
| IR 读写 | 读写 `.tcase` JSON |

#### 阶段 B：MVP（4–6 周）

| 任务 | 交付物 |
|------|--------|
| dnd-kit 拖拽排序 | 步骤 reorder |
| IR ↔ RF 双向同步 | 集成 `Taf.Core` |
| 执行高亮 | gRPC 推送 Pass/Fail 着色 |
| 步骤图标注册表 | BuiltIn + 自定义关键字图标 |
| Skip / Tags | 行状态 + RF `[Tags]` 同步 |

#### 阶段 C：完整版（8–12 周）

| 任务 | 交付物 |
|------|--------|
| 域关键字图标 | UDS/CAN/XCP 步骤 |
| Breakpoint | 调试集成 |
| 表达式编辑器 | 内联 `${var}` 编辑 |
| 性能 | 1000 步流畅滚动（虚拟列表） |

### 8.3 建议仓库结构

```text
lcr-nxg/
├── design.md
├── detailed-design.md
├── teststand-ui-framework.md          # 本文档
└── Taf.Vscode/                        # 下一步实现
    ├── package.json
    ├── src/
    │   ├── extension.ts
    │   ├── editors/
    │   │   └── SequenceEditorProvider.ts
    │   └── panels/
    │       └── StepPropertiesProvider.ts
    └── webview/
        ├── src/
        │   ├── App.tsx
        │   ├── components/
        │   │   ├── SequenceStepTable.tsx
        │   │   ├── StepRow.tsx
        │   │   ├── StepToolbar.tsx
        │   │   └── StepPropertiesForm.tsx
        │   ├── models/
        │   │   └── SequenceStepRow.ts
        │   └── bridge/
        │       └── vscode.ts
        └── vite.config.ts
```

### 8.4 POC 验收标准

- [ ] 打开 `.tcase` 文件，显示 TestStand 风格的步骤表格
- [ ] If/For 嵌套步骤正确缩进与展开/折叠
- [ ] 单击行，右侧属性面板显示关键字参数
- [ ] 拖拽改变步骤顺序，IR JSON 同步更新
- [ ] Skip 步骤行变灰
- [ ] 模拟执行时当前步骤高亮，Pass 绿 / Fail 红
- [ ] 保存后 `.robot` 文本与序列表一致

---

## 附录 A：本机 TestStand 2023 关键文件索引

| 路径 | 说明 |
|------|------|
| `Bin\SeqEdit.exe` | Sequence Editor 主程序 |
| `Bin\TSEngine.dll` | 核心引擎 |
| `Bin\FlexGAdapter.dll` | 序列表格适配 |
| `Bin\tsui.dll` | UI 原生桥 |
| `Bin\DefaultUIConfigurationFile.xml` | 步骤列表 UI 配置 |
| `Bin\DefaultSequenceEditorTheme.isl` | Infragistics 主题 |
| `Components\StepTypes\` | 步骤类型插件源码/二进制 |
| `UserInterfaces\Full-Featured\CSharp\` | C# Operator UI 示例 |
| `API\DotNET\Assemblies\` | .NET API |
| `Doc\UsingtheTestStandUserInterfaces.html` | UI 参考文档 |

## 附录 B：NI 官方参考链接

- [TestStand UI Development Best Practices](https://www.ni.com/en/support/documentation/supplemental/08/teststand-user-interface-development-best-practices.html)
- [Creating Custom Step Type Edit Tabs](https://www.ni.com/en/support/documentation/supplemental/18/creating-custom-step-type-edit-tabs-in-the-sequence-editor.html)
- [Working with TestStand Simple UI - C#](https://www.ni.com/en/support/documentation/supplemental/14/working-with-the-teststand-simple-user-interface---c--net.html)

---

**文档结束**
