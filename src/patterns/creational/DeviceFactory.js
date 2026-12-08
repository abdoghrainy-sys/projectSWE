/**
 * DESIGN PATTERN 2 (Creational): ABSTRACT FACTORY
 * --------------------------------------------------------------------------
 * Problem: The system integrates multiple vendors (LuminaHome and AeroTech),
 * each with its own proprietary SDK classes and initialization rules.
 * Solution: Define `SmartVendorFactory` to create families of devices
 * (Lighting, Climate, Power, Sensor) returned through the unified `SmartDevice` Adapter.
 */

import {
  LuminaLightAdapter,
  LuminaPlugAdapter,
  AeroClimateAdapter,
  AeroSensorAdapter,
} from '../structural/DeviceAdapter.js';

// ============================================================================
// Vendor A: LuminaHome Proprietary SDKs (Adaptees)
// ============================================================================

export class LuminaBulbSDK {
  constructor() {
    this.isLit = false;
    this.level = 80;
    this.kelvin = 4000;
  }
  powerBulb(flag) {
    this.isLit = Boolean(flag);
  }
  dimPercent(pct) {
    this.level = Math.max(0, Math.min(100, pct));
  }
  setKelvin(k) {
    this.kelvin = Math.max(2700, Math.min(6500, k));
  }
  calculateBulbDraw() {
    return this.isLit ? Math.round((this.level / 100) * 14) : 0;
  }
}

export class LuminaPlugSDK {
  constructor() {
    this.relayState = 'OPEN';
    this.connectedLoadWatts = 120;
    this.maxLimitWatts = 1800;
  }
  toggleRelay(state) {
    this.relayState = state === 'CLOSED' ? 'CLOSED' : 'OPEN';
  }
  setSimulatedLoad(watts) {
    this.connectedLoadWatts = Math.max(0, watts);
  }
  setMaxWattLimit(limit) {
    this.maxLimitWatts = Math.max(100, limit);
  }
  readOutletWatts() {
    return this.relayState === 'CLOSED' ? this.connectedLoadWatts : 0;
  }
}

export class LuminaEcoThermostatSDK {
  constructor() {
    this.hvacRunning = false;
    this.targetCelsius = 23;
    this.ambientCelsius = 25;
    this.hvacMode = 'Cool';
  }
  setHVACActive(active) {
    this.hvacRunning = Boolean(active);
  }
  adjustTargetCelsius(temp) {
    this.targetCelsius = Math.max(16, Math.min(30, temp));
  }
  selectMode(mode) {
    this.hvacMode = mode;
  }
  estimateCompressorWatts() {
    if (!this.hvacRunning) return 0;
    return this.hvacMode === 'Fan' ? 90 : 850;
  }
}

export class LuminaEnvSensorSDK {
  constructor() {
    this.armed = true;
    this.celsius = 24;
    this.humidityPct = 45;
  }
  armSensor(flag) {
    this.armed = Boolean(flag);
  }
  injectCelsiusReading(c) {
    this.celsius = c;
  }
  sampleEnvironment() {
    return { celsius: this.celsius, humidity: this.humidityPct };
  }
}

// ============================================================================
// Vendor B: AeroTech Proprietary APIs (Adaptees)
// ============================================================================

export class AeroSmartLightAPI {
  constructor() {
    this.isLit = false;
    this.level = 100;
    this.kelvin = 3500;
  }
  powerBulb(flag) {
    this.isLit = Boolean(flag);
  }
  dimPercent(pct) {
    this.level = Math.max(0, Math.min(100, pct));
  }
  setKelvin(k) {
    this.kelvin = Math.max(2700, Math.min(6500, k));
  }
  calculateBulbDraw() {
    return this.isLit ? Math.round((this.level / 100) * 18) : 0;
  }
}

export class AeroWattPlugAPI {
  constructor() {
    this.relayState = 'OPEN';
    this.connectedLoadWatts = 240;
    this.maxLimitWatts = 2200;
  }
  toggleRelay(state) {
    this.relayState = state === 'CLOSED' ? 'CLOSED' : 'OPEN';
  }
  setSimulatedLoad(watts) {
    this.connectedLoadWatts = Math.max(0, watts);
  }
  setMaxWattLimit(limit) {
    this.maxLimitWatts = Math.max(100, limit);
  }
  readOutletWatts() {
    return this.relayState === 'CLOSED' ? this.connectedLoadWatts : 0;
  }
}

export class AeroThermostatAPI {
  constructor() {
    this.hvacRunning = false;
    this.targetCelsius = 22;
    this.ambientCelsius = 26;
    this.hvacMode = 'Auto';
  }
  setHVACActive(active) {
    this.hvacRunning = Boolean(active);
  }
  adjustTargetCelsius(temp) {
    this.targetCelsius = Math.max(16, Math.min(30, temp));
  }
  selectMode(mode) {
    this.hvacMode = mode;
  }
  estimateCompressorWatts() {
    if (!this.hvacRunning) return 0;
    return this.hvacMode === 'Heat' ? 1400 : 1100;
  }
}

export class AeroSensorAPI {
  constructor() {
    this.armed = true;
    this.celsius = 26;
    this.humidityPct = 50;
  }
  armSensor(flag) {
    this.armed = Boolean(flag);
  }
  injectCelsiusReading(c) {
    this.celsius = c;
  }
  sampleEnvironment() {
    return { celsius: this.celsius, humidity: this.humidityPct };
  }
}

// ============================================================================
// Abstract Factory & Concrete Vendor Factories
// ============================================================================

export class SmartVendorFactory {
  getVendorName() {
    throw new Error('Abstract method getVendorName()');
  }
  createLightingDevice(id, name, roomId) {
    throw new Error('Abstract method createLightingDevice()');
  }
  createClimateDevice(id, name, roomId) {
    throw new Error('Abstract method createClimateDevice()');
  }
  createPowerDevice(id, name, roomId) {
    throw new Error('Abstract method createPowerDevice()');
  }
  createSensorDevice(id, name, roomId) {
    throw new Error('Abstract method createSensorDevice()');
  }
}

export class LuminaVendorFactory extends SmartVendorFactory {
  getVendorName() {
    return 'LuminaHome';
  }
  createLightingDevice(id, name, roomId) {
    return new LuminaLightAdapter(id, name, roomId, new LuminaBulbSDK());
  }
  createClimateDevice(id, name, roomId) {
    const device = new AeroClimateAdapter(id, name, roomId, new LuminaEcoThermostatSDK());
    device.vendor = 'LuminaHome';
    return device;
  }
  createPowerDevice(id, name, roomId) {
    return new LuminaPlugAdapter(id, name, roomId, new LuminaPlugSDK());
  }
  createSensorDevice(id, name, roomId) {
    const device = new AeroSensorAdapter(id, name, roomId, new LuminaEnvSensorSDK());
    device.vendor = 'LuminaHome';
    return device;
  }
}

export class AeroTechVendorFactory extends SmartVendorFactory {
  getVendorName() {
    return 'AeroTech';
  }
  createLightingDevice(id, name, roomId) {
    const device = new LuminaLightAdapter(id, name, roomId, new AeroSmartLightAPI());
    device.vendor = 'AeroTech';
    return device;
  }
  createClimateDevice(id, name, roomId) {
    return new AeroClimateAdapter(id, name, roomId, new AeroThermostatAPI());
  }
  createPowerDevice(id, name, roomId) {
    const device = new LuminaPlugAdapter(id, name, roomId, new AeroWattPlugAPI());
    device.vendor = 'AeroTech';
    return device;
  }
  createSensorDevice(id, name, roomId) {
    return new AeroSensorAdapter(id, name, roomId, new AeroSensorAPI());
  }
}

export function getVendorFactory(vendorName) {
  if (vendorName === 'LuminaHome') return new LuminaVendorFactory();
  if (vendorName === 'AeroTech') return new AeroTechVendorFactory();
  throw new Error(`Unknown vendor: ${vendorName}`);
}
