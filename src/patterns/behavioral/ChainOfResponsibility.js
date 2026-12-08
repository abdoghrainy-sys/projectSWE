/**
 * DESIGN PATTERN 7 (Behavioral - Bonus): CHAIN OF RESPONSIBILITY
 * --------------------------------------------------------------------------
 * Problem: Alerts vary in urgency (Info, Warning, Critical) and must be
 * classified and routed/escalated appropriately without one giant switch block.
 * Solution: Chain `InfoAlertHandler -> WarningAlertHandler -> CriticalAlertHandler`.
 * Each handler inspects urgency, routes notifications, or passes down the chain.
 */

export const UrgencyLevel = Object.freeze({
  INFO: 'Info',
  WARNING: 'Warning',
  CRITICAL: 'Critical',
});

export class Alert {
  constructor({ title, source, urgency, message }) {
    this.id = `alert-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    this.timestamp = new Date().toLocaleTimeString();
    this.title = title;
    this.source = source;
    this.urgency = urgency;
    this.message = message;
    this.routedTo = [];
    this.handledBy = null;
  }
}

export class AlertHandler {
  constructor() {
    this.nextHandler = null;
  }

  setNext(handler) {
    this.nextHandler = handler;
    return handler;
  }

  handle(alert) {
    if (this.nextHandler) {
      return this.nextHandler.handle(alert);
    }
    return alert;
  }
}

export class InfoAlertHandler extends AlertHandler {
  handle(alert) {
    if (alert.urgency === UrgencyLevel.INFO) {
      alert.handledBy = 'InfoAlertHandler';
      alert.routedTo = ['Dashboard Activity Feed'];
      return alert;
    }
    return super.handle(alert);
  }
}

export class WarningAlertHandler extends AlertHandler {
  handle(alert) {
    if (alert.urgency === UrgencyLevel.WARNING) {
      alert.handledBy = 'WarningAlertHandler';
      alert.routedTo = ['Dashboard Feed', 'Subscribed Residents (Members & Owners)'];
      return alert;
    }
    return super.handle(alert);
  }
}

export class CriticalAlertHandler extends AlertHandler {
  handle(alert) {
    if (alert.urgency === UrgencyLevel.CRITICAL) {
      alert.handledBy = 'CriticalAlertHandler';
      alert.routedTo = [
        'Dashboard Priority Banner',
        'Household Owner (Urgent Escalation)',
        'Emergency Safety Log',
      ];
      return alert;
    }
    return super.handle(alert);
  }
}

export function createAlertEscalationChain() {
  const info = new InfoAlertHandler();
  const warning = new WarningAlertHandler();
  const critical = new CriticalAlertHandler();
  info.setNext(warning).setNext(critical);
  return info;
}
