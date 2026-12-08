/**
 * DESIGN PATTERN 9 (Structural - Bonus): FACADE
 * --------------------------------------------------------------------------
 * Problem: The Web UI (and CLI demo) would otherwise have to know about 8+
 * internal subsystems (AccessManager, Abstract Factories, Composite trees,
 * CommandInvoker, RuleBuilder, TelemetrySubject, AlertChain, EnergyPolicyContext).
 * Solution: `SmartHomeFacade` exposes a single clean, high-level API for the UI
 * while enforcing permissions and coordinating all patterns seamlessly.
 */

import { User, Roles, HouseholdAccessManager } from '../../models/UserAndHome.js';
import { getVendorFactory } from '../creational/DeviceFactory.js';
import { AutomationRuleBuilder } from '../creational/RuleBuilder.js';
import {
  DeviceCategory,
  ConnectionStatus,
  FaultStatus,
} from './DeviceAdapter.js';
import { HomeGroupComposite, DeviceLeaf } from './HomeComposite.js';
import {
  TurnOnCommand,
  TurnOffCommand,
  UpdateSettingCommand,
  SceneMacroCommand,
  CommandInvoker,
} from '../behavioral/Command.js';
import {
  TelemetrySubject,
  AlertEscalationObserver,
  UserNotificationObserver,
  RuleEvaluatorObserver,
} from '../behavioral/Observer.js';
import {
  Alert,
  UrgencyLevel,
  createAlertEscalationChain,
} from '../behavioral/ChainOfResponsibility.js';
import {
  EnergyPolicyContext,
  createPolicyStrategy,
} from '../behavioral/Strategy.js';

export class SmartHomeFacade {
  constructor() {
    this.accessManager = new HouseholdAccessManager();
    /** @type {Map<string, { id: string, name: string, root: HomeGroupComposite, scenes: SceneMacroCommand[], rules: any[], energyContext: EnergyPolicyContext }>} */
    this.homes = new Map();
    this.activeHomeId = null;
    this.activeUserId = null;

    this.invoker = new CommandInvoker();
    this.telemetrySubject = new TelemetrySubject();
    this.alertChain = createAlertEscalationChain();

    this.alerts = [];
    this.userNotifications = [];
    this.ruleHistory = [];
    this.demoTrace = [];

    this._idCounter = 100;
    this._setupObservers();
    this._seedInitialData();
  }

  _nextId(prefix) {
    this._idCounter += 1;
    return `${prefix}-${this._idCounter}`;
  }

  _setupObservers() {
    this.telemetrySubject.subscribe(
      new AlertEscalationObserver(this.alertChain, this.alerts)
    );
    this.telemetrySubject.subscribe(
      new RuleEvaluatorObserver((event) => this._evaluateRulesOnEvent(event))
    );
  }

  _seedInitialData() {
    // --- Home 1: Main Residence ---
    const home1Id = 'home-1';
    const home1Root = new HomeGroupComposite(home1Id, 'Main Residence', 'Home');
    const floor1 = new HomeGroupComposite('floor-1', 'Ground Floor', 'Floor');
    const floor2 = new HomeGroupComposite('floor-2', 'Second Floor', 'Floor');

    const livingRoom = new HomeGroupComposite('room-living', 'Living Room', 'Room');
    const kitchen = new HomeGroupComposite('room-kitchen', 'Kitchen', 'Room');
    const bedroom = new HomeGroupComposite('room-bedroom', 'Master Bedroom', 'Room');

    const entertainmentGroup = new HomeGroupComposite('grp-media', 'Media Corner Group', 'Group');

    const lumina = getVendorFactory('LuminaHome');
    const aero = getVendorFactory('AeroTech');

    const livingLight = lumina.createLightingDevice('dev-1', 'Living Ceiling Light', 'room-living');
    livingLight.turnOn();
    const tvPlug = lumina.createPowerDevice('dev-2', 'Smart TV Outlet', 'room-living');
    tvPlug.updateSetting('loadWatts', 180);
    tvPlug.turnOn();
    const livingAC = aero.createClimateDevice('dev-3', 'Living Inverter AC', 'room-living');
    livingAC.turnOn();
    const livingSensor = aero.createSensorDevice('dev-4', 'Living Temp Sensor', 'room-living');

    const kitchenLight = lumina.createLightingDevice('dev-5', 'Kitchen LED Strip', 'room-kitchen');
    const coffeePlug = aero.createPowerDevice('dev-6', 'Coffee Maker Plug', 'room-kitchen');
    coffeePlug.updateSetting('loadWatts', 950);

    const bedLight = aero.createLightingDevice('dev-7', 'Bedroom Warm Lamp', 'room-bedroom');
    const bedAC = lumina.createClimateDevice('dev-8', 'Bedroom Thermostat', 'room-bedroom');
    const bedSensor = lumina.createSensorDevice('dev-9', 'Bedroom Sensor', 'room-bedroom');
    bedSensor.updateSetting('temperature', 23);

    entertainmentGroup.add(new DeviceLeaf(tvPlug));
    livingRoom
      .add(new DeviceLeaf(livingLight))
      .add(new DeviceLeaf(livingAC))
      .add(new DeviceLeaf(livingSensor))
      .add(entertainmentGroup);

    kitchen.add(new DeviceLeaf(kitchenLight)).add(new DeviceLeaf(coffeePlug));
    bedroom.add(new DeviceLeaf(bedLight)).add(new DeviceLeaf(bedAC)).add(new DeviceLeaf(bedSensor));

    floor1.add(livingRoom).add(kitchen);
    floor2.add(bedroom);
    home1Root.add(floor1).add(floor2);

    // Scenes for Home 1 (Command Macro)
    const goodNightScene = new SceneMacroCommand(
      'scene-night',
      'Good Night',
      'Turns off Living/Kitchen lights & plugs, sets Bedroom AC to 23°C.',
      [
        new TurnOffCommand(livingLight),
        new TurnOffCommand(tvPlug),
        new TurnOffCommand(kitchenLight),
        new TurnOffCommand(coffeePlug),
        new TurnOnCommand(bedAC),
        new UpdateSettingCommand(bedAC, 'targetTemp', 23, 22),
      ]
    );

    const awayScene = new SceneMacroCommand(
      'scene-away',
      'Away',
      'Powers down all lights, plugs, and ACs while keeping sensors armed.',
      [
        new TurnOffCommand(livingLight),
        new TurnOffCommand(tvPlug),
        new TurnOffCommand(livingAC),
        new TurnOffCommand(kitchenLight),
        new TurnOffCommand(coffeePlug),
        new TurnOffCommand(bedLight),
        new TurnOffCommand(bedAC),
        new TurnOnCommand(livingSensor),
        new TurnOnCommand(bedSensor),
      ]
    );

    // Automation Rules for Home 1 (Builder)
    const heatRule = new AutomationRuleBuilder('rule-1')
      .withName('Auto-Cool Living Room')
      .whenTemperatureAbove(28)
      .targeting(livingAC.id, livingAC.name)
      .thenExecute('turn_on')
      .setEnabled(true)
      .build();

    const nightScheduleRule = new AutomationRuleBuilder('rule-2')
      .withName('Bedtime Routine')
      .onSchedule('23:00')
      .targeting('home-1', 'Main Residence')
      .thenExecute('run_scene', 'Good Night')
      .setEnabled(true)
      .build();

    const faultSafetyRule = new AutomationRuleBuilder('rule-3')
      .withName('Fault Power Cutoff')
      .whenDeviceFaults()
      .targeting(coffeePlug.id, coffeePlug.name)
      .thenExecute('turn_off')
      .setEnabled(true)
      .build();

    this.homes.set(home1Id, {
      id: home1Id,
      name: 'Main Residence',
      root: home1Root,
      scenes: [goodNightScene, awayScene],
      rules: [heatRule, nightScheduleRule, faultSafetyRule],
      energyContext: new EnergyPolicyContext(),
    });

    // --- Home 2: Vacation Apartment ---
    const home2Id = 'home-2';
    const home2Root = new HomeGroupComposite(home2Id, 'Coastal Apartment', 'Home');
    const studioFloor = new HomeGroupComposite('floor-201', '1st Floor', 'Floor');
    const studioRoom = new HomeGroupComposite('room-studio', 'Main Studio', 'Room');
    const studioLight = aero.createLightingDevice('dev-201', 'Studio Spotlights', 'room-studio');
    const studioSensor = lumina.createSensorDevice('dev-202', 'Studio Climate Sensor', 'room-studio');
    studioRoom.add(new DeviceLeaf(studioLight)).add(new DeviceLeaf(studioSensor));
    studioFloor.add(studioRoom);
    home2Root.add(studioFloor);

    this.homes.set(home2Id, {
      id: home2Id,
      name: 'Coastal Apartment',
      root: home2Root,
      scenes: [
        new SceneMacroCommand('scene-201', 'Away', 'Secures vacation apartment.', [
          new TurnOffCommand(studioLight),
          new TurnOnCommand(studioSensor),
        ]),
      ],
      rules: [],
      energyContext: new EnergyPolicyContext(),
    });

    // --- Users & Roles ---
    const owner = new User('user-1', 'Omar Hassan', 'omar@home.io', Roles.OWNER);
    const member = new User('user-2', 'Salma Adel', 'salma@home.io', Roles.MEMBER);
    const guest = new User('user-3', 'Kareem Guest', 'kareem@guest.io', Roles.GUEST, ['room-living'], ['dev-1']);

    this.accessManager.assignUserToHome(home1Id, owner);
    this.accessManager.assignUserToHome(home1Id, member);
    this.accessManager.assignUserToHome(home1Id, guest);

    this.accessManager.assignUserToHome(home2Id, owner);
    this.accessManager.assignUserToHome(home2Id, member);

    // Subscribe Owner & Member to live notifications by default
    this.setUserSubscription(owner.id, true);
    this.setUserSubscription(member.id, true);

    this.activeHomeId = home1Id;
    this.activeUserId = owner.id;
  }

  // ==========================================================================
  // Context & Household / User Module
  // ==========================================================================

  getActiveHome() {
    return this.homes.get(this.activeHomeId);
  }

  getActiveUser() {
    return this.accessManager.getUser(this.activeUserId);
  }

  getAllHomes() {
    return Array.from(this.homes.values());
  }

  switchHome(homeId) {
    if (!this.homes.has(homeId)) throw new Error('Home not found.');
    this.activeHomeId = homeId;
    const members = this.accessManager.getUsersForHome(homeId);
    if (members.length && !members.some((u) => u.id === this.activeUserId)) {
      this.activeUserId = members[0].id;
    }
  }

  switchUser(userId) {
    const user = this.accessManager.getUser(userId);
    if (!user) throw new Error('User not found.');
    this.activeUserId = userId;
  }

  createHome(name) {
    const user = this.getActiveUser();
    if (!user.canManageUsersAndHomes()) {
      throw new Error('Permission denied: Only Owners can create a new home.');
    }
    const id = this._nextId('home');
    const root = new HomeGroupComposite(id, name, 'Home');
    const floor = new HomeGroupComposite(this._nextId('floor'), 'Ground Floor', 'Floor');
    const room = new HomeGroupComposite(this._nextId('room'), 'Main Room', 'Room');
    floor.add(room);
    root.add(floor);

    this.homes.set(id, {
      id,
      name,
      root,
      scenes: [],
      rules: [],
      energyContext: new EnergyPolicyContext(),
    });
    this.accessManager.assignUserToHome(id, user);
    this.activeHomeId = id;
    return this.getActiveHome();
  }

  registerUserInActiveHome({ name, email, role, allowedRoomIds = [] }) {
    const activeUser = this.getActiveUser();
    if (!activeUser.canManageUsersAndHomes()) {
      throw new Error('Permission denied: Only an Owner can register users or assign roles.');
    }
    const user = new User(this._nextId('user'), name, email, role, allowedRoomIds);
    this.accessManager.assignUserToHome(this.activeHomeId, user);
    if (role !== Roles.GUEST) {
      this.setUserSubscription(user.id, true);
    }
    return user;
  }

  updateGuestRooms(userId, roomIds) {
    const activeUser = this.getActiveUser();
    if (!activeUser.canManageUsersAndHomes()) {
      throw new Error('Permission denied: Only an Owner can edit guest restrictions.');
    }
    return this.accessManager.setGuestPermissions(userId, roomIds, []);
  }

  setUserSubscription(userId, enabled) {
    const user = this.accessManager.getUser(userId);
    if (!user) return;
    user.subscribedToAlerts = Boolean(enabled);
    const observerId = `obs-user-${user.id}`;
    if (enabled) {
      this.telemetrySubject.subscribe(new UserNotificationObserver(user, this.userNotifications));
    } else {
      this.telemetrySubject.unsubscribe(observerId);
    }
  }

  // ==========================================================================
  // Device Catalog, Abstract Factory & Adapter Module
  // ==========================================================================

  registerDevice({ name, vendor, category, roomId }) {
    const user = this.getActiveUser();
    if (!user.canManageRulesAndPolicies()) {
      throw new Error('Permission denied: Guests cannot register new devices.');
    }
    const home = this.getActiveHome();
    const roomNode = home.root.findById(roomId);
    if (!roomNode || !(roomNode instanceof HomeGroupComposite)) {
      throw new Error('Target room/group not found.');
    }

    const factory = getVendorFactory(vendor);
    const id = this._nextId('dev');
    let device;
    if (category === DeviceCategory.LIGHTING) {
      device = factory.createLightingDevice(id, name, roomId);
    } else if (category === DeviceCategory.CLIMATE) {
      device = factory.createClimateDevice(id, name, roomId);
    } else if (category === DeviceCategory.POWER) {
      device = factory.createPowerDevice(id, name, roomId);
    } else if (category === DeviceCategory.SENSOR) {
      device = factory.createSensorDevice(id, name, roomId);
    } else {
      throw new Error(`Unsupported category: ${category}`);
    }

    roomNode.add(new DeviceLeaf(device));
    this._publishTelemetry(
      `Registered ${vendor} ${category}: "${name}" in ${roomNode.name}`,
      UrgencyLevel.INFO,
      device.name
    );
    return device;
  }

  createRoomOrGroup({ parentId, name, type }) {
    const user = this.getActiveUser();
    if (!user.canManageRulesAndPolicies()) {
      throw new Error('Permission denied: Guests cannot modify home layout.');
    }
    const home = this.getActiveHome();
    const parent = home.root.findById(parentId);
    if (!parent || !(parent instanceof HomeGroupComposite)) {
      throw new Error('Parent floor/room not found.');
    }
    const node = new HomeGroupComposite(this._nextId(type.toLowerCase()), name, type);
    parent.add(node);
    return node;
  }

  // ==========================================================================
  // Device & Group Operations (Composite + Command + Undo)
  // ==========================================================================

  _findDevice(deviceId) {
    const home = this.getActiveHome();
    return home.root.getDevices().find((d) => d.id === deviceId) || null;
  }

  toggleDevicePower(deviceId, turnOn) {
    const device = this._findDevice(deviceId);
    if (!device) throw new Error('Device not found.');
    const user = this.getActiveUser();
    if (!user.canControlDevice(device.id, device.roomId)) {
      throw new Error(`Access denied: Guest "${user.name}" is not allowed to control "${device.name}".`);
    }
    if (device.connectionStatus === ConnectionStatus.OFFLINE) {
      throw new Error(`Cannot operate "${device.name}": Device is Offline.`);
    }

    const home = this.getActiveHome();
    const leaf = home.root.findById(deviceId);
    const cmd = turnOn ? new TurnOnCommand(leaf) : new TurnOffCommand(leaf);
    this.invoker.executeCommand(cmd);
    return device;
  }

  updateDeviceSetting(deviceId, key, value) {
    const device = this._findDevice(deviceId);
    if (!device) throw new Error('Device not found.');
    const user = this.getActiveUser();
    if (!user.canControlDevice(device.id, device.roomId)) {
      throw new Error(`Access denied: Guest "${user.name}" cannot modify "${device.name}".`);
    }
    const telemetry = device.getTelemetry();
    const cmd = new UpdateSettingCommand(device, key, value, telemetry[key]);
    this.invoker.executeCommand(cmd);

    if (device.category === DeviceCategory.SENSOR && key === 'temperature') {
      const temp = Number(value);
      const urgency = temp >= 32 ? UrgencyLevel.CRITICAL : temp >= 28 ? UrgencyLevel.WARNING : UrgencyLevel.INFO;
      this._publishTelemetry(
        `Sensor "${device.name}" reading updated to ${temp}°C`,
        urgency,
        device.name,
        { temperature: temp }
      );
    }
    return device;
  }

  operateCompositeGroup(componentId, turnOn) {
    const home = this.getActiveHome();
    const node = home.root.findById(componentId);
    if (!node) throw new Error('Component not found.');
    const user = this.getActiveUser();

    if (user.role === Roles.GUEST) {
      const allowed = node.getDevices().every((d) => user.canControlDevice(d.id, d.roomId));
      if (!allowed) {
        throw new Error(`Access denied: Guest "${user.name}" cannot operate all devices in "${node.name}".`);
      }
    }

    const cmd = turnOn ? new TurnOnCommand(node) : new TurnOffCommand(node);
    this.invoker.executeCommand(cmd);
    return node;
  }

  undoLastAction() {
    return this.invoker.undoLast();
  }

  // ==========================================================================
  // Scenes (Command Macro)
  // ==========================================================================

  runScene(sceneId) {
    const user = this.getActiveUser();
    if (user.role === Roles.GUEST) {
      throw new Error('Access denied: Guests cannot trigger whole-home Scenes.');
    }
    const home = this.getActiveHome();
    const scene = home.scenes.find((s) => s.sceneId === sceneId || s.sceneName === sceneId);
    if (!scene) throw new Error('Scene not found.');
    this.invoker.executeCommand(scene);
    this._publishTelemetry(`Executed scene "${scene.sceneName}"`, UrgencyLevel.INFO, 'Scene Engine');
    return scene;
  }

  createCustomScene({ name, description, deviceIds, turnOn }) {
    const user = this.getActiveUser();
    if (!user.canManageRulesAndPolicies()) {
      throw new Error('Permission denied: Only Owners and Members can create scenes.');
    }
    const home = this.getActiveHome();
    const commands = deviceIds
      .map((id) => home.root.findById(id))
      .filter(Boolean)
      .map((leaf) => (turnOn ? new TurnOnCommand(leaf) : new TurnOffCommand(leaf)));

    const scene = new SceneMacroCommand(this._nextId('scene'), name, description, commands);
    home.scenes.push(scene);
    return scene;
  }

  // ==========================================================================
  // Automation Rules & Schedules (Builder)
  // ==========================================================================

  createAutomationRule({ name, triggerType, threshold, scheduleTime, targetId, actionType, actionValue }) {
    const user = this.getActiveUser();
    if (!user.canManageRulesAndPolicies()) {
      throw new Error('Permission denied: Guests cannot create automation rules.');
    }
    const home = this.getActiveHome();
    const targetNode = targetId ? home.root.findById(targetId) : home.root;
    const builder = new AutomationRuleBuilder(this._nextId('rule')).withName(name);

    if (triggerType === 'temperature_above') builder.whenTemperatureAbove(threshold);
    else if (triggerType === 'power_above') builder.whenPowerAbove(threshold);
    else if (triggerType === 'schedule') builder.onSchedule(scheduleTime);
    else if (triggerType === 'device_fault') builder.whenDeviceFaults();

    builder
      .targeting(targetNode ? targetNode.id : home.id, targetNode ? targetNode.name : home.name)
      .thenExecute(actionType, actionValue)
      .setEnabled(true);

    const rule = builder.build();
    home.rules.push(rule);
    return rule;
  }

  toggleRule(ruleId) {
    const user = this.getActiveUser();
    if (!user.canManageRulesAndPolicies()) {
      throw new Error('Permission denied: Guests cannot enable/disable rules.');
    }
    const home = this.getActiveHome();
    const rule = home.rules.find((r) => r.id === ruleId);
    if (rule) rule.enabled = !rule.enabled;
    return rule;
  }

  simulateScheduleTick(hhmm) {
    const home = this.getActiveHome();
    const matched = home.rules.filter(
      (r) => r.enabled && r.triggerType === 'schedule' && r.scheduleTime === hhmm
    );
    for (const rule of matched) {
      this._executeRule(rule, `Schedule matched ${hhmm}`);
    }
    return matched;
  }

  _evaluateRulesOnEvent(event) {
    const home = this.getActiveHome();
    if (!home) return;
    for (const rule of home.rules) {
      if (!rule.enabled) continue;
      if (
        rule.triggerType === 'temperature_above' &&
        event.temperature !== undefined &&
        event.temperature > rule.threshold
      ) {
        this._executeRule(rule, `Temp ${event.temperature}°C > ${rule.threshold}°C`);
      } else if (
        rule.triggerType === 'power_above' &&
        event.powerWatts !== undefined &&
        event.powerWatts > rule.threshold
      ) {
        this._executeRule(rule, `Power ${event.powerWatts}W > ${rule.threshold}W`);
      } else if (rule.triggerType === 'device_fault' && event.isFault) {
        this._executeRule(rule, `Fault detected on ${event.source}`);
      }
    }
  }

  _executeRule(rule, reason) {
    const home = this.getActiveHome();
    if (rule.actionType === 'run_scene') {
      const scene = home.scenes.find((s) => s.sceneName === rule.actionValue);
      if (scene) this.invoker.executeCommand(scene);
    } else {
      const target = home.root.findById(rule.targetId);
      if (target) {
        const cmd =
          rule.actionType === 'turn_off' ? new TurnOffCommand(target) : new TurnOnCommand(target);
        this.invoker.executeCommand(cmd);
      }
    }
    rule.lastTriggeredAt = new Date().toLocaleTimeString();
    this.ruleHistory.unshift({
      time: rule.lastTriggeredAt,
      ruleName: rule.name,
      reason,
      action: rule.describe(),
    });
  }

  // ==========================================================================
  // Monitoring, Fault Simulation & Alert Escalation (Observer + Chain)
  // ==========================================================================

  simulateDeviceFault(deviceId, faultStatus) {
    const device = this._findDevice(deviceId);
    if (!device) throw new Error('Device not found.');
    device.setFaultStatus(faultStatus);

    const urgency =
      faultStatus === FaultStatus.FAULT
        ? UrgencyLevel.CRITICAL
        : faultStatus === FaultStatus.WARNING
          ? UrgencyLevel.WARNING
          : UrgencyLevel.INFO;

    this._publishTelemetry(
      `Device "${device.name}" status changed to ${faultStatus}`,
      urgency,
      device.name,
      { isFault: faultStatus === FaultStatus.FAULT }
    );
    return device;
  }

  toggleDeviceConnection(deviceId) {
    const device = this._findDevice(deviceId);
    if (!device) throw new Error('Device not found.');
    const next =
      device.connectionStatus === ConnectionStatus.ONLINE
        ? ConnectionStatus.OFFLINE
        : ConnectionStatus.ONLINE;
    device.setConnectionStatus(next);

    if (next === ConnectionStatus.OFFLINE) {
      this._publishTelemetry(
        `Connection lost with "${device.name}"`,
        UrgencyLevel.WARNING,
        device.name
      );
    } else {
      this._publishTelemetry(
        `Device "${device.name}" is back Online`,
        UrgencyLevel.INFO,
        device.name
      );
    }
    return device;
  }

  _publishTelemetry(message, severity, source, extra = {}) {
    const alert = new Alert({
      title: `${severity}: ${source}`,
      source,
      urgency: severity,
      message,
    });
    this.telemetrySubject.notify({
      timestamp: alert.timestamp,
      message,
      severity,
      source,
      alert,
      ...extra,
    });
  }

  // ==========================================================================
  // Energy Policies & Reporting (Strategy)
  // ==========================================================================

  switchEnergyPolicy(policyName) {
    const user = this.getActiveUser();
    if (!user.canManageRulesAndPolicies()) {
      throw new Error('Permission denied: Guests cannot change energy policies.');
    }
    const home = this.getActiveHome();
    const strategy = createPolicyStrategy(policyName);
    home.energyContext.setStrategy(strategy);
    home.energyContext.applyPolicy(home.root.getDevices());
    this._publishTelemetry(
      `Energy policy switched to "${policyName}"`,
      UrgencyLevel.INFO,
      'Energy Manager'
    );
    return home.energyContext.comparePolicies(home.root.getDevices());
  }

  getEnergyComparison() {
    const home = this.getActiveHome();
    return home.energyContext.comparePolicies(home.root.getDevices());
  }

  // ==========================================================================
  // Complete Runnable Scenario Covering All 9 Patterns (For Exam Demo!)
  // ==========================================================================

  runPatternDemoScenario() {
    const steps = [];
    const home = this.getActiveHome();

    // 1. Abstract Factory + Adapter
    const aeroFactory = getVendorFactory('AeroTech');
    const demoBulb = aeroFactory.createLightingDevice(
      this._nextId('demo'),
      'Demo Hallway Bulb',
      'room-living'
    );
    const livingRoom = home.root.findById('room-living');
    if (livingRoom) livingRoom.add(new DeviceLeaf(demoBulb));
    steps.push(
      `1. [Abstract Factory + Adapter] Created AeroTech bulb via SmartVendorFactory wrapped in LuminaLightAdapter → unified SmartDevice interface.`
    );

    // 2. Composite
    const powerBefore = home.root.getPowerWatts();
    this.operateCompositeGroup('room-living', true);
    const powerAfter = home.root.getPowerWatts();
    steps.push(
      `2. [Composite] Turned ON entire "Living Room" branch via HomeGroupComposite (Power: ${powerBefore}W → ${powerAfter}W).`
    );

    // 3. Command + Macro Scene + Undo
    const nightScene = home.scenes[0];
    if (nightScene) {
      this.invoker.executeCommand(nightScene);
      steps.push(`3a. [Command] Executed SceneMacroCommand "${nightScene.sceneName}".`);
      this.invoker.undoLast();
      steps.push(`3b. [Command Undo] Reverted "${nightScene.sceneName}" via CommandInvoker.undoLast().`);
    }

    // 4. Builder
    const demoRule = this.createAutomationRule({
      name: 'Demo High-Temp Guard',
      triggerType: 'temperature_above',
      threshold: 29,
      targetId: 'dev-3',
      actionType: 'turn_on',
    });
    steps.push(`4. [Builder] Constructed AutomationRule "${demoRule.name}" → ${demoRule.describe()}.`);

    // 5. Observer + Chain of Responsibility
    this.updateDeviceSetting('dev-4', 'temperature', 33);
    const latestAlert = this.alerts[0];
    steps.push(
      `5. [Observer + Chain of Responsibility] Sensor jumped to 33°C → Observer triggered Alert (${latestAlert?.handledBy} routed to: ${latestAlert?.routedTo.join(', ')}).`
    );

    // 6. Strategy
    const report = this.switchEnergyPolicy('Eco');
    const ecoRow = report.find((r) => r.name === 'Eco');
    steps.push(
      `6. [Strategy] Switched EnergyPolicyStrategy to "Eco" → Daily consumption ${ecoRow.dailyKwh} kWh (${ecoRow.savingsPct}% savings vs Comfort).`
    );

    // 7. Facade
    steps.push(
      `7. [Facade] SmartHomeFacade coordinated all subsystems behind a single permission-checked API.`
    );

    this.demoTrace = steps;
    return steps;
  }
}
