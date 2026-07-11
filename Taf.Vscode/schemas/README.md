# TAF 项目配置与资源类型 Schema

本目录定义 TAF 项目的 JSON 配置规范，供 VS Code 扩展与 `Taf.Server` 共用。

## 文件一览

| 文件 | 作用 |
|------|------|
| [`project.config.schema.json`](./project.config.schema.json) | 项目配置 Schema（Python 路径、关键字库） |
| [`resources.manifest.schema.json`](./resources.manifest.schema.json) | 统一资源清单 Schema |
| [`resource-types.catalog.json`](./resource-types.catalog.json) | **平台资源类型目录**（内置，定义各类资源支持的配置参数） |

## 1. 项目配置 `project.json`

位于工作区根目录，示例见 [`samples/project.json`](../samples/project.json)。

### Python 与 Robot Framework

```json
{
  "python": {
    "useBundled": true,
    "executable": "${project}/python/python.exe",
    "extraPaths": ["keywords/"]
  },
  "robotFramework": {
    "version": "7.0",
    "autoReloadKeywords": true
  }
}
```

- `python.executable`：自定义 Python 安装路径，支持 `${project}` / `${workspace}` 变量
- `useBundled: true` 时优先使用安装包内置 Python

### 关键字加载

```json
{
  "keywords": {
    "defaultLibraries": {
      "builtin": ["BuiltIn"],
      "flowControl": ["IF", "FOR"]
    },
    "standardLibraries": [
      { "name": "Collections", "enabled": true },
      { "name": "UDS", "enabled": true }
    ],
    "customLibraries": [
      { "path": "keywords/my_keywords.py", "enabled": true }
    ],
    "remoteLibraries": [
      { "uri": "http://localhost:8270/", "timeout": "60s" }
    ],
    "searchPaths": ["keywords/"]
  }
}
```

| 层级 | 说明 |
|------|------|
| `defaultLibraries.builtin` | 默认 RF 内建库（BuiltIn 等） |
| `defaultLibraries.flowControl` | 流程控制块：IF、FOR（映射序列表 If/For 节点） |
| `standardLibraries` | 额外导入 RF 标准库 |
| `customLibraries` | 自定义 `.py` 关键字库，扩展通过 libdoc 发现关键字 |
| `remoteLibraries` | RF Remote Library |
| `searchPaths` | 关键字搜索目录 |

## 2. 统一资源 `resources/resources.json`

**硬件与协议数据库合并为「资源」**，不再区分 `hardware.json` 与旧版 `resources.json`。

示例见 [`samples/resources/resources.json`](../samples/resources/resources.json)。

```json
{
  "schemaVersion": "1.1",
  "entries": {
    "CAN.Ch0": {
      "type": "can_channel",
      "category": "measurement",
      "properties": { "channelIndex": 0, "bitrate": 500000 },
      "binding": { "physicalDevice": "Vector VN1630 #1", "driver": "Vector" }
    },
    "CAN.Gateway": {
      "type": "dbc",
      "category": "network",
      "file": "gateway.dbc",
      "properties": { "channel": "${CAN.Ch0}" }
    }
  }
}
```

## 3. 资源类型目录 `resource-types.catalog.json`

扩展内置，**不可由用户修改**（用户通过 `resources.json` 添加实例）。

### 四大类别

| category | 中文 | 典型 type |
|----------|------|-----------|
| `network` | 网络协议 | dbc, ldf, someip, dds |
| `diagnostic` | 诊断协议 | odx, doip, a2l |
| `measurement` | 测试测量 | can_channel, analog_io, pwm, power_supply |
| `third_party` | 三方软件 | labcar, canoe, matlab, custom_software |

### 参数定义

每个 `types[]` 条目包含 `parameters[]`：

```json
{
  "key": "bitrate",
  "label": "波特率",
  "type": "number",
  "required": true,
  "default": 500000,
  "group": "protocol"
}
```

参数类型：`string` | `number` | `boolean` | `enum` | `variable` | `file` | `path`

参数分组：`general` | `database` | `protocol` | `hardware` | `binding` | `connection`

### 与 UI 的关系

- **添加资源向导**：按 category → type 两级选择，动态渲染 parameters
- **属性面板**：读取 catalog 中对应 type 的 parameters 生成表单
- **资源树**：有 `elementTree` 的类型（如 dbc）展示报文/信号；measurement 类为配置叶子

## 4. TypeScript 类型

对应实现见 [`src/config/types.ts`](../src/config/types.ts)、[`src/config/configLoader.ts`](../src/config/configLoader.ts)。

## 5. 迁移说明（POC → v1.1）

| 旧文件 | 新位置 |
|--------|--------|
| `hardware/hardware.json` | 合并到 `resources/resources.json`，type 如 `can_channel`、`pwm` |
| `resources/resources.json` (aliases) | 改为 `entries`，增加 `category` 字段 |
| `project.json` (占位) | 扩展 `python`、`keywords` 节 |

旧 POC 代码仍读取 legacy 格式；后续迭代将切换到 v1.1 manifest 与 catalog 驱动 UI。
