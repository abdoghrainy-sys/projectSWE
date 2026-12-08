/**
 * DESIGN PATTERN 5 (Behavioral): COMMAND
 * --------------------------------------------------------------------------
 * Problem: Device controls, room-wide actions, and multi-device Scenes
 * ("Good Night", "Away") need to be executed uniformly, queued/logged,
 * and reversible via Undo.
 * Solution: Encapsulate each action as a `Command` object with `execute()` and
 * `undo()`, support composite `SceneMacroCommand`, and manage history via
 * `CommandInvoker`.
 */

export class Command {
  constructor(label) {
    if (new.target === Command) {
      throw new Error('Command is abstract.');
    }
    this.label = label;
    this.timestamp = new Date().toLocaleTimeString();
  }

  execute() {
    throw new Error('Abstract execute()');
  }

  undo() {
    throw new Error('Abstract undo()');
  }
}

function resolveDevices(target) {
  if (typeof target.getDevices === 'function') {
    return target.getDevices();
  }
  return [target];
}

class DevicePowerCommand extends Command {
  /**
   * @param {string} label
   * @param {import('../structural/HomeComposite.js').HomeComponent | import('../structural/DeviceAdapter.js').SmartDevice} target
   * @param {boolean} turnOn
   */
  constructor(label, target, turnOn) {
    super(label);
    this.target = target;
    this.turnOn = turnOn;
    this.previousStates = [];
  }

  execute() {
    this.previousStates = resolveDevices(this.target).map((d) => ({
      device: d,
      wasOn: d.isOn(),
    }));
    return this.turnOn ? this.target.turnOn() : this.target.turnOff();
  }

  undo() {
    for (const entry of this.previousStates) {
      if (entry.wasOn) entry.device.turnOn();
      else entry.device.turnOff();
    }
  }
}

export class TurnOnCommand extends DevicePowerCommand {
  constructor(target) {
    super(`Turn ON ${target.name}`, target, true);
  }
}

export class TurnOffCommand extends DevicePowerCommand {
  constructor(target) {
    super(`Turn OFF ${target.name}`, target, false);
  }
}

export class UpdateSettingCommand extends Command {
  constructor(device, key, newValue, oldValue) {
    super(`Set ${device.name} ${key} = ${newValue}`);
    this.device = device;
    this.key = key;
    this.newValue = newValue;
    this.oldValue = oldValue;
  }

  execute() {
    this.device.updateSetting(this.key, this.newValue);
    return true;
  }

  undo() {
    if (this.oldValue !== undefined && this.oldValue !== null) {
      this.device.updateSetting(this.key, this.oldValue);
    }
  }
}

/**
 * Macro Command representing a reusable Scene (e.g., "Good Night", "Away").
 */
export class SceneMacroCommand extends Command {
  /**
   * @param {string} sceneId
   * @param {string} sceneName
   * @param {string} description
   * @param {Command[]} commands
   */
  constructor(sceneId, sceneName, description, commands = []) {
    super(`Scene: ${sceneName}`);
    this.sceneId = sceneId;
    this.sceneName = sceneName;
    this.description = description;
    this.commands = commands;
  }

  execute() {
    for (const cmd of this.commands) {
      cmd.execute();
    }
    return true;
  }

  undo() {
    for (let i = this.commands.length - 1; i >= 0; i -= 1) {
      this.commands[i].undo();
    }
  }
}

export class CommandInvoker {
  constructor() {
    /** @type {Command[]} */
    this.history = [];
    /** @type {Array<{time: string, label: string, undone?: boolean}>} */
    this.auditLog = [];
  }

  executeCommand(command) {
    const result = command.execute();
    command.timestamp = new Date().toLocaleTimeString();
    this.history.push(command);
    this.auditLog.unshift({
      time: command.timestamp,
      label: command.label,
      undone: false,
    });
    return result;
  }

  undoLast() {
    const last = this.history.pop();
    if (!last) return null;
    last.undo();
    this.auditLog.unshift({
      time: new Date().toLocaleTimeString(),
      label: `UNDO → ${last.label}`,
      undone: true,
    });
    return last;
  }
}
