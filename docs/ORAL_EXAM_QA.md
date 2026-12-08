# دليل المناقشة الشفوي والعملي (يوم الاثنين)

## أولاً: إزاي تعرض المشروع في 3 دقائق في الامتحان العملي؟
1. شغّل المشروع بـ `start.bat` (أو اكتب `node server.js` في التيرمينال وافتح `http://localhost:8080`).
2. ورّي الدكتور شاشة الويب وورّيه سريعاً إن التبديل لـ **Guest** (`Kareem Guest`) بيمنعه يتحكم في المطبخ، بينما **Owner** (`Omar Hassan`) يقدر يضيف أجهزة وبيوت ومستخدمين.
3. اضغط زرار **`▶ Run Patterns Demo`** في الهيدر فوق — ده هيشغّل سيناريو عملي يثبت الـ 9 باترنز قدام الدكتور في ثواني.
4. ورّيه كل Tab سريعا:
   - **Tab 1 (Devices):** سجل جهاز جديد واختر Vendor (`AeroTech` أو `LuminaHome`)، وجرّب تغيّر السطوع أو تفصل الاتصال (`Go Offline`) أو تعمل `Sim Fault`.
   - **Tab 2 (Rooms & Scenes):** اضغط `All OFF` على `Living Room` أو `Ground Floor` (Composite)، وبعدين شغّل Scene `Good Night` واضغط `↩ Undo` فوق.
   - **Tab 3 (Rules):** اعمل Rule جديد أو جرّب `Trigger Time` على `23:00` وشوف الـ Rule Execution History تحت.
   - **Tab 4 (Monitoring):** اسحب سلايدر درجة الحرارة لـ `33°C` أو اضغط `Trigger Fault` وشوف التنبيه اتصعّد لـ `CriticalAlertHandler`.
   - **Tab 5 (Energy):** بدّل بين `Comfort` و `Eco` و `Away` وورّيه جدول مقارنة الـ kWh والتوفير.

---

## ثانياً: أهم أسئلة الشفوي وإجاباتها المختصرة (بالعربي والمصطلحات الإنجليزي)

### 1. ليه استخدمت Abstract Factory مش Constructor عادي؟
- **الإجابة:** لأن عندنا أكتر من شركة مصنّعة (`LuminaHome` و `AeroTech`)، وكل شركة ليها عائلة أجهزة متوافقة معاها (لمبة، تكييف، فيشة، حساس). الـ `SmartVendorFactory` بتفصل كود إنشاء الأجهزة عن كود الـ UI والـ Facade، ولو جت شركة جديدة (`Vendor C`) هنعمل Factory جديد ليها من غير ما نعدّل في الكود القديم (**Open/Closed Principle**).

### 2. إيه الفرق بين الـ Adapter والـ Facade في مشروعك؟
- **Adapter (`LuminaLightAdapter`, `AeroClimateAdapter`):** بيحل مشكلة عدم توافق الواجهات؛ لأن SDK شركة `LuminaHome` مثلاً فيه دالة اسمها `powerBulb()` و `dimPercent()`، وشركة `AeroTech` عندها `setHVACActive()`، فالأدابتور بيوحّدهم كلهم تحت واجهة واحدة اسمها `SmartDevice`.
- **Facade (`SmartHomeFacade`):** بيجمع عدة Subsystems معقدة (إدارة المستخدمين + المصانع + شجرة الغرف + الأوامر + القواعد + التنبيهات + الطاقة) في واجهة واحدة بسيطة للـ GUI، وبيفرض فيها فحص الصلاحيات.

### 3. ليه استخدمت Composite في الغرف والأجهزة؟
- **الإجابة:** عشان نقدر نعامل **الجهاز الواحد** (`DeviceLeaf`) و**الغرفة أو الدور أو المجموعة** (`HomeGroupComposite`) بنفس الطريقة بالضبط من خلال `HomeComponent`. لما بدوس `All OFF` على الدور الأول، هو بينادي `turnOff()` بشكل Recursive على كل الغرف والأجهزة اللي جواه، ونفس الكلام في حساب الوات `getPowerWatts()`.

### 4. إيه فايدة Command Pattern في الـ Scenes؟
- **الإجابة:** الـ Command بيحوّل كل فعل (تشغيل، إطفاء، تعديل حرارة) لكلاس مستقل فيه `execute()` و `undo()`. ده خلانا نعمل `SceneMacroCommand` (زي `Good Night`) اللي بيشغّل قائمة أوامر بضغطة واحدة، وكمان نقدر نعمل **Undo** لأي أمر أو Scene عن طريق `CommandInvoker` ونحفظ سجل الأوامر (Audit Log).

### 5. ليه استخدمت Strategy في سياسات الطاقة مش `if/else`؟
- **الإجابة:** لأن سياسات الطاقة (`ComfortPolicy`, `EcoPolicy`, `AwayPolicy`) سلوكيات متغيرة وقت التشغيل (Runtime). لو حطينا `if/else` جوه كلاس الطاقة، كل ما نضيف سياسة جديدة هنضطر نعدل نفس الكلاس. بالـ **Strategy** بنبدّل الاستراتيجية داخل `EnergyPolicyContext.setStrategy()` بمرونة تامة ونقارن نتائجهم.

### 6. إيه دور Builder في قواعد الأتمتة (Automation Rules)؟
- **الإجابة:** قاعدة الأتمتة فيها تفاصيل كتير اختيارية (نوع الشرط: حرارة ولا كهرباء ولا وقت مجدول ولا عطل، قيمة الـ Threshold، الهدف، الفعل، التفعيل). `AutomationRuleBuilder` بيبني القاعدة خطوة بخطوة بطريقة مقروءة (`withName().whenTemperatureAbove().targeting().thenExecute().build()`) ويتأكد من صحة البيانات في `build()`.

### 7. إزاي شغال الـ Observer مع Chain of Responsibility؟
- **الإجابة:** لما حساس الحرارة يتغير أو يحصل عطل، `TelemetrySubject` بيبعت إشعار لكل الـ `EventObserver` المشتركين:
  1. `UserNotificationObserver`: يبعت رسالة للمستخدمين المشتركين فقط (يقدر المستخدم يعمل Subscribe/Unsubscribe).
  2. `RuleEvaluatorObserver`: يفحص لو الشرط اتحقق فيشغّل القاعدة.
  3. `AlertEscalationObserver`: يمرّر التنبيه على **سلسلة المسؤولية (`Chain of Responsibility`)** من `InfoAlertHandler → WarningAlertHandler → CriticalAlertHandler` عشان كل مستوى خطورة يتوجه للجهة المناسبة.
