/**
 * DESIGN PATTERN 3 (Structural): COMPOSITE
 * --------------------------------------------------------------------------
 * Problem: Users organize devices into nested hierarchies (Home -> Floor -> Room -> Group -> Device)
 * and need to apply uniform operations (turn on/off, calculate total power, list devices)
 * to either a single device or an entire branch of the hierarchy.
 * Solution: Define a common `HomeComponent` interface implemented by both
 * `DeviceLeaf` (individual SmartDevice) and `HomeGroupComposite` (Home, Floor, Room, Group).
 */

export class HomeComponent {
  constructor(id, name, type) {
    if (new.target === HomeComponent) {
      throw new Error('HomeComponent is abstract.');
    }
    this.id = id;
    this.name = name;
    this.type = type; // 'Home' | 'Floor' | 'Room' | 'Group' | 'Device'
  }

  turnOn() {
    throw new Error('Abstract turnOn()');
  }

  turnOff() {
    throw new Error('Abstract turnOff()');
  }

  getPowerWatts() {
    throw new Error('Abstract getPowerWatts()');
  }

  getDevices() {
    throw new Error('Abstract getDevices()');
  }
}

/**
 * Leaf node wrapping a single SmartDevice.
 */
export class DeviceLeaf extends HomeComponent {
  /**
   * @param {import('./DeviceAdapter.js').SmartDevice} smartDevice
   */
  constructor(smartDevice) {
    super(smartDevice.id, smartDevice.name, 'Device');
    this.device = smartDevice;
  }

  turnOn() {
    return this.device.turnOn();
  }

  turnOff() {
    return this.device.turnOff();
  }

  getPowerWatts() {
    return this.device.getPowerWatts();
  }

  getDevices() {
    return [this.device];
  }
}

/**
 * Composite node representing a Home, Floor, Room, or Device Group.
 */
export class HomeGroupComposite extends HomeComponent {
  constructor(id, name, type = 'Group') {
    super(id, name, type);
    /** @type {HomeComponent[]} */
    this.children = [];
  }

  add(component) {
    this.children.push(component);
    return this;
  }

  removeById(componentId) {
    this.children = this.children.filter((child) => {
      if (child.id === componentId) return false;
      if (child instanceof HomeGroupComposite) {
        child.removeById(componentId);
      }
      return true;
    });
  }

  findById(componentId) {
    if (this.id === componentId) return this;
    for (const child of this.children) {
      if (child.id === componentId) return child;
      if (child instanceof HomeGroupComposite) {
        const found = child.findById(componentId);
        if (found) return found;
      }
    }
    return null;
  }

  /**
   * Recursively turns ON every child device/subgroup in this composite.
   */
  turnOn() {
    let count = 0;
    for (const child of this.children) {
      if (child.turnOn()) count += 1;
    }
    return count > 0;
  }

  /**
   * Recursively turns OFF every child device/subgroup in this composite.
   */
  turnOff() {
    let count = 0;
    for (const child of this.children) {
      if (child.turnOff()) count += 1;
    }
    return count > 0;
  }

  /**
   * Aggregates total power consumption across all nested rooms/groups/devices.
   */
  getPowerWatts() {
    return this.children.reduce((sum, child) => sum + child.getPowerWatts(), 0);
  }

  getDevices() {
    return this.children.flatMap((child) => child.getDevices());
  }

  getSubgroupsByType(targetType) {
    const result = [];
    if (this.type === targetType) result.push(this);
    for (const child of this.children) {
      if (child instanceof HomeGroupComposite) {
        result.push(...child.getSubgroupsByType(targetType));
      }
    }
    return result;
  }
}
