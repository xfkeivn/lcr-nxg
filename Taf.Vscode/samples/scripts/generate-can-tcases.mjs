/**
 * Generate gateway.dbc (100 signals), index, aliases, and 100 .tcase files.
 * Run: node scripts/generate-can-tcases.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const samplesDir = path.resolve(__dirname, '..');
const resourcesDir = path.join(samplesDir, 'resources');

/** @typedef {{ name: string; unit: string; comment: string; startBit: number; length: number; factor?: number; offset?: number; min?: number; max?: number }} SignalDef */
/** @typedef {{ name: string; id: number; dlc: number; comment: string; signals: SignalDef[] }} MessageDef */

const MESSAGE_TEMPLATES = [
  { name: 'EngineMsg', id: 0x100, dlc: 8, comment: '发动机状态', signals: [
    { name: 'EngineSpeed', unit: 'rpm', comment: '发动机转速', startBit: 0, length: 16, min: 0, max: 8000 },
    { name: 'EngineTemp', unit: 'degC', comment: '冷却液温度', startBit: 16, length: 8, offset: -40, min: -40, max: 215 },
    { name: 'EngineLoad', unit: '%', comment: '发动机负荷', startBit: 24, length: 8, min: 0, max: 100 },
    { name: 'ThrottlePos', unit: '%', comment: '节气门开度', startBit: 32, length: 8, min: 0, max: 100 },
  ]},
  { name: 'GatewayStatus', id: 0x200, dlc: 4, comment: '网关状态', signals: [
    { name: 'GatewayReady', unit: '', comment: '网关就绪标志', startBit: 0, length: 1, min: 0, max: 1 },
    { name: 'BusActive', unit: '', comment: '总线激活', startBit: 1, length: 1, min: 0, max: 1 },
    { name: 'ErrorFlag', unit: '', comment: '错误标志', startBit: 2, length: 1, min: 0, max: 1 },
    { name: 'WakeUpSource', unit: '', comment: '唤醒源', startBit: 8, length: 8, min: 0, max: 255 },
  ]},
  { name: 'VehicleSpeedMsg', id: 0x101, dlc: 8, comment: '车速信息', signals: [
    { name: 'VehicleSpeed', unit: 'km/h', comment: '车速', startBit: 0, length: 16, min: 0, max: 300 },
    { name: 'WheelSpeedFL', unit: 'km/h', comment: '左前轮速', startBit: 16, length: 16, min: 0, max: 300 },
    { name: 'WheelSpeedFR', unit: 'km/h', comment: '右前轮速', startBit: 32, length: 16, min: 0, max: 300 },
    { name: 'Odometer', unit: 'km', comment: '里程表', startBit: 48, length: 16, min: 0, max: 999999 },
  ]},
  { name: 'BrakeMsg', id: 0x102, dlc: 6, comment: '制动系统', signals: [
    { name: 'BrakePressure', unit: 'bar', comment: '制动压力', startBit: 0, length: 16, min: 0, max: 250 },
    { name: 'ABSActive', unit: '', comment: 'ABS激活', startBit: 16, length: 1, min: 0, max: 1 },
    { name: 'ParkingBrake', unit: '', comment: '驻车制动', startBit: 17, length: 1, min: 0, max: 1 },
    { name: 'BrakePedalPos', unit: '%', comment: '制动踏板位置', startBit: 24, length: 8, min: 0, max: 100 },
  ]},
  { name: 'SteerMsg', id: 0x103, dlc: 8, comment: '转向系统', signals: [
    { name: 'SteerAngle', unit: 'deg', comment: '方向盘转角', startBit: 0, length: 16, offset: -720, min: -720, max: 720 },
    { name: 'SteerTorque', unit: 'Nm', comment: '转向扭矩', startBit: 16, length: 16, min: 0, max: 50 },
    { name: 'SteerSpeed', unit: 'deg/s', comment: '转向角速度', startBit: 32, length: 16, min: 0, max: 1000 },
    { name: 'EPSStatus', unit: '', comment: 'EPS状态', startBit: 48, length: 8, min: 0, max: 15 },
  ]},
  { name: 'BatteryMsg', id: 0x104, dlc: 8, comment: '高压电池', signals: [
    { name: 'BatteryVoltage', unit: 'V', comment: '电池电压', startBit: 0, length: 16, factor: 0.1, min: 0, max: 1000 },
    { name: 'BatteryCurrent', unit: 'A', comment: '电池电流', startBit: 16, length: 16, offset: -500, min: -500, max: 500 },
    { name: 'SOC', unit: '%', comment: '荷电状态', startBit: 32, length: 8, min: 0, max: 100 },
    { name: 'SOH', unit: '%', comment: '健康状态', startBit: 40, length: 8, min: 0, max: 100 },
  ]},
  { name: 'ClimateMsg', id: 0x105, dlc: 6, comment: '空调气候', signals: [
    { name: 'CabinTemp', unit: 'degC', comment: ' cabin温度', startBit: 0, length: 8, offset: -40, min: -40, max: 80 },
    { name: 'ACCompressor', unit: '', comment: '压缩机状态', startBit: 8, length: 1, min: 0, max: 1 },
    { name: 'FanSpeed', unit: '%', comment: '风扇转速', startBit: 16, length: 8, min: 0, max: 100 },
    { name: 'DefrostActive', unit: '', comment: '除霜激活', startBit: 24, length: 1, min: 0, max: 1 },
  ]},
  { name: 'DoorMsg', id: 0x106, dlc: 4, comment: '车门状态', signals: [
    { name: 'DoorFL', unit: '', comment: '左前门', startBit: 0, length: 1, min: 0, max: 1 },
    { name: 'DoorFR', unit: '', comment: '右前门', startBit: 1, length: 1, min: 0, max: 1 },
    { name: 'DoorRL', unit: '', comment: '左后门', startBit: 2, length: 1, min: 0, max: 1 },
    { name: 'DoorRR', unit: '', comment: '右后门', startBit: 3, length: 1, min: 0, max: 1 },
  ]},
  { name: 'LightMsg', id: 0x107, dlc: 4, comment: '灯光控制', signals: [
    { name: 'HeadLight', unit: '', comment: '前大灯', startBit: 0, length: 1, min: 0, max: 1 },
    { name: 'TailLight', unit: '', comment: '尾灯', startBit: 1, length: 1, min: 0, max: 1 },
    { name: 'TurnSignalL', unit: '', comment: '左转向灯', startBit: 2, length: 1, min: 0, max: 1 },
    { name: 'TurnSignalR', unit: '', comment: '右转向灯', startBit: 3, length: 1, min: 0, max: 1 },
  ]},
  { name: 'ADASMsg', id: 0x108, dlc: 8, comment: 'ADAS功能', signals: [
    { name: 'ACCActive', unit: '', comment: 'ACC激活', startBit: 0, length: 1, min: 0, max: 1 },
    { name: 'LaneKeep', unit: '', comment: '车道保持', startBit: 1, length: 1, min: 0, max: 1 },
    { name: 'TargetDistance', unit: 'm', comment: '目标距离', startBit: 8, length: 16, min: 0, max: 200 },
    { name: 'FCWLevel', unit: '', comment: '前碰撞预警等级', startBit: 24, length: 4, min: 0, max: 3 },
  ]},
  { name: 'TransMsg', id: 0x109, dlc: 6, comment: '变速箱', signals: [
    { name: 'GearPosition', unit: '', comment: '挡位', startBit: 0, length: 4, min: 0, max: 15 },
    { name: 'TransTemp', unit: 'degC', comment: '变速箱油温', startBit: 8, length: 8, offset: -40, min: -40, max: 215 },
    { name: 'TransSpeed', unit: 'rpm', comment: '输入轴转速', startBit: 16, length: 16, min: 0, max: 8000 },
    { name: 'ClutchStatus', unit: '', comment: '离合器状态', startBit: 32, length: 2, min: 0, max: 3 },
  ]},
  { name: 'FuelMsg', id: 0x10a, dlc: 4, comment: '燃油系统', signals: [
    { name: 'FuelLevel', unit: '%', comment: '燃油液位', startBit: 0, length: 8, min: 0, max: 100 },
    { name: 'FuelRate', unit: 'L/h', comment: '瞬时油耗', startBit: 8, length: 16, min: 0, max: 100 },
    { name: 'FuelPressure', unit: 'kPa', comment: '燃油压力', startBit: 24, length: 16, min: 0, max: 1000 },
    { name: 'FuelTemp', unit: 'degC', comment: '燃油温度', startBit: 40, length: 8, offset: -40, min: -40, max: 120 },
  ]},
  { name: 'TPMSMsg', id: 0x10b, dlc: 8, comment: '胎压监测', signals: [
    { name: 'TirePressureFL', unit: 'kPa', comment: '左前胎压', startBit: 0, length: 16, min: 0, max: 500 },
    { name: 'TirePressureFR', unit: 'kPa', comment: '右前胎压', startBit: 16, length: 16, min: 0, max: 500 },
    { name: 'TirePressureRL', unit: 'kPa', comment: '左后胎压', startBit: 32, length: 16, min: 0, max: 500 },
    { name: 'TirePressureRR', unit: 'kPa', comment: '右后胎压', startBit: 48, length: 16, min: 0, max: 500 },
  ]},
  { name: 'HVACMsg', id: 0x10c, dlc: 6, comment: 'HVAC控制', signals: [
    { name: 'SetpointTemp', unit: 'degC', comment: '设定温度', startBit: 0, length: 8, offset: -40, min: 16, max: 32 },
    { name: 'RecircMode', unit: '', comment: '内循环模式', startBit: 8, length: 1, min: 0, max: 1 },
    { name: 'ACMode', unit: '', comment: 'AC模式', startBit: 9, length: 2, min: 0, max: 3 },
    { name: 'BlowerLevel', unit: '', comment: '鼓风机档位', startBit: 16, length: 4, min: 0, max: 7 },
  ]},
  { name: 'SeatMsg', id: 0x10d, dlc: 4, comment: '座椅调节', signals: [
    { name: 'SeatHeatFL', unit: '', comment: '左前座椅加热', startBit: 0, length: 2, min: 0, max: 3 },
    { name: 'SeatHeatFR', unit: '', comment: '右前座椅加热', startBit: 2, length: 2, min: 0, max: 3 },
    { name: 'SeatVentFL', unit: '', comment: '左前座椅通风', startBit: 4, length: 2, min: 0, max: 3 },
    { name: 'SeatVentFR', unit: '', comment: '右前座椅通风', startBit: 6, length: 2, min: 0, max: 3 },
  ]},
  { name: 'MirrorMsg', id: 0x10e, dlc: 4, comment: '后视镜', signals: [
    { name: 'MirrorFoldL', unit: '', comment: '左镜折叠', startBit: 0, length: 1, min: 0, max: 1 },
    { name: 'MirrorFoldR', unit: '', comment: '右镜折叠', startBit: 1, length: 1, min: 0, max: 1 },
    { name: 'MirrorHeat', unit: '', comment: '后视镜加热', startBit: 2, length: 1, min: 0, max: 1 },
    { name: 'MirrorDim', unit: '', comment: '防眩目', startBit: 3, length: 1, min: 0, max: 1 },
  ]},
  { name: 'WiperMsg', id: 0x10f, dlc: 4, comment: '雨刮系统', signals: [
    { name: 'WiperSpeed', unit: '', comment: '雨刮速度', startBit: 0, length: 4, min: 0, max: 5 },
    { name: 'WasherActive', unit: '', comment: '喷水激活', startBit: 4, length: 1, min: 0, max: 1 },
    { name: 'RainSensor', unit: '', comment: '雨量传感器', startBit: 8, length: 8, min: 0, max: 255 },
    { name: 'WiperPark', unit: '', comment: '雨刮归位', startBit: 16, length: 1, min: 0, max: 1 },
  ]},
  { name: 'ABSMsg', id: 0x110, dlc: 6, comment: 'ABS系统', signals: [
    { name: 'ABSEnabled', unit: '', comment: 'ABS使能', startBit: 0, length: 1, min: 0, max: 1 },
    { name: 'ABSFault', unit: '', comment: 'ABS故障', startBit: 1, length: 1, min: 0, max: 1 },
    { name: 'WheelSlipFL', unit: '%', comment: '左前滑移率', startBit: 8, length: 8, min: 0, max: 100 },
    { name: 'WheelSlipFR', unit: '%', comment: '右前滑移率', startBit: 16, length: 8, min: 0, max: 100 },
  ]},
  { name: 'ESPMsg', id: 0x111, dlc: 6, comment: 'ESP稳定', signals: [
    { name: 'ESPEnabled', unit: '', comment: 'ESP使能', startBit: 0, length: 1, min: 0, max: 1 },
    { name: 'ESPIntervene', unit: '', comment: 'ESP介入', startBit: 1, length: 1, min: 0, max: 1 },
    { name: 'YawRate', unit: 'deg/s', comment: '横摆角速度', startBit: 8, length: 16, offset: -100, min: -100, max: 100 },
    { name: 'LatAccel', unit: 'm/s2', comment: '横向加速度', startBit: 24, length: 16, offset: -20, min: -20, max: 20 },
  ]},
  { name: 'AirbagMsg', id: 0x112, dlc: 4, comment: '安全气囊', signals: [
    { name: 'AirbagReady', unit: '', comment: '气囊就绪', startBit: 0, length: 1, min: 0, max: 1 },
    { name: 'SeatbeltFL', unit: '', comment: '左前安全带', startBit: 1, length: 1, min: 0, max: 1 },
    { name: 'SeatbeltFR', unit: '', comment: '右前安全带', startBit: 2, length: 1, min: 0, max: 1 },
    { name: 'CrashDetected', unit: '', comment: '碰撞检测', startBit: 3, length: 1, min: 0, max: 1 },
  ]},
  { name: 'RadarMsg', id: 0x113, dlc: 8, comment: '毫米波雷达', signals: [
    { name: 'ObjDistance1', unit: 'm', comment: '目标1距离', startBit: 0, length: 16, min: 0, max: 250 },
    { name: 'ObjSpeed1', unit: 'km/h', comment: '目标1速度', startBit: 16, length: 16, min: 0, max: 300 },
    { name: 'ObjDistance2', unit: 'm', comment: '目标2距离', startBit: 32, length: 16, min: 0, max: 250 },
    { name: 'RadarStatus', unit: '', comment: '雷达状态', startBit: 48, length: 8, min: 0, max: 255 },
  ]},
  { name: 'CameraMsg', id: 0x114, dlc: 4, comment: '摄像头', signals: [
    { name: 'LaneDetected', unit: '', comment: '车道线检测', startBit: 0, length: 1, min: 0, max: 1 },
    { name: 'LaneOffset', unit: 'cm', comment: '车道偏移', startBit: 8, length: 16, offset: -200, min: -200, max: 200 },
    { name: 'CameraFault', unit: '', comment: '摄像头故障', startBit: 24, length: 1, min: 0, max: 1 },
    { name: 'CameraStatus', unit: '', comment: '摄像头状态', startBit: 25, length: 3, min: 0, max: 7 },
  ]},
  { name: 'ParkingMsg', id: 0x115, dlc: 6, comment: '泊车辅助', signals: [
    { name: 'ParkAssistActive', unit: '', comment: '泊车辅助激活', startBit: 0, length: 1, min: 0, max: 1 },
    { name: 'ParkDistanceRear', unit: 'cm', comment: '后方距离', startBit: 8, length: 16, min: 0, max: 500 },
    { name: 'ParkDistanceFront', unit: 'cm', comment: '前方距离', startBit: 24, length: 16, min: 0, max: 500 },
    { name: 'ParkMode', unit: '', comment: '泊车模式', startBit: 40, length: 4, min: 0, max: 15 },
  ]},
  { name: 'PowerMsg', id: 0x116, dlc: 8, comment: '电源管理', signals: [
    { name: 'KL15', unit: '', comment: '点火状态', startBit: 0, length: 1, min: 0, max: 1 },
    { name: 'KL30Voltage', unit: 'V', comment: '常电电压', startBit: 8, length: 16, factor: 0.01, min: 0, max: 20 },
    { name: 'SleepRequest', unit: '', comment: '休眠请求', startBit: 24, length: 1, min: 0, max: 1 },
    { name: 'PowerMode', unit: '', comment: '电源模式', startBit: 32, length: 4, min: 0, max: 15 },
  ]},
  { name: 'DiagMsg', id: 0x117, dlc: 8, comment: '诊断广播', signals: [
    { name: 'DiagSession', unit: '', comment: '诊断会话', startBit: 0, length: 8, min: 0, max: 255 },
    { name: 'SecurityLevel', unit: '', comment: '安全等级', startBit: 8, length: 8, min: 0, max: 255 },
    { name: 'CommActive', unit: '', comment: '通信激活', startBit: 16, length: 1, min: 0, max: 1 },
    { name: 'NMState', unit: '', comment: '网络管理状态', startBit: 24, length: 8, min: 0, max: 255 },
  ]},
];

function buildDbc(messages) {
  const lines = [
    'VERSION ""',
    '',
    'NS_ :',
    '    NS_DESC_',
    '    CM_',
    '    BA_DEF_',
    '    BA_',
    '    VAL_',
    '',
    'BS_:',
    '',
    'BU_: Gateway ECU',
    '',
  ];

  for (const msg of messages) {
    lines.push(`BO_ ${msg.id} ${msg.name}: ${msg.dlc} Gateway`);
    for (const sig of msg.signals) {
      const factor = sig.factor ?? 1;
      const offset = sig.offset ?? 0;
      const min = sig.min ?? 0;
      const max = sig.max ?? (1 << sig.length) - 1;
      const unit = sig.unit ? `"${sig.unit}"` : '""';
      lines.push(
        ` SG_ ${sig.name} : ${sig.startBit}|${sig.length}@1+ (${factor},${offset}) [${min}|${max}] ${unit} Gateway`
      );
    }
    lines.push('');
  }
  return lines.join('\n');
}

function buildIndex(messages) {
  return {
    messages: messages.map((msg) => ({
      name: msg.name,
      id: `0x${msg.id.toString(16).toUpperCase()}`,
      comment: msg.comment,
      signals: msg.signals.map((sig) => ({
        name: sig.name,
        unit: sig.unit,
        comment: sig.comment,
        min: sig.min,
        max: sig.max,
      })),
    })),
  };
}

function buildAliases(messages) {
  const lines = ['*** Variables ***', '# TAF 资源别名 — CAN Gateway DBC (auto-generated)'];
  for (const msg of messages) {
    lines.push(`${'${CAN.Gateway.' + msg.name + '}'}`.padEnd(42) + msg.name);
    for (const sig of msg.signals) {
      const alias = `\${CAN.Gateway.${msg.name}.${sig.name}}`;
      lines.push(`${alias.padEnd(42)}${sig.name}`);
    }
  }
  lines.push('${UDS.ECU.DID_VIN}                    0xF190');
  lines.push('${UDS.ECU.DID_SoftwareVersion}      0xF1A0');
  lines.push('${UDS.ECU.Svc_DiagnosticSessionControl}    0x03');
  lines.push('${XCP.Engine.EngSpeed}                EngSpeed');
  lines.push('');
  return lines.join('\n');
}

/** @param {SignalDef} sig */
function assertionForSignal(sig) {
  if (sig.max === 1 && sig.min === 0 && sig.length <= 2) {
    return '>= 0';
  }
  if (sig.unit === 'degC' || sig.unit === 'deg' || (sig.offset && sig.offset < 0)) {
    return `>= ${sig.min ?? 0}`;
  }
  if (sig.unit === '%' || sig.unit === 'km/h' || sig.unit === 'rpm' || sig.unit === 'kPa' || sig.unit === 'bar' || sig.unit === 'V' || sig.unit === 'A' || sig.unit === 'm' || sig.unit === 'cm' || sig.unit === 'km' || sig.unit === 'L/h' || sig.unit === 'Nm' || sig.unit === 'deg/s' || sig.unit === 'm/s2') {
    return '>= 0';
  }
  return '>= 0';
}

function keywordStep(id, library, name, args, extra = {}) {
  return {
    id,
    nodeType: 'Keyword',
    keywordCall: {
      library,
      name,
      arguments: args.map((a) => (typeof a === 'string' ? { value: a, valueType: 'literal' } : a)),
    },
    ...extra,
  };
}

function buildTcase(index, msg, sig) {
  const caseNum = String(index).padStart(3, '0');
  const id = `TC_CAN_${caseNum}`;
  const alias = `CAN.Gateway.${msg.name}.${sig.name}`;
  const msgVar = `\${CAN.Gateway.${msg.name}}`;
  const sigVar = `\${CAN.Gateway.${msg.name}.${sig.name}}`;
  const condition = assertionForSignal(sig);
  const unitSuffix = sig.unit ? ` — ${sig.unit}` : '';

  return {
    irVersion: '1.0',
    id,
    name: `CAN ${msg.name}.${sig.name} 信号验证`,
    tags: ['can', 'dbc', 'gateway', 'auto'],
    documentation: `验证 gateway.dbc 中 ${msg.name}.${sig.name}（${sig.comment}）信号值 ${condition}`,
    metadata: {
      author: 'taf-generator',
      canDb: {
        file: 'gateway.dbc',
        message: msg.name,
        messageId: `0x${msg.id.toString(16).toUpperCase()}`,
        signal: sig.name,
        unit: sig.unit,
        range: [sig.min, sig.max],
      },
    },
    setup: [
      keywordStep(`${id}-setup-1`, 'BuiltIn', 'Log', [`[${id}] 准备 CAN 通道 \${CAN.Ch0}`]),
      keywordStep(`${id}-setup-2`, 'BuiltIn', 'Log', [`DBC: gateway.dbc / ${msg.name} (0x${msg.id.toString(16).toUpperCase()})`]),
    ],
    steps: [
      keywordStep(`${id}-step-1`, 'BuiltIn', 'Log', [`开始验证 ${alias}`]),
      keywordStep(
        `${id}-step-2`,
        'CAN',
        'Assert Signal',
        [
          { value: '${CAN.Ch0}', valueType: 'variable' },
          { value: msgVar, valueType: 'variable' },
          { value: sigVar, valueType: 'variable' },
          { value: condition, valueType: 'literal' },
        ],
        {
          metadata: {
            resourceRef: {
              alias,
              kind: `${msg.name}.${sig.name}`,
              elementKind: 'signal',
            },
          },
          comment: `${alias}${unitSuffix}`,
        }
      ),
      keywordStep(`${id}-step-3`, 'BuiltIn', 'Log', [`${alias} 断言通过: ${condition}`]),
    ],
    teardown: [
      keywordStep(`${id}-teardown-1`, 'BuiltIn', 'Log', [`[${id}] CAN 信号验证完成`]),
    ],
  };
}

function buildRobot(ir) {
  const INDENT = '    ';
  const lines = ['*** Settings ***'];
  if (ir.documentation) {
    lines.push(`${INDENT}Documentation${INDENT.repeat(2)}${ir.documentation}`);
  }
  lines.push(`${INDENT}Library${INDENT.repeat(2)}BuiltIn`);
  lines.push(`${INDENT}Library${INDENT.repeat(2)}CAN`);
  lines.push('', '*** Variables ***', '', '*** Test Cases ***', ir.name);
  if (ir.tags?.length) {
    lines.push(`${INDENT}[Tags]${INDENT}${ir.tags.join(INDENT)}`);
  }
  if (ir.documentation) {
    lines.push(`${INDENT}[Documentation]${INDENT}${ir.documentation}`);
  }

  const setupParts = (ir.setup ?? []).map((s) => stepToRobotInline(s));
  if (setupParts.length === 1) {
    lines.push(`${INDENT}[Setup]${INDENT}${setupParts[0]}`);
  } else if (setupParts.length > 1) {
    lines.push(`${INDENT}[Setup]${INDENT}Run Keywords${INDENT}${setupParts.join(`${INDENT}AND${INDENT}`)}`);
  }

  const teardownParts = (ir.teardown ?? []).map((s) => stepToRobotInline(s));
  if (teardownParts.length === 1) {
    lines.push(`${INDENT}[Teardown]${INDENT}${teardownParts[0]}`);
  } else if (teardownParts.length > 1) {
    lines.push(`${INDENT}[Teardown]${INDENT}Run Keywords${INDENT}${teardownParts.join(`${INDENT}AND${INDENT}`)}`);
  }

  for (const step of ir.steps) {
    lines.push(`${INDENT}${stepToRobotInline(step)}`);
  }

  lines.push('', '*** Keywords ***', '');
  return lines.join('\n');
}

function stepToRobotInline(step) {
  const args = (step.keywordCall?.arguments ?? [])
    .filter((a) => a.name !== '__skip')
    .map((a) => a.value);
  const name = step.keywordCall?.name ?? 'Log';
  return args.length ? `${name}${'    '.repeat(1)}${args.join('    ')}` : name;
}

function main() {
  const flat = [];
  for (const msg of MESSAGE_TEMPLATES) {
    for (const sig of msg.signals) {
      flat.push({ msg, sig });
    }
  }

  if (flat.length !== 100) {
    console.error(`Expected 100 signals, got ${flat.length}`);
    process.exit(1);
  }

  fs.writeFileSync(path.join(resourcesDir, 'gateway.dbc'), buildDbc(MESSAGE_TEMPLATES), 'utf8');
  fs.writeFileSync(
    path.join(resourcesDir, 'gateway.dbc.index.json'),
    JSON.stringify(buildIndex(MESSAGE_TEMPLATES), null, 2) + '\n',
    'utf8'
  );
  fs.writeFileSync(path.join(resourcesDir, 'aliases.robot'), buildAliases(MESSAGE_TEMPLATES), 'utf8');

  const canDir = path.join(samplesDir, 'can');
  fs.mkdirSync(canDir, { recursive: true });

  const suiteRefs = [{ id: 'TC_001', file: 'TC_001_Login.robot', title: '用户登录验证' }];

  flat.forEach(({ msg, sig }, i) => {
    const index = i + 1;
    const tcase = buildTcase(index, msg, sig);
    const filename = `${tcase.id}.tcase`;
    fs.writeFileSync(path.join(canDir, filename), JSON.stringify(tcase, null, 2) + '\n', 'utf8');
    fs.writeFileSync(path.join(canDir, `${tcase.id}.robot`), buildRobot(tcase), 'utf8');
    suiteRefs.push({
      id: tcase.id,
      file: `can/${tcase.id}.robot`,
      title: tcase.name,
    });
  });

  const suite = {
    id: 'samples',
    name: 'TAF Samples',
    testCaseCount: suiteRefs.length,
    testCaseRefs: suiteRefs,
    settings: {
      libraries: ['BuiltIn', 'UDS', 'CAN'],
      suiteSetup: null,
      suiteTeardown: null,
    },
  };
  fs.writeFileSync(path.join(samplesDir, 'suite.json'), JSON.stringify(suite, null, 2) + '\n', 'utf8');

  console.log(`Generated gateway.dbc with ${MESSAGE_TEMPLATES.length} messages and ${flat.length} signals`);
  console.log(`Generated ${flat.length} .tcase files in ${canDir}`);
  console.log(`Updated suite.json (${suiteRefs.length} total test cases)`);
}

main();
