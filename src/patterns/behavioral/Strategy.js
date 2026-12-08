/**
 * DESIGN PATTERN 8 (Behavioral): STRATEGY
 * --------------------------------------------------------------------------
 * Problem: Residents want to switch between Comfort, Eco, and Away energy
 * policies at runtime and compare simulated daily consumption and savings.
 * Solution: Define an `EnergyPolicyStrategy` interface with concrete
 * `ComfortPolicy`, `EcoPolicy`, and `AwayPolicy` implementations injected into
 * `EnergyPolicyContext`.
 */

import { DeviceCategory } from '../structural/DeviceAdapter.js';

export class EnergyPolicyStrategy {
  getName() {
    throw new Error('Abstract getName()');
  }
  getDescription() {
    throw new Error('Abstract getDescription()');
  }
  getMultiplier() {
    throw new Error('Abstract getMultiplier()');
  }
  applyToDevices(devices) {
    throw new Error('Abstract applyToDevices()');
  }
  estimateDailyKwh(baselineWatts) {
    // Simulated 8h weighted active equivalent per day
    const effectiveWatts = baselineWatts * this.getMultiplier();
    return Number(((effectiveWatts * 8) / 1000).toFixed(2));
  }
}

export class ComfortPolicy extends EnergyPolicyStrategy {
  getName() {
    return 'Comfort';
  }
  getDescription() {
    return 'Full lighting brightness (100%) and optimal cooling (21°C). Prioritizes user comfort.';
  }
  getMultiplier() {
    return 1.0;
  }
  applyToDevices(devices) {
    for (const d of devices) {
      if (d.category === DeviceCategory.LIGHTING) d.updateSetting('brightness', 100);
      if (d.category === DeviceCategory.CLIMATE) d.updateSetting('targetTemp', 21);
    }
  }
}

export class EcoPolicy extends EnergyPolicyStrategy {
  getName() {
    return 'Eco';
  }
  getDescription() {
    return 'Dims lights to 65%, raises thermostat to 25°C, trims standby draw (~35% energy savings).';
  }
  getMultiplier() {
    return 0.65;
  }
  applyToDevices(devices) {
    for (const d of devices) {
      if (d.category === DeviceCategory.LIGHTING) d.updateSetting('brightness', 65);
      if (d.category === DeviceCategory.CLIMATE) d.updateSetting('targetTemp', 25);
    }
  }
}

export class AwayPolicy extends EnergyPolicyStrategy {
  getName() {
    return 'Away';
  }
  getDescription() {
    return 'Turns off non-essential lights/plugs, sets thermostat to 28°C, keeps sensors armed (~72% savings).';
  }
  getMultiplier() {
    return 0.28;
  }
  applyToDevices(devices) {
    for (const d of devices) {
      if (d.category === DeviceCategory.LIGHTING || d.category === DeviceCategory.POWER) {
        d.turnOff();
      } else if (d.category === DeviceCategory.CLIMATE) {
        d.updateSetting('targetTemp', 28);
      }
    }
  }
}

export class EnergyPolicyContext {
  constructor(initialStrategy = new ComfortPolicy()) {
    this.strategy = initialStrategy;
    this.ratePerKwh = 0.15; // simulated USD/unit rate
  }

  setStrategy(strategy) {
    this.strategy = strategy;
  }

  applyPolicy(devices) {
    this.strategy.applyToDevices(devices);
  }

  /**
   * Computes a comparison across Comfort, Eco, and Away using current baseline load.
   */
  comparePolicies(devices) {
    // Baseline: sum of nominal draw of active/registered devices (minimum 1200W simulated household load)
    const activeWatts = devices.reduce((sum, d) => sum + d.getPowerWatts(), 0);
    const baselineWatts = Math.max(activeWatts, 1200);

    const strategies = [new ComfortPolicy(), new EcoPolicy(), new AwayPolicy()];
    const comfortKwh = strategies[0].estimateDailyKwh(baselineWatts);

    return strategies.map((strat) => {
      const dailyKwh = strat.estimateDailyKwh(baselineWatts);
      const savedKwh = Number(Math.max(0, comfortKwh - dailyKwh).toFixed(2));
      const savingsPct = comfortKwh > 0 ? Math.round((savedKwh / comfortKwh) * 100) : 0;
      const dailyCost = Number((dailyKwh * this.ratePerKwh).toFixed(2));

      return {
        name: strat.getName(),
        description: strat.getDescription(),
        isActive: strat.getName() === this.strategy.getName(),
        dailyKwh,
        savedKwh,
        savingsPct,
        dailyCost,
      };
    });
  }
}

export function createPolicyStrategy(name) {
  if (name === 'Comfort') return new ComfortPolicy();
  if (name === 'Eco') return new EcoPolicy();
  if (name === 'Away') return new AwayPolicy();
  throw new Error(`Unknown energy policy: ${name}`);
}
