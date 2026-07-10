# TAF VS Code Extension — POC

TestStand 风格序列表编辑器 + 汽车电子资源别名（DBC/LDF/ODX/A2L）。

## 功能（v0.4）

| 视图 | 说明 |
|------|------|
| **Project** | `suite.json` 用例索引 |
| **Resources** | DBC/LDF/ODX/A2L 树形浏览 + 别名插入 |
| **Keywords** | BuiltIn / UDS / CAN 关键字 |
| **Step Properties** | 步骤属性编辑 |

### Resources（资源别名 POC）

- 扫描工作区 `**/resources/resources.json`
- 树形展示：**别名 → 报文/信号/服务/DID/DTC/标定变量**
- **点击叶子节点**插入带 `${别名.元素}` 的测试步骤
- 示例：`samples/resources/`（gateway.dbc、ecu.odx、door.ldf、engine.a2l）

别名示例：

```
CAN.Gateway.EngineMsg.EngineSpeed   → CAN Assert Signal
UDS.ECU.DID_VIN                     → UDS Read Data By Identifier
XCP.Engine.EngSpeed                 → XCP Read Variable
```

RF 文本模式可引用 `samples/resources/aliases.robot` 中的变量定义。

## 构建与运行

```bash
cd Taf.Vscode
npm run install:all
npm run build
```

F5 → 打开 `Taf.Vscode/samples`：

1. **Resources** → `samples/resources` → `CAN.Gateway (DBC)` → `EngineMsg` → `EngineSpeed` → 点击插入
2. **Project** → 双击 `TC_001` 打开序列表（需先打开序列表再插入资源）

## 资源目录结构

```text
resources/
├── resources.json          # 别名注册表
├── gateway.dbc             # CAN 数据库（POC 占位）
├── gateway.dbc.index.json  # 解析索引（POC 由索引驱动，后续接 C# 解析器）
├── ecu.odx / ecu.odx.index.json
├── door.ldf / door.ldf.index.json
├── engine.a2l / engine.a2l.index.json
└── aliases.robot           # RF 别名变量
```

## 下一步

- [ ] C# 真实 DBC/ODX/A2L 解析器 → 自动生成 `.index.json`
- [ ] `Taf.Server` AliasResolver 执行时展开别名
- [ ] Step Properties 下拉选择 DID/信号

参见 [detailed-design.md](../detailed-design.md) DDR-2.1 ~ 2.4。
