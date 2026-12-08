/**
 * DESIGN PATTERN 4 (Creational): BUILDER
 * --------------------------------------------------------------------------
 * Problem: Automation rules have many optional and structured configuration
 * fields (name, trigger type, threshold/schedule, target component, action,
 * enabled flag), leading to telescoping constructors if created directly.
 * Solution: `AutomationRuleBuilder` provides a fluent step-by-step builder
 * with validation before producing an immutable-style `AutomationRule`.
 */

export class AutomationRule {
  constructor({
    id,
    name,
    triggerType, // 'temperature_above' | 'power_above' | 'schedule' | 'device_fault'
    threshold,
    scheduleTime,
    targetId,
    targetLabel,
    actionType, // 'turn_on' | 'turn_off' | 'set_temp' | 'run_scene'
    actionValue,
    enabled = true,
  }) {
    this.id = id;
    this.name = name;
    this.triggerType = triggerType;
    this.threshold = threshold;
    this.scheduleTime = scheduleTime;
    this.targetId = targetId;
    this.targetLabel = targetLabel;
    this.actionType = actionType;
    this.actionValue = actionValue;
    this.enabled = enabled;
    this.lastTriggeredAt = null;
  }

  describe() {
    let conditionText = '';
    if (this.triggerType === 'temperature_above') {
      conditionText = `Temp > ${this.threshold}°C`;
    } else if (this.triggerType === 'power_above') {
      conditionText = `Power > ${this.threshold}W`;
    } else if (this.triggerType === 'schedule') {
      conditionText = `Daily at ${this.scheduleTime}`;
    } else if (this.triggerType === 'device_fault') {
      conditionText = `On Device Fault`;
    }

    const actionText =
      this.actionType === 'run_scene'
        ? `Run Scene "${this.actionValue}"`
        : this.actionType === 'set_temp'
          ? `Set Temp ${this.actionValue}°C on ${this.targetLabel}`
          : `${this.actionType.replace('_', ' ').toUpperCase()} ${this.targetLabel}`;

    return `IF ${conditionText} → THEN ${actionText}`;
  }
}

export class AutomationRuleBuilder {
  constructor(id) {
    this.config = {
      id: id || `rule-${Date.now()}`,
      name: 'Untitled Rule',
      triggerType: 'temperature_above',
      threshold: 28,
      scheduleTime: '23:00',
      targetId: null,
      targetLabel: 'Target',
      actionType: 'turn_on',
      actionValue: null,
      enabled: true,
    };
  }

  withName(name) {
    this.config.name = name;
    return this;
  }

  whenTemperatureAbove(celsius) {
    this.config.triggerType = 'temperature_above';
    this.config.threshold = Number(celsius);
    return this;
  }

  whenPowerAbove(watts) {
    this.config.triggerType = 'power_above';
    this.config.threshold = Number(watts);
    return this;
  }

  onSchedule(hhmm) {
    this.config.triggerType = 'schedule';
    this.config.scheduleTime = hhmm;
    return this;
  }

  whenDeviceFaults() {
    this.config.triggerType = 'device_fault';
    return this;
  }

  targeting(targetId, targetLabel) {
    this.config.targetId = targetId;
    this.config.targetLabel = targetLabel;
    return this;
  }

  thenExecute(actionType, actionValue = null) {
    this.config.actionType = actionType;
    this.config.actionValue = actionValue;
    return this;
  }

  setEnabled(enabled) {
    this.config.enabled = Boolean(enabled);
    return this;
  }

  build() {
    if (!this.config.name || !this.config.name.trim()) {
      throw new Error('AutomationRule requires a valid name.');
    }
    if (this.config.actionType !== 'run_scene' && !this.config.targetId) {
      throw new Error('AutomationRule requires a target device or room.');
    }
    return new AutomationRule({ ...this.config });
  }
}
