/** POC keyword catalog — BuiltIn / domain libraries (DDR-1.2.2 subset). */

export interface KeywordDef {
  library: string;
  name: string;
  summary: string;
  defaultArgs?: string[];
}

export interface KeywordLibrary {
  name: string;
  keywords: KeywordDef[];
}

export const KEYWORD_LIBRARIES: KeywordLibrary[] = [
  {
    name: 'BuiltIn',
    keywords: [
      { library: 'BuiltIn', name: 'Log', summary: '写日志', defaultArgs: ['message'] },
      { library: 'BuiltIn', name: 'Should Be Equal', summary: '断言相等', defaultArgs: ['${actual}', '${expected}'] },
      { library: 'BuiltIn', name: 'Should Be True', summary: '断言为真', defaultArgs: ['${condition}'] },
      { library: 'BuiltIn', name: 'Fail', summary: '强制失败', defaultArgs: ['message'] },
      { library: 'BuiltIn', name: 'Run Keyword If', summary: '条件执行', defaultArgs: ['${condition}', 'Log', 'matched'] },
      { library: 'BuiltIn', name: 'Wait Until Keyword Succeeds', summary: '重试关键字', defaultArgs: ['5s', '1s', 'Log', 'retry'] },
      { library: 'BuiltIn', name: 'Set Variable', summary: '设置变量', defaultArgs: ['${value}'] },
      { library: 'BuiltIn', name: 'Get Time', summary: '获取时间', defaultArgs: [] },
    ],
  },
  {
    name: 'UDS',
    keywords: [
      {
        library: 'UDS',
        name: 'Diagnostic Session Control',
        summary: '诊断会话控制',
        defaultArgs: ['0x03'],
      },
      { library: 'UDS', name: 'Read DTC', summary: '读取故障码', defaultArgs: [] },
      { library: 'UDS', name: 'Clear DTC', summary: '清除故障码', defaultArgs: [] },
      { library: 'UDS', name: 'Security Access', summary: '安全访问', defaultArgs: ['0x01'] },
    ],
  },
  {
    name: 'CAN',
    keywords: [
      { library: 'CAN', name: 'Assert Signal', summary: '断言信号值', defaultArgs: ['EngineSpeed', '> 0'] },
      { library: 'CAN', name: 'Send Frame', summary: '发送 CAN 帧', defaultArgs: ['0x100', '${data}'] },
      { library: 'CAN', name: 'Wait Signal', summary: '等待信号', defaultArgs: ['EngineSpeed', '1000'] },
      { library: 'CAN', name: 'Set Signal', summary: '设置信号', defaultArgs: ['EngineSpeed', '0'] },
    ],
  },
  {
    name: 'Flow',
    keywords: [
      {
        library: 'Flow',
        name: 'Run Keyword If',
        summary: 'If 块',
        defaultArgs: ['${condition}'],
      },
      { library: 'Flow', name: 'FOR', summary: 'For 循环', defaultArgs: ['${i}', 'IN RANGE', '3'] },
    ],
  },
];

export function findKeywordDef(library: string, name: string): KeywordDef | undefined {
  for (const lib of KEYWORD_LIBRARIES) {
    const kw = lib.keywords.find((k) => k.library === library && k.name === name);
    if (kw) {
      return kw;
    }
  }
  return undefined;
}
