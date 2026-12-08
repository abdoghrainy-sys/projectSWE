# Smart Home Automation & Energy Management System — Design Documentation

## 1. GoF Design Patterns Matrix (7 Required + 2 Bonus)

| # | Pattern (Category) | Design Problem | Participating Classes | Usage Scenario | Benefit / Trade-off |
|---|---|---|---|---|---|
| 1 | **Abstract Factory** *(Creational)* | Creating families of simulated devices across multiple vendors (`LuminaHome`, `AeroTech`) without coupling business logic to vendor SDK classes. | `SmartVendorFactory`, `LuminaVendorFactory`, `AeroTechVendorFactory`, `LuminaBulbSDK`, `AeroThermostatAPI`, `SmartDevice` | User selects a vendor & category in the Device Catalog form; `getVendorFactory(vendor)` instantiates the matching vendor device wrapped in its Adapter. | **Benefit:** Easy to add a new vendor (Open/Closed Principle). **Trade-off:** Extra factory classes per vendor. |
| 2 | **Builder** *(Creational)* | `AutomationRule` objects combine optional conditions, thresholds, schedules, targets, and actions. | `AutomationRuleBuilder`, `AutomationRule` | Creating rules like *"IF Temp > 28°C THEN Turn ON Living Inverter AC"* or *"Daily at 23:00 → Run Good Night"* via fluent methods and validation in `.build()`. | **Benefit:** Readable construction and validation before creating the rule. **Trade-off:** Slightly more boilerplate than a plain object. |
| 3 | **Adapter** *(Structural)* | Each vendor SDK exposes incompatible method names (`powerBulb`/`dimPercent` vs `setHVACActive`/`adjustTargetCelsius` vs `sampleEnvironment`). | `SmartDevice` (Target), `LuminaLightAdapter`, `LuminaPlugAdapter`, `AeroClimateAdapter`, `AeroSensorAdapter`, Vendor SDKs (Adaptees) | All subsystems (Composite, Command, Rules, Energy) call `device.turnOn()`, `device.getPowerWatts()`, `device.getTelemetry()` uniformly regardless of vendor. | **Benefit:** Keeps core system 100% vendor-agnostic. **Trade-off:** Small wrapper layer per vendor device type. |
| 4 | **Composite** *(Structural)* | Devices are organized into nested hierarchies (`Home → Floor → Room → Group → Device`) and users must operate a single device or an entire branch uniformly. | `HomeComponent`, `HomeGroupComposite`, `DeviceLeaf` | Clicking **All OFF** on `Ground Floor` or `Living Room` recursively turns off every nested room, subgroup, and device and sums `getPowerWatts()`. | **Benefit:** Uniform tree traversal and power aggregation. **Trade-off:** Leaf nodes cannot hold children. |
| 5 | **Command** *(Behavioral)* | Device actions and multi-device Scenes (`Good Night`, `Away`) must be logged, reusable, and reversible via Undo. | `Command`, `TurnOnCommand`, `TurnOffCommand`, `UpdateSettingCommand`, `SceneMacroCommand`, `CommandInvoker` | Clicking **Good Night** executes 6 commands atomically as a `SceneMacroCommand`; clicking **Undo** reverts every affected device in reverse order. | **Benefit:** Decouples UI buttons from receivers and provides clean Undo/Audit history. **Trade-off:** More command classes for distinct operations. |
| 6 | **Observer** *(Behavioral)* | Live sensor readings, connection drops, and faults must notify subscribed residents, the alert chain, and the rule engine dynamically. | `TelemetrySubject`, `EventObserver`, `UserNotificationObserver`, `AlertEscalationObserver`, `RuleEvaluatorObserver` | Moving a sensor slider above 28°C notifies all subscribed users (`Owner`/`Member`), evaluates automation rules, and feeds the alert pipeline. | **Benefit:** Loose coupling; users can subscribe/unsubscribe at runtime. **Trade-off:** Notification order is dynamic. |
| 7 | **Strategy** *(Behavioral)* | Residents switch energy-saving policies (`Comfort`, `Eco`, `Away`) at runtime and compare daily kWh consumption and savings. | `EnergyPolicyStrategy`, `ComfortPolicy`, `EcoPolicy`, `AwayPolicy`, `EnergyPolicyContext` | Selecting **Eco** swaps the strategy inside `EnergyPolicyContext`, adjusts brightness/thermostat targets, and recalculates daily kWh and savings %. | **Benefit:** Eliminates `if/else` policy branching and allows easy addition of new policies. **Trade-off:** Clients must understand strategy options. |
| 8 | **Chain of Responsibility** *(Behavioral — Bonus)* | Alerts vary by urgency (`Info`, `Warning`, `Critical`) and require escalating routing paths. | `Alert`, `AlertHandler`, `InfoAlertHandler`, `WarningAlertHandler`, `CriticalAlertHandler` | Triggering a device fault creates a `Critical` alert that passes through `Info → Warning → CriticalAlertHandler` and routes to Priority Banner + Household Owner + Emergency Log. | **Benefit:** Decouples alert sender from escalation rules. **Trade-off:** Must ensure chain ends cleanly without unhandled alerts. |
| 9 | **Facade** *(Structural — Bonus)* | The Web UI would otherwise depend directly on 8+ internal pattern subsystems and role-permission checks. | `SmartHomeFacade`, `HouseholdAccessManager`, and all pattern modules | Every UI action (`toggleDevicePower`, `runScene`, `switchEnergyPolicy`, `runPatternDemoScenario`) calls one method on `SmartHomeFacade`. | **Benefit:** Simplifies UI code and centralizes Guest/Member/Owner authorization checks. **Trade-off:** Facade can grow if not kept delegating cleanly. |

---

## 2. Runnable Scenario Covering All Patterns

### Option A: Inside the Web GUI
1. Start the server (`start.bat` or `node server.js`) and open `http://localhost:8080`.
2. Click the green **`▶ Run Patterns Demo`** button in the top-right header.
3. The live modal executes and displays all 9 patterns in sequence (`Abstract Factory + Adapter → Composite → Command + Undo → Builder → Observer + Chain of Responsibility → Strategy → Facade`).

### Option B: Command-Line Verification Script
Run:
```bash
node tests/verify_patterns.mjs
```
This runs assertions verifying user roles/guest restrictions and all 9 GoF design patterns end-to-end.
