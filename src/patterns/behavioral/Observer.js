/**
 * DESIGN PATTERN 6 (Behavioral): OBSERVER
 * --------------------------------------------------------------------------
 * Problem: Live sensor readings (temperature, power draw) and device events
 * (faults, offline status) must automatically notify interested users,
 * the live dashboard, and the automation rule evaluator without tight coupling.
 * Solution: Define a `TelemetrySubject` that notifies registered `EventObserver`
 * instances whenever a device/sensor state changes.
 */

export class EventObserver {
  constructor(id, name) {
    if (new.target === EventObserver) {
      throw new Error('EventObserver is abstract.');
    }
    this.id = id;
    this.name = name;
  }

  update(event) {
    throw new Error('Abstract update(event)');
  }
}

export class TelemetrySubject {
  constructor() {
    /** @type {Map<string, EventObserver>} */
    this.observers = new Map();
  }

  subscribe(observer) {
    this.observers.set(observer.id, observer);
  }

  unsubscribe(observerId) {
    this.observers.delete(observerId);
  }

  isSubscribed(observerId) {
    return this.observers.has(observerId);
  }

  notify(event) {
    for (const observer of this.observers.values()) {
      observer.update(event);
    }
  }
}

/**
 * Observer that forwards alerts through the Alert Escalation Chain.
 */
export class AlertEscalationObserver extends EventObserver {
  /**
   * @param {import('./ChainOfResponsibility.js').AlertHandler} alertChainHead
   * @param {Array} alertStore
   */
  constructor(alertChainHead, alertStore) {
    super('obs-alert-chain', 'Alert Escalation Engine');
    this.alertChainHead = alertChainHead;
    this.alertStore = alertStore;
  }

  update(event) {
    if (!event.alert) return;
    const processed = this.alertChainHead.handle(event.alert);
    this.alertStore.unshift(processed);
  }
}

/**
 * Observer representing a subscribed Resident User receiving live notifications.
 */
export class UserNotificationObserver extends EventObserver {
  constructor(user, inbox = []) {
    super(`obs-user-${user.id}`, `${user.name} (${user.role})`);
    this.user = user;
    this.inbox = inbox;
  }

  update(event) {
    this.inbox.unshift({
      time: event.timestamp,
      recipient: this.user.name,
      role: this.user.role,
      message: event.message,
      severity: event.severity || 'Info',
    });
    if (this.inbox.length > 40) this.inbox.pop();
  }
}

/**
 * Observer that evaluates Automation Rules whenever telemetry or faults occur.
 */
export class RuleEvaluatorObserver extends EventObserver {
  constructor(onEvaluateCallback) {
    super('obs-rule-engine', 'Automation Rule Evaluator');
    this.onEvaluateCallback = onEvaluateCallback;
  }

  update(event) {
    this.onEvaluateCallback(event);
  }
}
