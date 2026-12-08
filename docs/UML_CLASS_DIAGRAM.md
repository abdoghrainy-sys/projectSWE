# UML Class Diagram — Smart Home Automation & Energy Management

> You can preview this Mermaid diagram directly in VS Code (with Markdown Preview Mermaid Support), GitHub, or copy it into https://mermaid.live to export as PNG/PDF for your submission.

```mermaid
classDiagram
    direction TB

    %% ===== FACADE & ACCESS CONTROL =====
    class SmartHomeFacade {
        -accessManager: HouseholdAccessManager
        -homes: Map
        -invoker: CommandInvoker
        -telemetrySubject: TelemetrySubject
        -alertChain: AlertHandler
        +switchHome(homeId)
        +switchUser(userId)
        +registerDevice(dto) SmartDevice
        +operateCompositeGroup(id, turnOn)
        +runScene(sceneId)
        +createAutomationRule(dto) AutomationRule
        +switchEnergyPolicy(name)
        +runPatternDemoScenario()
    }

    class HouseholdAccessManager {
        -homeMemberships: Map
        +assignUserToHome(homeId, user)
        +getUsersForHome(homeId) User[]
    }

    class User {
        +id: String
        +name: String
        +role: Owner|Member|Guest
        +allowedRoomIds: Set
        +canControlDevice(deviceId, roomId) bool
    }

    SmartHomeFacade --> HouseholdAccessManager
    HouseholdAccessManager "1" *-- "*" User

    %% ===== ABSTRACT FACTORY & ADAPTER =====
    class SmartVendorFactory {
        <<interface>>
        +createLightingDevice() SmartDevice
        +createClimateDevice() SmartDevice
        +createPowerDevice() SmartDevice
        +createSensorDevice() SmartDevice
    }
    class LuminaVendorFactory
    class AeroTechVendorFactory
    SmartVendorFactory <|.. LuminaVendorFactory
    SmartVendorFactory <|.. AeroTechVendorFactory

    class SmartDevice {
        <<abstract>>
        +id: String
        +name: String
        +vendor: String
        +category: String
        +connectionStatus: String
        +faultStatus: String
        +turnOn()*
        +turnOff()*
        +getPowerWatts()*
        +getTelemetry()*
    }
    class LuminaLightAdapter { -adaptee: LuminaBulbSDK }
    class LuminaPlugAdapter { -adaptee: LuminaPlugSDK }
    class AeroClimateAdapter { -adaptee: AeroThermostatAPI }
    class AeroSensorAdapter { -adaptee: AeroSensorAPI }

    SmartDevice <|-- LuminaLightAdapter
    SmartDevice <|-- LuminaPlugAdapter
    SmartDevice <|-- AeroClimateAdapter
    SmartDevice <|-- AeroSensorAdapter
    LuminaVendorFactory ..> LuminaLightAdapter : creates
    AeroTechVendorFactory ..> AeroClimateAdapter : creates
    SmartHomeFacade ..> SmartVendorFactory

    %% ===== COMPOSITE =====
    class HomeComponent {
        <<abstract>>
        +id: String
        +name: String
        +turnOn()*
        +turnOff()*
        +getPowerWatts()*
        +getDevices()*
    }
    class DeviceLeaf {
        -device: SmartDevice
    }
    class HomeGroupComposite {
        -children: HomeComponent[]
        +add(component)
    }

    HomeComponent <|-- DeviceLeaf
    HomeComponent <|-- HomeGroupComposite
    HomeGroupComposite o-- HomeComponent
    DeviceLeaf --> SmartDevice
    SmartHomeFacade --> HomeGroupComposite

    %% ===== COMMAND =====
    class CommandInvoker {
        -history: Command[]
        +executeCommand(cmd)
        +undoLast()
    }
    class Command {
        <<abstract>>
        +execute()*
        +undo()*
    }
    class TurnOnCommand
    class TurnOffCommand
    class UpdateSettingCommand
    class SceneMacroCommand {
        -commands: Command[]
    }

    Command <|-- TurnOnCommand
    Command <|-- TurnOffCommand
    Command <|-- UpdateSettingCommand
    Command <|-- SceneMacroCommand
    SceneMacroCommand o-- Command
    CommandInvoker o-- Command
    TurnOnCommand --> HomeComponent
    SmartHomeFacade --> CommandInvoker

    %% ===== BUILDER =====
    class AutomationRuleBuilder {
        +withName(name)
        +whenTemperatureAbove(c)
        +onSchedule(hhmm)
        +targeting(id, label)
        +thenExecute(action)
        +build() AutomationRule
    }
    class AutomationRule {
        +name: String
        +triggerType: String
        +threshold: Number
        +enabled: bool
    }
    AutomationRuleBuilder ..> AutomationRule : builds
    SmartHomeFacade ..> AutomationRuleBuilder

    %% ===== OBSERVER =====
    class TelemetrySubject {
        -observers: Map
        +subscribe(obs)
        +unsubscribe(id)
        +notify(event)
    }
    class EventObserver {
        <<abstract>>
        +update(event)*
    }
    class UserNotificationObserver
    class AlertEscalationObserver
    class RuleEvaluatorObserver

    TelemetrySubject o-- EventObserver
    EventObserver <|-- UserNotificationObserver
    EventObserver <|-- AlertEscalationObserver
    EventObserver <|-- RuleEvaluatorObserver
    SmartHomeFacade --> TelemetrySubject

    %% ===== CHAIN OF RESPONSIBILITY =====
    class AlertHandler {
        <<abstract>>
        -nextHandler: AlertHandler
        +setNext(handler)
        +handle(alert)
    }
    class InfoAlertHandler
    class WarningAlertHandler
    class CriticalAlertHandler

    AlertHandler <|-- InfoAlertHandler
    AlertHandler <|-- WarningAlertHandler
    AlertHandler <|-- CriticalAlertHandler
    AlertHandler --> AlertHandler : nextHandler
    AlertEscalationObserver --> AlertHandler

    %% ===== STRATEGY =====
    class EnergyPolicyContext {
        -strategy: EnergyPolicyStrategy
        +setStrategy(strategy)
        +comparePolicies(devices)
    }
    class EnergyPolicyStrategy {
        <<interface>>
        +getName()
        +getMultiplier()
        +applyToDevices(devices)
    }
    class ComfortPolicy
    class EcoPolicy
    class AwayPolicy

    EnergyPolicyContext o-- EnergyPolicyStrategy
    EnergyPolicyStrategy <|.. ComfortPolicy
    EnergyPolicyStrategy <|.. EcoPolicy
    EnergyPolicyStrategy <|.. AwayPolicy
    SmartHomeFacade --> EnergyPolicyContext
```
