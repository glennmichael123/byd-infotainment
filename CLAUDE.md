# BYD infotainment cockpit

A simple 3D cockpit app for a BYD Sealion 6 DM-i. The five screens in `web-ui` are built and run in a browser with a simulator. The Android app is not started.

## Where to start

1. Read [issue 1, the build plan](https://github.com/glennmichael123/byd-infotainment/issues/1). It lists every issue in order.
2. Work through the issues in that order. Before starting one, check that everything under its "Needs first" line is done.
3. On the Mac, stay with issues labelled `works on Mac`. The Android app is not run there. Issues labelled `needs the car` can only be finished in the car.
4. Read [docs/research.md](docs/research.md) before touching car data, cameras or blind spots. It says what is known and what is only a guess.
5. The mockup in [design/mockup](design/mockup) is the approved look. Match it, except the paint: the mockup is white and the app is Harbour Grey. The README says how to run it.

Don't start the Android app until issue 2 is answered in the car. It decides whether the app can be installed at all.

## Commands

Run these in `web-ui`: `npm run dev`, `npm test`, `npm run test:screens`, `npm run lint`, `npm run typecheck`, `npm run build`, `npm run size`. Run lint before every commit. The owner doesn't want other automatic checks. Run a test only when it helps with the change at hand, and look at the page after changing the look.

## Rules

- Exactly the five screens in the mockup. Blind spots are left out of the first version and come back later. Keep it simple, and ask before adding anything. Issue 77 lists what was left out on purpose.
- A normal app only: no root, no firmware changes, no Google Play Services.
- Only read from the car. Never control it.
- Unknown is never shown as clear. If the car doesn't share a value, the screen says so.
- Nothing heavy, and nothing that runs in the background all the time.
- Fill only the area above BYD's bottom buttons. Never cover them. No home button of our own.
- One battery gauge: the plain average of battery and fuel percent. No separate fuel gauge. No km normally: a tap on the battery shows the battery km and the fuel km for 5 seconds.
- No CPU or memory readout on the screens. It was removed on purpose.
- The gear strip shows while the brake is pressed at 2 km/h or lower, and follows the real shifter. For show only, never a control.
- This is not a safety system. Testing never distracts the driver.
- The repo is public. Never commit keys, the VIN, plate numbers, locations or other personal details.

## Commits

- Don't add Claude as a co-author, and don't add any other line crediting Claude.
