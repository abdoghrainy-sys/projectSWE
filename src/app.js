import { SmartHomeFacade } from './patterns/structural/SmartHomeFacade.js';
import { DeviceCategory, ConnectionStatus, FaultStatus } from './patterns/structural/DeviceAdapter.js';
import { HomeGroupComposite, DeviceLeaf } from './patterns/structural/HomeComposite.js';

const facade = new SmartHomeFacade();
let activeTab = 'devices';

const PATTERN_CATALOG = [
  { name: '1. Abstract Factory (Creational)', classes: 'SmartVendorFactory, LuminaVendorFactory, AeroTechVendorFactory', role: 'Creates families of vendor-specific simulated devices.' },
  { name: '2. Builder (Creational)', classes: 'AutomationRuleBuilder, AutomationRule', role: 'Constructs automation rules with conditions, thresholds, schedules, and targets.' },
  { name: '3. Adapter (Structural)', classes: 'SmartDevice, LuminaLightAdapter, LuminaPlugAdapter, AeroClimateAdapter, AeroSensorAdapter', role: 'Unifies incompatible vendor SDK interfaces under one SmartDevice contract.' },
  { name: '4. Composite (Structural)', classes: 'HomeComponent, HomeGroupComposite, DeviceLeaf', role: 'Represents nested Home → Floor → Room → Group → Device trees uniformly.' },
  { name: '5. Facade (Structural - Bonus)', classes: 'SmartHomeFacade', role: 'Provides one clean permission-checked entry point for the Web GUI.' },
  { name: '6. Command (Behavioral)', classes: 'Command, TurnOnCommand, TurnOffCommand, UpdateSettingCommand, SceneMacroCommand, CommandInvoker', role: 'Encapsulates device actions and Scenes (Good Night / Away) with Undo.' },
  { name: '7. Observer (Behavioral)', classes: 'TelemetrySubject, EventObserver, UserNotificationObserver, AlertEscalationObserver, RuleEvaluatorObserver', role: 'Broadcasts live sensor/fault changes to subscribed users and rule engine.' },
  { name: '8. Strategy (Behavioral)', classes: 'EnergyPolicyStrategy, ComfortPolicy, EcoPolicy, AwayPolicy, EnergyPolicyContext', role: 'Switches energy saving policies dynamically and compares daily kWh & savings.' },
  { name: '9. Chain of Responsibility (Behavioral - Bonus)', classes: 'AlertHandler, InfoAlertHandler, WarningAlertHandler, CriticalAlertHandler', role: 'Classifies and routes alerts by urgency (Info → Warning → Critical).' },
];

// ============================================================================
// Toast & Helpers
// ============================================================================

function showToast(message, type = 'success') {
  const banner = document.getElementById('toastBanner');
  banner.textContent = message;
  banner.className = `toast ${type}`;
  clearTimeout(banner._timer);
  banner._timer = setTimeout(() => {
    banner.className = 'toast hidden';
  }, 4000);
}

function safeAction(fn) {
  try {
    fn();
    renderAll();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// ============================================================================
// Renderers
// ============================================================================

function renderHeaderAndKpis() {
  const homeSelect = document.getElementById('homeSelect');
  const homes = facade.getAllHomes();
  homeSelect.innerHTML = homes
    .map((h) => `<option value="${h.id}" ${h.id === facade.activeHomeId ? 'selected' : ''}>${escapeHtml(h.name)}</option>`)
    .join('');

  const userSelect = document.getElementById('userSelect');
  const users = facade.accessManager.getUsersForHome(facade.activeHomeId);
  userSelect.innerHTML = users
    .map(
      (u) =>
        `<option value="${u.id}" ${u.id === facade.activeUserId ? 'selected' : ''}>${escapeHtml(u.name)} (${u.role})</option>`
    )
    .join('');

  const home = facade.getActiveHome();
  const devices = home.root.getDevices();
  const totalWatts = home.root.getPowerWatts();
  const onlineCount = devices.filter((d) => d.connectionStatus === ConnectionStatus.ONLINE).length;
  const activePolicy = home.energyContext.strategy.getName();
  const criticalCount = facade.alerts.filter((a) => a.urgency === 'Critical').length;

  document.getElementById('kpiStrip').innerHTML = `
    <div class="kpi-card">
      <div class="kpi-label">Live Total Load</div>
      <div class="kpi-value">${totalWatts} W</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">Devices Online</div>
      <div class="kpi-value">${onlineCount} / ${devices.length}</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">Energy Policy (Strategy)</div>
      <div class="kpi-value">${activePolicy}</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">Alerts (Critical)</div>
      <div class="kpi-value">${facade.alerts.length} (${criticalCount})</div>
    </div>
  `;
}

function renderDevicesTab() {
  const home = facade.getActiveHome();
  const roomsAndGroups = [
    ...home.root.getSubgroupsByType('Room'),
    ...home.root.getSubgroupsByType('Group'),
  ];

  const devRoomSelect = document.getElementById('devRoom');
  devRoomSelect.innerHTML = roomsAndGroups
    .map((r) => `<option value="${r.id}">${escapeHtml(r.name)} (${r.type})</option>`)
    .join('');

  const devices = home.root.getDevices();
  const activeUser = facade.getActiveUser();
  document.getElementById('deviceCountLabel').textContent = `${devices.length} devices across ${home.name}`;

  const grid = document.getElementById('deviceCardsGrid');
  grid.innerHTML = devices
    .map((d) => {
      const telemetry = d.getTelemetry();
      const allowed = activeUser.canControlDevice(d.id, d.roomId);
      const faultBadgeClass =
        d.faultStatus === FaultStatus.FAULT
          ? 'badge-danger'
          : d.faultStatus === FaultStatus.WARNING
            ? 'badge-warn'
            : 'badge-ok';

      let settingControl = '';
      if (d.category === DeviceCategory.LIGHTING) {
        settingControl = `
          <label class="device-meta">Brightness: ${telemetry.brightness}%
            <input type="range" min="10" max="100" value="${telemetry.brightness}"
              data-action="setting" data-id="${d.id}" data-key="brightness" ${allowed ? '' : 'disabled'} />
          </label>`;
      } else if (d.category === DeviceCategory.CLIMATE) {
        settingControl = `
          <label class="device-meta">Target Temp: ${telemetry.targetTemp}°C
            <input type="range" min="16" max="30" value="${telemetry.targetTemp}"
              data-action="setting" data-id="${d.id}" data-key="targetTemp" ${allowed ? '' : 'disabled'} />
          </label>`;
      } else if (d.category === DeviceCategory.SENSOR) {
        settingControl = `
          <label class="device-meta">Simulated Temp: ${telemetry.temperature}°C
            <input type="range" min="15" max="40" value="${telemetry.temperature}"
              data-action="setting" data-id="${d.id}" data-key="temperature" ${allowed ? '' : 'disabled'} />
          </label>`;
      }

      return `
        <div class="device-card ${d.isOn() ? 'is-on' : ''} ${d.connectionStatus === ConnectionStatus.OFFLINE ? 'is-offline' : ''}">
          <div class="device-top">
            <div>
              <strong>${escapeHtml(d.name)}</strong>
              <div class="device-meta">${d.vendor} • ${d.category} • ${d.getPowerWatts()}W</div>
            </div>
            <div>
              <span class="badge ${faultBadgeClass}">${d.faultStatus}</span>
            </div>
          </div>
          <div class="device-meta">${escapeHtml(telemetry.summary)} • <strong>${d.connectionStatus}</strong></div>
          ${settingControl}
          <div class="device-actions">
            <button class="btn btn-sm ${d.isOn() ? 'btn-danger' : 'btn-accent'}"
              data-action="toggle-power" data-id="${d.id}" data-next="${!d.isOn()}">
              ${d.isOn() ? 'Turn OFF' : 'Turn ON'}
            </button>
            <button class="btn btn-sm btn-secondary" data-action="toggle-conn" data-id="${d.id}">
              ${d.connectionStatus === 'Online' ? 'Go Offline' : 'Go Online'}
            </button>
            <button class="btn btn-sm btn-secondary" data-action="cycle-fault" data-id="${d.id}">
              Sim Fault
            </button>
          </div>
          ${!allowed ? '<div class="device-meta" style="color:#fca5a5;">Guest Access Restricted</div>' : ''}
        </div>
      `;
    })
    .join('');

  const cmdList = document.getElementById('commandHistoryList');
  cmdList.innerHTML = facade.invoker.auditLog.length
    ? facade.invoker.auditLog
        .slice(0, 12)
        .map(
          (entry) => `
          <div class="list-item">
            <span>${escapeHtml(entry.label)}</span>
            <span class="muted">${entry.time}</span>
          </div>`
        )
        .join('')
    : '<p class="muted">No commands executed yet.</p>';
}

function renderCompositeNode(node) {
  if (node instanceof DeviceLeaf) {
    const d = node.device;
    return `
      <div class="tree-node">
        <div class="tree-row">
          <span>🔌 <strong>${escapeHtml(d.name)}</strong> <span class="muted">(${d.category} • ${d.isOn() ? 'ON' : 'OFF'} • ${d.getPowerWatts()}W)</span></span>
        </div>
      </div>`;
  }

  const childrenHtml = node.children.map((c) => renderCompositeNode(c)).join('');
  return `
    <div class="tree-node">
      <div class="tree-row">
        <span>📁 <strong>${escapeHtml(node.name)}</strong> <span class="badge">${node.type}</span> <span class="muted">${node.getPowerWatts()}W</span></span>
        <div>
          <button class="btn btn-sm btn-accent" data-action="group-on" data-id="${node.id}">All ON</button>
          <button class="btn btn-sm btn-danger" data-action="group-off" data-id="${node.id}">All OFF</button>
        </div>
      </div>
      ${childrenHtml}
    </div>`;
}

function renderRoomsAndScenesTab() {
  const home = facade.getActiveHome();
  const compositeNodes = [
    home.root,
    ...home.root.getSubgroupsByType('Floor'),
    ...home.root.getSubgroupsByType('Room'),
  ];

  document.getElementById('parentGroupSelect').innerHTML = compositeNodes
    .map((n) => `<option value="${n.id}">${escapeHtml(n.name)} (${n.type})</option>`)
    .join('');

  document.getElementById('compositeTree').innerHTML = renderCompositeNode(home.root);

  document.getElementById('scenesList').innerHTML = home.scenes
    .map(
      (s) => `
      <div class="list-item">
        <div>
          <strong>${escapeHtml(s.sceneName)}</strong>
          <div class="muted">${escapeHtml(s.description)} (${s.commands.length} actions)</div>
        </div>
        <button class="btn btn-sm btn-primary" data-action="run-scene" data-id="${s.sceneId}">Activate</button>
      </div>`
    )
    .join('');

  const devices = home.root.getDevices();
  document.getElementById('sceneDevicesCheckboxes').innerHTML = devices
    .map(
      (d) => `
      <label class="checkbox-item">
        <input type="checkbox" name="sceneDevice" value="${d.id}" />
        <span>${escapeHtml(d.name)}</span>
      </label>`
    )
    .join('');
}

function renderRulesTab() {
  const home = facade.getActiveHome();
  const targets = [
    ...home.root.getDevices().map((d) => ({ id: d.id, label: `${d.name} (Device)` })),
    ...home.root.getSubgroupsByType('Room').map((r) => ({ id: r.id, label: `${r.name} (Room)` })),
  ];

  document.getElementById('ruleTarget').innerHTML = targets
    .map((t) => `<option value="${t.id}">${escapeHtml(t.label)}</option>`)
    .join('');

  document.getElementById('rulesList').innerHTML = home.rules.length
    ? home.rules
        .map(
          (r) => `
          <div class="list-item">
            <div>
              <strong>${escapeHtml(r.name)}</strong>
              <span class="badge ${r.enabled ? 'badge-ok' : 'badge-warn'}">${r.enabled ? 'Enabled' : 'Disabled'}</span>
              <div class="muted">${escapeHtml(r.describe())}</div>
            </div>
            <button class="btn btn-sm btn-secondary" data-action="toggle-rule" data-id="${r.id}">
              ${r.enabled ? 'Disable' : 'Enable'}
            </button>
          </div>`
        )
        .join('')
    : '<p class="muted">No rules configured in this home.</p>';

  document.getElementById('ruleHistoryList').innerHTML = facade.ruleHistory.length
    ? facade.ruleHistory
        .map(
          (h) => `
          <div class="list-item">
            <div>
              <strong>${escapeHtml(h.ruleName)}</strong>
              <div class="muted">${escapeHtml(h.reason)} → ${escapeHtml(h.action)}</div>
            </div>
            <span class="muted">${h.time}</span>
          </div>`
        )
        .join('')
    : '<p class="muted">Trigger a sensor threshold, fault, or schedule time to record history.</p>';
}

function renderMonitoringTab() {
  const home = facade.getActiveHome();
  const sensors = home.root.getDevices().filter((d) => d.category === DeviceCategory.SENSOR);

  document.getElementById('sensorSimulatorList').innerHTML = sensors.length
    ? sensors
        .map((s) => {
          const tel = s.getTelemetry();
          return `
            <div class="list-item">
              <div style="flex:1;">
                <strong>${escapeHtml(s.name)}</strong>
                <div class="muted">Reading: ${tel.temperature}°C | Humidity: ${tel.humidity}%</div>
                <input type="range" min="15" max="40" value="${tel.temperature}"
                  data-action="setting" data-id="${s.id}" data-key="temperature" style="width:100%;margin-top:6px;" />
              </div>
              <button class="btn btn-sm btn-danger" data-action="sim-critical-fault" data-id="${s.id}">Trigger Fault</button>
            </div>`;
        })
        .join('')
    : '<p class="muted">No sensor devices registered in this home.</p>';

  const users = facade.accessManager.getUsersForHome(facade.activeHomeId);
  document.getElementById('subscriptionToggles').innerHTML = users
    .map(
      (u) => `
      <div class="list-item">
        <span>${escapeHtml(u.name)} <span class="badge">${u.role}</span></span>
        <button class="btn btn-sm ${u.subscribedToAlerts ? 'btn-accent' : 'btn-secondary'}"
          data-action="toggle-sub" data-id="${u.id}" data-next="${!u.subscribedToAlerts}">
          ${u.subscribedToAlerts ? 'Subscribed ✓' : 'Subscribe'}
        </button>
      </div>`
    )
    .join('');

  document.getElementById('alertsList').innerHTML = facade.alerts.length
    ? facade.alerts
        .slice(0, 15)
        .map((a) => {
          const badgeCls =
            a.urgency === 'Critical'
              ? 'badge-danger'
              : a.urgency === 'Warning'
                ? 'badge-warn'
                : 'badge-ok';
          return `
            <div class="list-item">
              <div>
                <span class="badge ${badgeCls}">${a.urgency}</span>
                <strong>${escapeHtml(a.message)}</strong>
                <div class="muted">Handled by: ${escapeHtml(a.handledBy)} → Routed to: ${escapeHtml(a.routedTo.join(', '))}</div>
              </div>
              <span class="muted">${a.timestamp}</span>
            </div>`;
        })
        .join('')
    : '<p class="muted">No alerts yet. Adjust a sensor above 28°C or simulate a fault.</p>';

  document.getElementById('userInboxList').innerHTML = facade.userNotifications.length
    ? facade.userNotifications
        .slice(0, 12)
        .map(
          (n) => `
          <div class="list-item">
            <span><strong>${escapeHtml(n.recipient)}</strong>: ${escapeHtml(n.message)}</span>
            <span class="muted">${n.time}</span>
          </div>`
        )
        .join('')
    : '<p class="muted">No notifications delivered yet.</p>';
}

function renderEnergyTab() {
  const comparison = facade.getEnergyComparison();
  const maxKwh = Math.max(...comparison.map((c) => c.dailyKwh), 1);

  document.getElementById('policySelectorCards').innerHTML = comparison
    .map(
      (p) => `
      <div class="policy-card ${p.isActive ? 'active' : ''}" data-action="switch-policy" data-policy="${p.name}">
        <div class="card-header">
          <strong>${p.name} Policy</strong>
          <span class="badge ${p.isActive ? 'badge-ok' : ''}">${p.isActive ? 'ACTIVE' : 'Select'}</span>
        </div>
        <p class="muted">${escapeHtml(p.description)}</p>
        <div class="mt-8"><strong>${p.dailyKwh} kWh / day</strong> • Save ${p.savingsPct}%</div>
      </div>`
    )
    .join('');

  document.getElementById('energyComparisonTable').innerHTML = `
    <table class="comparison-table">
      <thead>
        <tr>
          <th>Policy</th>
          <th>Daily Consumption</th>
          <th>Daily Savings vs Comfort</th>
          <th>Est. Daily Cost</th>
          <th>Visual Load</th>
        </tr>
      </thead>
      <tbody>
        ${comparison
          .map((p) => {
            const pctWidth = Math.round((p.dailyKwh / maxKwh) * 100);
            return `
              <tr>
                <td><strong>${p.name}</strong> ${p.isActive ? '<span class="badge badge-ok">Active</span>' : ''}</td>
                <td>${p.dailyKwh} kWh</td>
                <td>${p.savedKwh} kWh (${p.savingsPct}%)</td>
                <td>$${p.dailyCost.toFixed(2)}</td>
                <td style="width:180px;">
                  <div class="bar-track"><div class="bar-fill" style="width:${pctWidth}%"></div></div>
                </td>
              </tr>`;
          })
          .join('')}
      </tbody>
    </table>`;
}

function renderUsersAndPatternsTab() {
  const home = facade.getActiveHome();
  const rooms = home.root.getSubgroupsByType('Room');
  document.getElementById('guestRoomCheckboxes').innerHTML = rooms
    .map(
      (r) => `
      <label class="checkbox-item">
        <input type="checkbox" name="guestRoom" value="${r.id}" />
        <span>${escapeHtml(r.name)}</span>
      </label>`
    )
    .join('');

  const users = facade.accessManager.getUsersForHome(facade.activeHomeId);
  document.getElementById('usersList').innerHTML = users
    .map((u) => {
      const guestScope =
        u.role === 'Guest'
          ? `Allowed rooms: ${u.allowedRoomIds.size ? Array.from(u.allowedRoomIds).join(', ') : 'None'}`
          : 'Full room & device access';
      return `
        <div class="list-item">
          <div>
            <strong>${escapeHtml(u.name)}</strong> <span class="badge">${u.role}</span>
            <div class="muted">${escapeHtml(u.email)} • ${escapeHtml(guestScope)}</div>
          </div>
          ${
            u.id !== facade.activeUserId
              ? `<button class="btn btn-sm btn-secondary" data-action="switch-user" data-id="${u.id}">Switch To</button>`
              : '<span class="badge badge-ok">Current</span>'
          }
        </div>`;
    })
    .join('');

  document.getElementById('patternsSummaryList').innerHTML = PATTERN_CATALOG.map(
    (p) => `
      <div class="list-item" style="flex-direction:column;align-items:flex-start;">
        <strong>${escapeHtml(p.name)}</strong>
        <div class="muted"><strong>Classes:</strong> ${escapeHtml(p.classes)}</div>
        <div class="muted">${escapeHtml(p.role)}</div>
      </div>`
  ).join('');
}

function renderAll() {
  renderHeaderAndKpis();
  renderDevicesTab();
  renderRoomsAndScenesTab();
  renderRulesTab();
  renderMonitoringTab();
  renderEnergyTab();
  renderUsersAndPatternsTab();
}

// ============================================================================
// Event Wiring
// ============================================================================

document.querySelectorAll('.tab').forEach((btn) => {
  btn.addEventListener('click', () => {
    activeTab = btn.dataset.tab;
    document.querySelectorAll('.tab').forEach((t) => t.classList.remove('active'));
    document.querySelectorAll('.tab-panel').forEach((p) => p.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById(`tab-${activeTab}`).classList.add('active');
  });
});

document.getElementById('homeSelect').addEventListener('change', (e) => {
  safeAction(() => facade.switchHome(e.target.value));
});

document.getElementById('userSelect').addEventListener('change', (e) => {
  safeAction(() => {
    facade.switchUser(e.target.value);
    const u = facade.getActiveUser();
    showToast(`Switched active user to ${u.name} (${u.role})`);
  });
});

document.getElementById('undoBtn').addEventListener('click', () => {
  safeAction(() => {
    const undone = facade.undoLastAction();
    showToast(undone ? `Undid: ${undone.label}` : 'Nothing to undo.');
  });
});

document.getElementById('runDemoBtn').addEventListener('click', () => {
  safeAction(() => {
    const trace = facade.runPatternDemoScenario();
    document.getElementById('demoTraceSteps').innerHTML = trace
      .map((line) => `<div class="list-item">${escapeHtml(line)}</div>`)
      .join('');
    document.getElementById('demoModal').classList.remove('hidden');
  });
});

document.getElementById('closeDemoModal').addEventListener('click', () => {
  document.getElementById('demoModal').classList.add('hidden');
});

document.getElementById('addDeviceForm').addEventListener('submit', (e) => {
  e.preventDefault();
  safeAction(() => {
    const name = document.getElementById('devName').value.trim();
    const vendor = document.getElementById('devVendor').value;
    const category = document.getElementById('devCategory').value;
    const roomId = document.getElementById('devRoom').value;
    facade.registerDevice({ name, vendor, category, roomId });
    document.getElementById('devName').value = '';
    showToast(`Registered ${vendor} ${category}: ${name}`);
  });
});

document.getElementById('addGroupForm').addEventListener('submit', (e) => {
  e.preventDefault();
  safeAction(() => {
    const parentId = document.getElementById('parentGroupSelect').value;
    const type = document.getElementById('newGroupType').value;
    const name = document.getElementById('newGroupName').value.trim();
    facade.createRoomOrGroup({ parentId, name, type });
    document.getElementById('newGroupName').value = '';
    showToast(`Added ${type}: ${name}`);
  });
});

document.getElementById('addSceneForm').addEventListener('submit', (e) => {
  e.preventDefault();
  safeAction(() => {
    const name = document.getElementById('sceneName').value.trim();
    const turnOn = document.getElementById('sceneAction').value === 'on';
    const checked = Array.from(document.querySelectorAll('input[name="sceneDevice"]:checked')).map(
      (cb) => cb.value
    );
    if (!checked.length) throw new Error('Select at least one device for the scene.');
    facade.createCustomScene({
      name,
      description: `Custom scene (${turnOn ? 'ON' : 'OFF'} ${checked.length} devices)`,
      deviceIds: checked,
      turnOn,
    });
    document.getElementById('sceneName').value = '';
    showToast(`Scene "${name}" created.`);
  });
});

document.getElementById('addRuleForm').addEventListener('submit', (e) => {
  e.preventDefault();
  safeAction(() => {
    const name = document.getElementById('ruleName').value.trim();
    const triggerType = document.getElementById('ruleTrigger').value;
    const thresholdRaw = document.getElementById('ruleThreshold').value;
    const targetId = document.getElementById('ruleTarget').value;
    const actionType = document.getElementById('ruleAction').value;
    facade.createAutomationRule({
      name,
      triggerType,
      threshold: Number(thresholdRaw) || 28,
      scheduleTime: thresholdRaw,
      targetId,
      actionType,
      actionValue: actionType === 'run_scene' ? 'Good Night' : null,
    });
    document.getElementById('ruleName').value = '';
    showToast(`Automation rule "${name}" built and enabled.`);
  });
});

document.getElementById('simTimeBtn').addEventListener('click', () => {
  safeAction(() => {
    const hhmm = document.getElementById('simTimeInput').value;
    const matched = facade.simulateScheduleTick(hhmm);
    showToast(
      matched.length
        ? `Triggered ${matched.length} scheduled rule(s) at ${hhmm}!`
        : `No enabled rules scheduled for ${hhmm}.`
    );
  });
});

document.getElementById('addUserForm').addEventListener('submit', (e) => {
  e.preventDefault();
  safeAction(() => {
    const name = document.getElementById('newUserName').value.trim();
    const email = document.getElementById('newUserEmail').value.trim();
    const role = document.getElementById('newUserRole').value;
    const allowedRoomIds = Array.from(
      document.querySelectorAll('input[name="guestRoom"]:checked')
    ).map((cb) => cb.value);
    facade.registerUserInActiveHome({ name, email, role, allowedRoomIds });
    document.getElementById('newUserName').value = '';
    document.getElementById('newUserEmail').value = '';
    showToast(`Registered ${name} as ${role}.`);
  });
});

document.getElementById('addHomeForm').addEventListener('submit', (e) => {
  e.preventDefault();
  safeAction(() => {
    const name = document.getElementById('newHomeName').value.trim();
    facade.createHome(name);
    document.getElementById('newHomeName').value = '';
    showToast(`Created and switched to home "${name}".`);
  });
});

// Delegated dynamic click & input handlers
document.body.addEventListener('click', (e) => {
  const el = e.target.closest('[data-action]');
  if (!el) return;
  const action = el.dataset.action;
  const id = el.dataset.id;

  if (action === 'toggle-power') {
    safeAction(() => facade.toggleDevicePower(id, el.dataset.next === 'true'));
  } else if (action === 'toggle-conn') {
    safeAction(() => facade.toggleDeviceConnection(id));
  } else if (action === 'cycle-fault') {
    safeAction(() => {
      const dev = facade.getActiveHome().root.getDevices().find((d) => d.id === id);
      const order = [FaultStatus.OK, FaultStatus.WARNING, FaultStatus.FAULT];
      const next = order[(order.indexOf(dev.faultStatus) + 1) % order.length];
      facade.simulateDeviceFault(id, next);
      showToast(`${dev.name} fault status → ${next}`);
    });
  } else if (action === 'sim-critical-fault') {
    safeAction(() => {
      facade.simulateDeviceFault(id, FaultStatus.FAULT);
      showToast('Simulated Critical Fault & escalated via Chain of Responsibility!');
    });
  } else if (action === 'group-on' || action === 'group-off') {
    safeAction(() => facade.operateCompositeGroup(id, action === 'group-on'));
  } else if (action === 'run-scene') {
    safeAction(() => {
      const scene = facade.runScene(id);
      showToast(`Activated Scene: ${scene.sceneName}`);
    });
  } else if (action === 'toggle-rule') {
    safeAction(() => facade.toggleRule(id));
  } else if (action === 'toggle-sub') {
    safeAction(() => facade.setUserSubscription(id, el.dataset.next === 'true'));
  } else if (action === 'switch-policy') {
    safeAction(() => {
      facade.switchEnergyPolicy(el.dataset.policy);
      showToast(`Switched Energy Policy to ${el.dataset.policy}`);
    });
  } else if (action === 'switch-user') {
    safeAction(() => facade.switchUser(id));
  }
});

document.body.addEventListener('change', (e) => {
  const el = e.target.closest('[data-action="setting"]');
  if (!el) return;
  safeAction(() => facade.updateDeviceSetting(el.dataset.id, el.dataset.key, el.value));
});

// Initial render
renderAll();
