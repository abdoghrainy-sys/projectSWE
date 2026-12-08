/**
 * DESIGN PATTERN 1 (Structural): ADAPTER
 * --------------------------------------------------------------------------
 * Problem: Different smart home vendors (LuminaHome vs AeroTech) expose
 * completely incompatible simulated SDK interfaces and method names.
 * Solution: Define a unified Target interface (`SmartDevice`) and wrap each
 * vendor-specific adaptee class inside an Adapter.
 */

export const DeviceCategory = Object.freeze({
  LIGHTING: 'Lighting',
  CLIMATE: 'Climate',
  POWER: 'Power',
  SENSOR: 'Sensor',
});

export const ConnectionStatus = Object.freeze({
  ONLINE: 'Online',
  OFFLINE: 'Offline',
});

export const FaultStatus = Object.freeze({
  OK: 'OK',
  WARNING: 'Warning',
  FAULT: 'Fault',
});

/**
 * Target Interface expected by all Smart Home modules (Composite, Command, Rules, Energy).
 */
export class SmartDevice {
  constructor(id, name, vendor, category, roomId) {
    if (new.target === SmartDevice) {
      throw new Error('SmartDevice is an abstract interface and cannot be instantiated directly.');
    }
    this.id = id;
    this.name = name;
    this.vendor = vendor;
    this.category = category;
    this.roomId = roomId;
    this.connectionStatus = ConnectionStatus.ONLINE;
    this.faultStatus = FaultStatus.OK;
  }

  turnOn() {
    throw new Error('Method turnOn() must be implemented.');
  }

  turnOff() {
    throw new Error('Method turnOff() must be implemented.');
  }

  isOn() {
    throw new Error('Method isOn() must be implemented.');
  }

  getPowerWatts() {
    throw new Error('Method getPowerWatts() must be implemented.');
  }

  updateSetting(key, value) {
    throw new Error('Method updateSetting() must be implemented.');
  }

  getTelemetry() {
    throw new Error('Method getTelemetry() must be implemented.');
  }

  setConnectionStatus(status) {
    this.connectionStatus = status;
  }

  setFaultStatus(status) {
    this.faultStatus = status;
  }
}

/**
 * Adapter for LuminaHome Light Bulb SDK (adapts `powerBulb`, `dimPercent`, `bulbWatts`).
 */
export class LuminaLightAdapter extends SmartDevice {
  constructor(id, name, roomId, luminaBulbSdk) {
    super(id, name, 'LuminaHome', DeviceCategory.LIGHTING, roomId);
    this.adaptee = luminaBulbSdk;
  }

  turnOn() {
    if (this.connectionStatus === ConnectionStatus.OFFLINE) return false;
    this.adaptee.powerBulb(true);
    return true;
  }

  turnOff() {
    if (this.connectionStatus === ConnectionStatus.OFFLINE) return false;
    this.adaptee.powerBulb(false);
    return true;
  }

  isOn() {
    return this.adaptee.isLit;
  }

  getPowerWatts() {
    return this.adaptee.calculateBulbDraw();
  }

  updateSetting(key, value) {
    if (key === 'brightness') {
      this.adaptee.dimPercent(Number(value));
    } else if (key === 'colorTemp') {
      this.adaptee.setKelvin(Number(value));
    }
  }

  getTelemetry() {
    return {
      isOn: this.isOn(),
      brightness: this.adaptee.level,
      colorTemp: this.adaptee.kelvin,
      powerWatts: this.getPowerWatts(),
      summary: `${this.isOn() ? 'ON' : 'OFF'} | ${this.adaptee.level}% | ${this.adaptee.kelvin}K`,
    };
  }
}

/**
 * Adapter for LuminaHome Smart Plug SDK (adapts `toggleRelay`, `setMaxWattLimit`).
 */
export class LuminaPlugAdapter extends SmartDevice {
  constructor(id, name, roomId, luminaPlugSdk) {
    super(id, name, 'LuminaHome', DeviceCategory.POWER, roomId);
    this.adaptee = luminaPlugSdk;
  }

  turnOn() {
    if (this.connectionStatus === ConnectionStatus.OFFLINE) return false;
    this.adaptee.toggleRelay('CLOSED');
    return true;
  }

  turnOff() {
    if (this.connectionStatus === ConnectionStatus.OFFLINE) return false;
    this.adaptee.toggleRelay('OPEN');
    return true;
  }

  isOn() {
    return this.adaptee.relayState === 'CLOSED';
  }

  getPowerWatts() {
    return this.adaptee.readOutletWatts();
  }

  updateSetting(key, value) {
    if (key === 'loadWatts') {
      this.adaptee.setSimulatedLoad(Number(value));
    } else if (key === 'maxWatts') {
      this.adaptee.setMaxWattLimit(Number(value));
    }
  }

  getTelemetry() {
    return {
      isOn: this.isOn(),
      loadWatts: this.adaptee.connectedLoadWatts,
      maxWatts: this.adaptee.maxLimitWatts,
      powerWatts: this.getPowerWatts(),
      summary: `${this.isOn() ? 'ON' : 'OFF'} | Load ${this.getPowerWatts()}W / Max ${this.adaptee.maxLimitWatts}W`,
    };
  }
}

/**
 * Adapter for AeroTech Climate/Thermostat API (adapts `setHVACActive`, `adjustTargetCelsius`).
 */
export class AeroClimateAdapter extends SmartDevice {
  constructor(id, name, roomId, aeroThermostatApi) {
    super(id, name, 'AeroTech', DeviceCategory.CLIMATE, roomId);
    this.adaptee = aeroThermostatApi;
  }

  turnOn() {
    if (this.connectionStatus === ConnectionStatus.OFFLINE) return false;
    this.adaptee.setHVACActive(true);
    return true;
  }

  turnOff() {
    if (this.connectionStatus === ConnectionStatus.OFFLINE) return false;
    this.adaptee.setHVACActive(false);
    return true;
  }

  isOn() {
    return this.adaptee.hvacRunning;
  }

  getPowerWatts() {
    return this.adaptee.estimateCompressorWatts();
  }

  updateSetting(key, value) {
    if (key === 'targetTemp') {
      this.adaptee.adjustTargetCelsius(Number(value));
    } else if (key === 'mode') {
      this.adaptee.selectMode(String(value));
    } else if (key === 'ambientTemp') {
      this.adaptee.ambientCelsius = Number(value);
    }
  }

  getTelemetry() {
    return {
      isOn: this.isOn(),
      targetTemp: this.adaptee.targetCelsius,
      ambientTemp: this.adaptee.ambientCelsius,
      mode: this.adaptee.hvacMode,
      powerWatts: this.getPowerWatts(),
      summary: `${this.isOn() ? 'ON' : 'OFF'} | Target ${this.adaptee.targetCelsius}°C (${this.adaptee.hvacMode})`,
    };
  }
}

/**
 * Adapter for AeroTech Environmental Sensor API (adapts `sampleEnvironment`).
 */
export class AeroSensorAdapter extends SmartDevice {
  constructor(id, name, roomId, aeroSensorApi) {
    super(id, name, 'AeroTech', DeviceCategory.SENSOR, roomId);
    this.adaptee = aeroSensorApi;
  }

  turnOn() {
    if (this.connectionStatus === ConnectionStatus.OFFLINE) return false;
    this.adaptee.armSensor(true);
    return true;
  }

  turnOff() {
    if (this.connectionStatus === ConnectionStatus.OFFLINE) return false;
    this.adaptee.armSensor(false);
    return true;
  }

  isOn() {
    return this.adaptee.armed;
  }

  getPowerWatts() {
    return this.adaptee.armed ? 2 : 0;
  }

  updateSetting(key, value) {
    if (key === 'temperature') {
      this.adaptee.injectCelsiusReading(Number(value));
    } else if (key === 'humidity') {
      this.adaptee.humidityPct = Number(value);
    }
  }

  getTelemetry() {
    const sample = this.adaptee.sampleEnvironment();
    return {
      isOn: this.isOn(),
      temperature: sample.celsius,
      humidity: sample.humidity,
      powerWatts: this.getPowerWatts(),
      summary: `${this.isOn() ? 'ARMED' : 'DISARMED'} | ${sample.celsius}°C | ${sample.humidity}% RH`,
    };
  }
}
