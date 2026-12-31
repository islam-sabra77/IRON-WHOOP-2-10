# The iPhone app

IRON's own screens (`index.html`, `js/`, `css/`) run inside the app, not a website in a frame. `build-web.mjs` copies them in, with the fonts, and Capacitor puts them in the Xcode project. `ios/App/Iron/` is the native part:

| File | What it does |
| --- | --- |
| `IronPlugin.swift` | Every call the screens can make to the phone. The other side is `js/00-native.js`. |
| `IronAlerts.swift` | Rest-timer alerts and reminders, set on the phone. They work offline and never touch the server. |
| `IronPasskey.swift` | Face ID passkeys, the same ones trainiron.com uses. |
| `IronScanner.swift` | Food barcode scanning. |
| `../Shared/` | The live timer: IRON's screens sleep while another app is open, so the phone keeps its own copy. `IronLive.swift` shows it in the Dynamic Island and on the lock screen and runs its buttons; `IronBell.swift` is its sound. The other side is `js/48-live.js`. |
| `../IronWidgets/` | What the live timer and the widgets look like (a second target, `com.trainiron.app.widgets`). |
| `IronViewController.swift` | The window, and coach invite links that open the app (SwiftUI hands them to `App.swift`; one that starts the app also reaches `AppDelegate.swift`). |

### What the live timer can and can't do

Read in Apple's documentation, December 31, 2026.

- While IRON sleeps nothing can change the view, except iOS drawing it once more after its "stale date": measured by others and in our runs up to about two minutes late. So the view only holds what stays true by itself: at the end of a rest it reads 0:00 with the next set beside it, and turns into "Your turn." when iOS gets to it. Intervals count the total time left, with an alert for each phase. Changing at the exact second needs a push from a server.
- It starts only from IRON on screen or from one of its buttons, stays up to 8 hours, and then up to 4 more on the lock screen.
- Its buttons need iOS 17, and on a locked phone they wait for Face ID.
- If iOS can't draw a change in time, it keeps the old view under a spinner. Seen on overloaded test Macs only; on a real iPhone the limits are time and 30 MB of memory, so keep `IronWidgets` light: no pictures, no libraries.
- An alarm that rings makes the simulator's own Home Screen crash (Apple's fault, only in the iOS 26 simulator). The tests check that the alarm is set for the right moment and taken back; hearing it needs a real iPhone. iOS 26.0 plays Apple's sound instead of IRON's.
- One sound per rest: IRON's own on an alert (`make-sound.py`), or Apple's alarm on iOS 26 and later (rings in Silent mode and Focus until it is stopped), or none.
- Widgets show what IRON last wrote. A recovery score shows only on its own day.

A change to IRON's screens reaches iPhone users only in a new App Store version. The server functions are shared, so keep them working for older app versions.

## Tests

- `tests/e2e/native.spec.mjs`: the app's screens with a stand-in for the phone.
- `.github/workflows/widgets.yml`: the live timer and the widgets on a simulated iPhone, outside IRON.
- `.github/workflows/iphone.yml`: builds the app and uses it on a simulated iPhone, which must end with IRON's two pictures in its Photos. The pictures are in the run's `iphone-pictures` file.
- Only on a real iPhone: Face ID passkeys, the camera and barcode scanner, haptics, sound with the phone locked, and signing in to WHOOP.

## Builds for TestFlight and the App Store (Codemagic)

The workflows in `codemagic.yaml` start by hand. "3. Full tests" runs what GitHub runs (`mobile/test/full-test.sh`) for when GitHub has no machine free; it sends nothing to Apple.

1. In Codemagic, add the IRON app from GitHub and choose `codemagic.yaml`.
2. Team settings, Code signing identities, iOS certificates: generate an **Apple Distribution** certificate.
3. **Can't be undone:** run "1. One-time setup". It registers the app ID `com.trainiron.app`.
4. Code signing identities, iOS provisioning profiles: fetch "IRON App Store".
5. **Can't be undone:** in App Store Connect, create the app with that ID. The SKU can't be changed later; the name can.
6. Run "2. Test build for TestFlight".

### Once, before the first build with widgets

1. At developer.apple.com, Certificates, Identifiers & Profiles, Identifiers: add the App Group `group.com.trainiron.app`. **Treat as permanent.**
2. Add the App ID `com.trainiron.app.widgets` (explicit) with App Groups on, and assign that group. **Can't be undone** after the first upload.
3. Edit `com.trainiron.app`: turn on App Groups (same group) and Time Sensitive Notifications.
4. In Codemagic run "4. One-time: signing for the widgets", fetch the two new profiles, and remove the old "IRON App Store" profile there. Step 3 makes it invalid.

## The link between trainiron.com and the app

Passkeys and coach links need `/.well-known/apple-app-site-association` (in this repository, with IRON's Apple Team ID) live on trainiron.com. Until the web release that carries it, the app works, but passkeys fail.

## Apple's rules that shape the app

Read December 28, 2026, in the App Review Guidelines.

- **5.1.1(v), sign-up:** people must be able to use an app without an account unless its main features need one. IRON trains fine without one, so requiring it is a likely rejection. `NAPP.guests` in `js/00-native.js` adds "Continue without an account" (on, iPhone app only).
- **2.1(a), unfinished parts:** submissions must be final, with no placeholder content. "Coming soon" is a likely rejection. `NAPP.hideSoon` leaves it out (on, iPhone app only).
- **3.1.1 and 3.1.3(b), paid features:** anything unlocked in the app has to be sold through Apple's in-app purchase. Don't mention a paid plan in the app until that exists.
- **5.1.2(i), AI:** say what goes to a third-party AI and get permission first (`js/40-ai-permission.js`).
- **5.1.1(v), deletion:** Settings, Account, Delete my account.
- **4.2, more than a website:** the native parts above. Widgets and a live timer are on `claude/widgets`: IRON does something outside its own screens that no website can.
- **2.1, the reviewer:** needs a working username and password. The Body page has sample data for anyone without a WHOOP.
