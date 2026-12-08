import assert from 'node:assert/strict';
import { SmartHomeFacade } from '../src/patterns/structural/SmartHomeFacade.js';
import { Roles } from '../src/models/UserAndHome.js';
import { FaultStatus, ConnectionStatus } from '../src/patterns/structural/DeviceAdapter.js';

console.log('=== Verifying SmartHome OS Modules & 9 GoF Patterns ===\n');

const facade = new SmartHomeFacade();

// 1. Verify Households & Role Permissions
const home = facade.getActiveHome();
assert.equal(home.name, 'Main Residence');
assert.equal(facade.getAllHomes().length, 2);

// Guest restriction check
facade.switchUser('user-3'); // Kareem Guest (allowed room-living only)
assert.throws(
  () => facade.toggleDevicePower('dev-5', true), // Kitchen light should be denied
  /Access denied/
);
facade.toggleDevicePower('dev-1', true); // Living room light allowed
console.log('[PASS] Module 1: Accounts, Households & Guest Role Enforcement');

// Switch back to Owner
facade.switchUser('user-1');

// 2. Verify Abstract Factory & Adapter
const newPlug = facade.registerDevice({
  name: 'Test Aero Plug',
  vendor: 'AeroTech',
  category: 'Power',
  roomId: 'room-kitchen',
});
assert.equal(newPlug.vendor, 'AeroTech');
assert.equal(newPlug.connectionStatus, ConnectionStatus.ONLINE);
newPlug.turnOn();
assert.equal(newPlug.isOn(), true);
console.log('[PASS] Patterns 1 & 2: Abstract Factory + Adapter');

// 3. Verify Composite
const floorWattsBefore = home.root.findById('floor-1').getPowerWatts();
facade.operateCompositeGroup('floor-1', false);
const floorWattsAfter = home.root.findById('floor-1').getPowerWatts();
assert.ok(floorWattsBefore >= floorWattsAfter);
assert.equal(floorWattsAfter, 0);
console.log('[PASS] Pattern 3: Composite (Floor/Room/Group operations)');

// 4. Verify Command + Scene Macro + Undo
facade.runScene('scene-night');
assert.equal(facade._findDevice('dev-8').isOn(), true); // Bedroom AC turned on by Good Night
facade.undoLastAction();
assert.equal(facade._findDevice('dev-8').isOn(), false); // Reverted by Undo
console.log('[PASS] Pattern 4: Command + SceneMacroCommand + Undo');

// 5. Verify Builder & Schedule Trigger
const rule = facade.createAutomationRule({
  name: 'High Power Guard',
  triggerType: 'power_above',
  threshold: 1000,
  targetId: 'dev-6',
  actionType: 'turn_off',
});
assert.equal(rule.enabled, true);
const triggered = facade.simulateScheduleTick('23:00');
assert.equal(triggered.length, 1);
console.log('[PASS] Pattern 5: Builder + Rule Schedule Execution');

// 6 & 7. Verify Observer + Chain of Responsibility
facade.simulateDeviceFault('dev-6', FaultStatus.FAULT);
assert.equal(facade.alerts[0].urgency, 'Critical');
assert.equal(facade.alerts[0].handledBy, 'CriticalAlertHandler');
assert.ok(facade.userNotifications.length > 0);
console.log('[PASS] Patterns 6 & 7: Observer + Chain of Responsibility');

// 8. Verify Strategy
const comparison = facade.switchEnergyPolicy('Away');
const away = comparison.find((c) => c.name === 'Away');
const comfort = comparison.find((c) => c.name === 'Comfort');
assert.ok(away.dailyKwh < comfort.dailyKwh);
assert.ok(away.savingsPct > 50);
console.log('[PASS] Pattern 8: Strategy (Comfort vs Eco vs Away)');

// 9. Verify Facade End-to-End Scenario
const trace = facade.runPatternDemoScenario();
assert.equal(trace.length, 8);
console.log('[PASS] Pattern 9: Facade End-to-End Demo Scenario\n');

console.log('--- Demo Trace Output ---');
for (const line of trace) {
  console.log(line);
}
console.log('\nALL TESTS & PATTERNS VERIFIED SUCCESSFULLY!');
