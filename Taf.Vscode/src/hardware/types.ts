/** Virtual hardware model — POC for TestStand-style instrument mapping. */

export type HardwareKind = 'can' | 'lin' | 'power' | 'analog' | 'digital' | 'pwm';

export interface HardwareBinding {
  /** Physical instrument identifier, e.g. Vector VN1630 #1 */
  physicalDevice?: string;
  /** Physical channel/port, e.g. CAN1, LIN2, AO0 */
  physicalChannel?: string;
  /** Driver / vendor stack, e.g. Vector, NI, Peak */
  driver?: string;
  notes?: string;
}

export interface VirtualHardwareDevice {
  id: string;
  kind: HardwareKind;
  /** Logical alias used in tests, e.g. CAN.Ch0 */
  name: string;
  description?: string;
  properties: Record<string, string>;
  binding: HardwareBinding;
}

export interface HardwareManifest {
  version: string;
  devices: VirtualHardwareDevice[];
}

export const HARDWARE_KIND_LABELS: Record<HardwareKind, string> = {
  can: 'CAN 通道',
  lin: 'LIN 通道',
  power: '电源',
  analog: '模拟量',
  digital: '数字量',
  pwm: 'PWM',
};

export const HARDWARE_KIND_ORDER: HardwareKind[] = ['can', 'lin', 'power', 'analog', 'digital', 'pwm'];

export function defaultProperties(kind: HardwareKind): Record<string, string> {
  switch (kind) {
    case 'can':
      return { channelIndex: '0', bitrate: '500000', fd: 'false' };
    case 'lin':
      return { channelIndex: '0', baudrate: '19200', master: 'true' };
    case 'power':
      return { channel: '0', voltage: '12.0', currentLimit: '5.0' };
    case 'analog':
      return { channel: '0', direction: 'input', range: '±10V', resolution: '16bit' };
    case 'digital':
      return { channel: '0', direction: 'input', logicLevel: '3.3V' };
    case 'pwm':
      return { channel: '0', frequency: '1000', dutyCycle: '50' };
    default:
      return {};
  }
}

export function defaultVirtualName(kind: HardwareKind, existing: string[]): string {
  const prefix: Record<HardwareKind, string> = {
    can: 'CAN.Ch',
    lin: 'LIN.Ch',
    power: 'PWR.Ch',
    analog: 'AI.Ch',
    digital: 'DIO.Ch',
    pwm: 'PWM.Ch',
  };
  let i = 0;
  let name: string;
  do {
    name = `${prefix[kind]}${i}`;
    i++;
  } while (existing.includes(name));
  return name;
}
