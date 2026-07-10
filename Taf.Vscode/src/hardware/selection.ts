import * as vscode from 'vscode';
import type { VirtualHardwareDevice } from './types';

let selectedDevice: VirtualHardwareDevice | null = null;
let manifestUri: vscode.Uri | null = null;

const onChangeEmitter = new vscode.EventEmitter<void>();
export const onHardwareSelectionChanged = onChangeEmitter.event;

export function setHardwareSelection(device: VirtualHardwareDevice | null, uri: vscode.Uri | null): void {
  selectedDevice = device;
  manifestUri = uri;
  onChangeEmitter.fire();
}

export function getHardwareSelection(): {
  device: VirtualHardwareDevice | null;
  manifestUri: vscode.Uri | null;
} {
  return { device: selectedDevice, manifestUri };
}
