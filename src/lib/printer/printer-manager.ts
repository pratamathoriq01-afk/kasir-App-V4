/**
 * Persistent Thermal Printer Manager — Zero-Delay ESC/POS Stream
 * Maintains keep-alive device handles in-memory with verified physical connection status.
 * Supports WebUSB, Web Serial COM, and High-Speed Web Bluetooth with multi-vendor GATT UART services.
 */

import { Transaction } from "@/types";
import {
  buildCustomerReceiptESCPOS,
  buildKitchenReceiptESCPOS,
} from "./escpos-commands";

type PrintMode = "customer" | "kitchen";

interface WebUSBEndpointLike {
  direction: string;
  endpointNumber: number;
}
interface WebUSBAlternateLike {
  endpoints?: WebUSBEndpointLike[];
}
interface WebUSBInterfaceLike {
  interfaceNumber: number;
  alternates?: WebUSBAlternateLike[];
  alternate?: WebUSBAlternateLike;
}
interface WebUSBDeviceLike {
  opened: boolean;
  configuration: { interfaces?: WebUSBInterfaceLike[] } | null;
  open: () => Promise<void>;
  close: () => Promise<void>;
  selectConfiguration: (n: number) => Promise<void>;
  claimInterface: (n: number) => Promise<void>;
  transferOut: (endpointNumber: number, data: BufferSource) => Promise<unknown>;
}
interface WebSerialWriterLike {
  write: (chunk: Uint8Array) => Promise<void>;
  releaseLock: () => void | Promise<void>;
}
interface WebSerialPortLike {
  readable: unknown;
  writable: { getWriter: () => WebSerialWriterLike } | null;
  open: (opts: { baudRate: number }) => Promise<void>;
  close: () => Promise<void>;
}
interface WebBluetoothCharacteristicLike {
  properties: { write?: boolean; writeWithoutResponse?: boolean };
  writeValue: (v: BufferSource) => Promise<void>;
  writeValueWithResponse?: (v: BufferSource) => Promise<void>;
  writeValueWithoutResponse?: (v: BufferSource) => Promise<void>;
}
interface WebBluetoothServiceLike {
  uuid?: string;
  getCharacteristics: () => Promise<WebBluetoothCharacteristicLike[]>;
}
interface WebBluetoothGattServerLike {
  getPrimaryService: (uuid: string) => Promise<WebBluetoothServiceLike>;
  getPrimaryServices: () => Promise<WebBluetoothServiceLike[]>;
}
interface WebBluetoothDeviceLike {
  gatt?: {
    connected: boolean;
    connect: () => Promise<WebBluetoothGattServerLike>;
    disconnect: () => void;
  };
  addEventListener: (event: string, listener: () => void) => void;
}
interface HardwareNavigator extends Navigator {
  usb?: {
    getDevices: () => Promise<WebUSBDeviceLike[]>;
    requestDevice: (opts: { filters: unknown[] }) => Promise<WebUSBDeviceLike>;
  };
  serial?: {
    getPorts: () => Promise<WebSerialPortLike[]>;
    requestPort: () => Promise<WebSerialPortLike>;
  };
  bluetooth?: {
    requestDevice: (opts: {
      acceptAllDevices: boolean;
      optionalServices: string[];
    }) => Promise<WebBluetoothDeviceLike>;
  };
}

interface USBDeviceSession {
  device: WebUSBDeviceLike;
  endpointNumber: number;
  ifaceNumber: number;
  isOpen: boolean;
}

interface SerialSession {
  port: WebSerialPortLike;
  writer: WebSerialWriterLike;
  isOpen: boolean;
}

interface BluetoothSession {
  device: WebBluetoothDeviceLike;
  characteristic: WebBluetoothCharacteristicLike;
  isOpen: boolean;
}

export const THERMAL_PRINTER_GATT_SERVICES = [
  "49535343-fe7d-4ae5-8fa9-9fafd205e455",
  "000018f0-0000-1000-8000-00805f9b34fb",
  "e7810a71-73ae-499d-8c15-faa9aef0c3f2",
  "0000ff00-0000-1000-8000-00805f9b34fb",
  "0000fff0-0000-1000-8000-00805f9b34fb",
  "0000ffe0-0000-1000-8000-00805f9b34fb",
  "6e400001-b5a3-f393-e0a9-e50e24dcca9e",
  "0000fee7-0000-1000-8000-00805f9b34fb",
  "0000af30-0000-1000-8000-00805f9b34fb",
];

class ThermalPrinterManager {
  private static instance: ThermalPrinterManager;
  private usbSession: USBDeviceSession | null = null;
  private serialSession: SerialSession | null = null;
  private btSession: BluetoothSession | null = null;

  private constructor() {
    if (typeof window !== "undefined") {
      void this.autoRestorePairedDevices();
    }
  }

  public static getInstance(): ThermalPrinterManager {
    if (!ThermalPrinterManager.instance) {
      ThermalPrinterManager.instance = new ThermalPrinterManager();
    }
    return ThermalPrinterManager.instance;
  }

  public getPrinterStatus() {
    const isUsb = Boolean(
      this.usbSession &&
        this.usbSession.isOpen &&
        this.usbSession.device &&
        this.usbSession.device.opened
    );

    const isSerial = Boolean(
      this.serialSession &&
        this.serialSession.isOpen &&
        this.serialSession.port &&
        this.serialSession.port.readable
    );

    const isBt = Boolean(
      this.btSession &&
        this.btSession.isOpen &&
        this.btSession.device &&
        this.btSession.device.gatt &&
        this.btSession.device.gatt.connected
    );

    return {
      isUsb,
      isSerial,
      isBt,
      isConnected: isUsb || isSerial || isBt,
      activeType: isBt ? "Bluetooth" : isUsb ? "USB" : isSerial ? "COM" : null,
      preferred:
        typeof window !== "undefined"
          ? localStorage.getItem("preferred_printer_method")
          : null,
    };
  }

  public isConnected(): boolean {
    return this.getPrinterStatus().isConnected;
  }

  public async disconnect(): Promise<void> {
    if (this.btSession?.device?.gatt?.connected) {
      try {
        this.btSession.device.gatt.disconnect();
      } catch (e) {
        console.warn("[PrinterManager] Error disconnecting BT:", e);
      }
    }
    this.btSession = null;

    if (this.usbSession?.device?.opened) {
      try {
        await this.usbSession.device.close();
      } catch (e) {
        console.warn("[PrinterManager] Error closing USB:", e);
      }
    }
    this.usbSession = null;

    if (this.serialSession?.writer) {
      try {
        await this.serialSession.writer.releaseLock();
        await this.serialSession.port.close();
      } catch (e) {
        console.warn("[PrinterManager] Error closing Serial:", e);
      }
    }
    this.serialSession = null;

    if (typeof window !== "undefined") {
      localStorage.removeItem("preferred_printer_method");
    }
  }

  public async autoRestorePairedDevices(): Promise<void> {
    if (typeof window === "undefined") return;
    const nav = navigator as HardwareNavigator;

    if (nav.usb) {
      try {
        const paired = await nav.usb.getDevices();
        if (paired && paired.length > 0 && paired[0].opened) {
          await this.initUSBDevice(paired[0]);
        }
      } catch (e) {
        console.warn("[PrinterManager] USB Auto-restore notice:", e);
      }
    }

    if (nav.serial) {
      try {
        const ports = await nav.serial.getPorts();
        if (ports && ports.length > 0 && ports[0].readable) {
          await this.initSerialPort(ports[0]);
        }
      } catch (e) {
        console.warn("[PrinterManager] Serial Auto-restore notice:", e);
      }
    }
  }

  private async initUSBDevice(device: WebUSBDeviceLike): Promise<boolean> {
    try {
      if (!device.opened) {
        await device.open();
      }

      if (device.configuration === null) {
        try {
          await device.selectConfiguration(1);
        } catch {
          // Configuration may already be active
        }
      }

      const ifaceNumber =
        device.configuration?.interfaces?.[0]?.interfaceNumber ?? 0;
      try {
        await device.claimInterface(ifaceNumber);
      } catch {
        // Interface may already be claimed
      }

      let endpointNumber = 1;
      const iface = device.configuration?.interfaces?.[0];
      const alternates =
        iface?.alternates ?? (iface?.alternate ? [iface.alternate] : []);
      for (const alt of alternates) {
        const found = alt.endpoints?.find((e) => e.direction === "out");
        if (found) {
          endpointNumber = found.endpointNumber;
          break;
        }
      }

      this.usbSession = {
        device,
        endpointNumber,
        ifaceNumber,
        isOpen: true,
      };

      if (typeof window !== "undefined") {
        localStorage.setItem("preferred_printer_method", "usb");
      }

      return true;
    } catch (err) {
      console.warn("[PrinterManager] initUSBDevice note:", err);
      this.usbSession = null;
      return false;
    }
  }

  private async initSerialPort(port: WebSerialPortLike): Promise<boolean> {
    try {
      if (!port.readable || !port.writable) {
        await port.open({ baudRate: 9600 });
      }
      if (!port.writable) return false;
      this.serialSession = {
        port,
        writer: port.writable.getWriter(),
        isOpen: true,
      };

      if (typeof window !== "undefined") {
        localStorage.setItem("preferred_printer_method", "serial");
      }

      return true;
    } catch (err) {
      console.warn("[PrinterManager] initSerialPort note:", err);
      this.serialSession = null;
      return false;
    }
  }

  public async connectUSB(): Promise<boolean> {
    if (typeof window === "undefined") return false;
    const nav = navigator as HardwareNavigator;
    if (!nav.usb) return false;
    try {
      const device = await nav.usb.requestDevice({ filters: [] });
      return await this.initUSBDevice(device);
    } catch (err) {
      if ((err as Error)?.name !== "NotFoundError") {
        console.warn("[PrinterManager] USB connect error:", err);
      }
      return false;
    }
  }

  public async connectSerial(): Promise<boolean> {
    if (typeof window === "undefined") return false;
    const nav = navigator as HardwareNavigator;
    if (!nav.serial) return false;
    try {
      const port = await nav.serial.requestPort();
      return await this.initSerialPort(port);
    } catch (err) {
      if ((err as Error)?.name !== "NotFoundError") {
        console.warn("[PrinterManager] Serial connect error:", err);
      }
      return false;
    }
  }

  public async connectBluetooth(): Promise<boolean> {
    if (typeof window === "undefined") return false;
    const nav = navigator as HardwareNavigator;
    if (!nav.bluetooth) return false;
    try {
      const device = await nav.bluetooth.requestDevice({
        acceptAllDevices: true,
        optionalServices: THERMAL_PRINTER_GATT_SERVICES,
      });

      return await this.initBluetoothDevice(device);
    } catch (err) {
      if ((err as Error)?.name !== "NotFoundError") {
        console.warn("[PrinterManager] Bluetooth connect error:", err);
      }
      return false;
    }
  }

  public async initBluetoothDevice(
    device: WebBluetoothDeviceLike
  ): Promise<boolean> {
    try {
      const server = await device.gatt?.connect();
      if (!server) return false;

      let targetChar: WebBluetoothCharacteristicLike | null = null;

      for (const sUuid of THERMAL_PRINTER_GATT_SERVICES) {
        try {
          const servicePromise = server.getPrimaryService(sUuid);
          const timeoutPromise = new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error("Timeout")), 1500)
          );
          const service = await Promise.race([servicePromise, timeoutPromise]);
          if (service) {
            const chars = await service.getCharacteristics();
            targetChar =
              chars.find(
                (c) => c.properties.write || c.properties.writeWithoutResponse
              ) || null;
            if (targetChar) break;
          }
        } catch {
          // Probe next service
        }
      }

      if (!targetChar) {
        try {
          const services = await server.getPrimaryServices();
          for (const s of services) {
            try {
              const chars = await s.getCharacteristics();
              targetChar =
                chars.find(
                  (c) => c.properties.write || c.properties.writeWithoutResponse
                ) || null;
              if (targetChar) break;
            } catch {
              // Continue
            }
          }
        } catch (e) {
          console.warn("[PrinterManager] Fallback getPrimaryServices notice:", e);
        }
      }

      if (targetChar) {
        this.btSession = { device, characteristic: targetChar, isOpen: true };

        if (typeof window !== "undefined") {
          localStorage.setItem("preferred_printer_method", "bluetooth");
        }

        device.addEventListener("gattserverdisconnected", () => {
          if (this.btSession) {
            this.btSession.isOpen = false;
          }
        });

        return true;
      }

      return false;
    } catch (err) {
      console.warn("[PrinterManager] initBluetoothDevice error:", err);
      this.btSession = null;
      return false;
    }
  }

  public async print(
    transaction: Transaction,
    mode: PrintMode = "customer"
  ): Promise<boolean> {
    const rawEscpos: Uint8Array =
      mode === "kitchen"
        ? await buildKitchenReceiptESCPOS(transaction)
        : await buildCustomerReceiptESCPOS(transaction);

    const initCmd = new Uint8Array([0x1b, 0x40]);
    const feedCmd = new Uint8Array([0x1b, 0x64, 0x03, 0x0a]);
    const escposData = new Uint8Array(
      initCmd.length + rawEscpos.length + feedCmd.length
    );
    escposData.set(initCmd, 0);
    escposData.set(rawEscpos, initCmd.length);
    escposData.set(feedCmd, initCmd.length + rawEscpos.length);

    if (
      this.btSession &&
      this.btSession.isOpen &&
      this.btSession.characteristic &&
      this.btSession.device?.gatt?.connected
    ) {
      try {
        const { characteristic } = this.btSession;
        const CHUNK_SIZE = 20;
        for (let i = 0; i < escposData.length; i += CHUNK_SIZE) {
          const chunk = escposData.slice(i, i + CHUNK_SIZE);
          try {
            if (
              characteristic.properties?.writeWithoutResponse &&
              characteristic.writeValueWithoutResponse
            ) {
              await characteristic.writeValueWithoutResponse(chunk);
            } else if (characteristic.writeValueWithResponse) {
              await characteristic.writeValueWithResponse(chunk);
            } else {
              await characteristic.writeValue(chunk);
            }
          } catch {
            await characteristic.writeValue(chunk);
          }
          await new Promise((r) => setTimeout(r, 12));
        }
        return true;
      } catch (err) {
        console.warn("[PrinterManager] Bluetooth stream error:", err);
        if (this.btSession) this.btSession.isOpen = false;
      }
    }

    if (
      this.usbSession &&
      this.usbSession.isOpen &&
      this.usbSession.device?.opened
    ) {
      try {
        const { device, endpointNumber } = this.usbSession;
        const CHUNK_SIZE = 128;
        for (let i = 0; i < escposData.length; i += CHUNK_SIZE) {
          const chunk = escposData.slice(i, i + CHUNK_SIZE);
          await device.transferOut(endpointNumber, chunk);
        }
        return true;
      } catch (err) {
        console.warn("[PrinterManager] USB stream error:", err);
        this.usbSession = null;
      }
    }

    if (
      this.serialSession &&
      this.serialSession.isOpen &&
      this.serialSession.port?.readable
    ) {
      try {
        const { writer } = this.serialSession;
        await writer.write(escposData);
        return true;
      } catch (err) {
        console.warn("[PrinterManager] Serial stream error:", err);
        this.serialSession = null;
      }
    }

    return false;
  }
}

export const printerManager = ThermalPrinterManager.getInstance();
