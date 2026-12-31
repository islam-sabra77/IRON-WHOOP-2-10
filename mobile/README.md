# The iPhone app

IRON's own screens (`index.html`, `js/`, `css/`) run inside the app, not a website in a frame. `build-web.mjs` copies them in, with the fonts, and Capacitor puts them in the Xcode project. `ios/App/Iron/` is the native part:

| File | What it does |
| --- | --- |
| `IronPlugin.swift` | Every call the screens can make to the phone. The other side is `js/00-native.js`. |
| `IronAlerts.swift` | Rest-timer alerts and reminders, set on the phone. They work offline and never touch the server. |
| `IronPasskey.swift` | Face ID passkeys, the same ones trainiron.com uses. |
| `IronScanner.swift` | Food barcode scanning. |
| `IronViewController.swift` | The window, and coach invite links that open the app (SwiftUI hands them to `App.swift`; one that starts the app also reaches `AppDelegate.swift`). |

A change to IRON's screens reaches iPhone users only in a new App Store version. The server functions are shared, so keep them working for older app versions.

## Tests

- `tests/e2e/native.spec.mjs`: the app's screens with a stand-in for the phone.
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

## The link between trainiron.com and the app

Passkeys and coach links need `/.well-known/apple-app-site-association` (in this repository, with IRON's Apple Team ID) live on trainiron.com. Until the web release that carries it, the app works, but passkeys fail.

## Apple's rules that shape the app

Read December 28, 2026, in the App Review Guidelines.

- **5.1.1(v), sign-up:** people must be able to use an app without an account unless its main features need one. IRON trains fine without one, so requiring it is a likely rejection. `NAPP.guests` in `js/00-native.js` adds "Continue without an account" (on, iPhone app only).
- **2.1(a), unfinished parts:** submissions must be final, with no placeholder content. "Coming soon" is a likely rejection. `NAPP.hideSoon` leaves it out (on, iPhone app only).
- **3.1.1 and 3.1.3(b), paid features:** anything unlocked in the app has to be sold through Apple's in-app purchase. Don't mention a paid plan in the app until that exists.
- **5.1.2(i), AI:** say what goes to a third-party AI and get permission first (`js/40-ai-permission.js`).
- **5.1.1(v), deletion:** Settings, Account, Delete my account.
- **4.2, more than a website:** the native parts above. A Home Screen widget comes next.
- **2.1, the reviewer:** needs a working username and password. The Body page has sample data for anyone without a WHOOP.
