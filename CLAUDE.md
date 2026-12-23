# BYD infotainment cockpit

A simple 3D cockpit app for a BYD Sealion 6 DM-i. The five screens in `web-ui` are built and run in a browser with a simulator. The Kotlin app in `android` shows them and reads the car through BYD's SDK by reflection. It has not been tried in the car.

## Where to start

1. Read [issue 1, the build plan](https://github.com/glennmichael123/byd-infotainment/issues/1). It lists every issue in order.
2. Work through the issues in that order. Before starting one, check that everything under its "Needs first" line is done.
3. On the Mac, stay with issues labelled `works on Mac`. The Android app can be looked at there in the `byd-cockpit` emulator, but without car data. Issues labelled `needs the car` can only be finished in the car.
4. Read [docs/research.md](docs/research.md) before touching car data, cameras or blind spots. It says what is known and what is only a guess.
5. The mockup in [design/mockup](design/mockup) is the approved look. Match it, except for the owner's later choices: the paint is Harbour Grey, not white; the battery sits at the top right and there is no clock; the driving view is a bit further away, without the gray road and the blue path; and the gear strip has the letter R at the top and D at the bottom instead of arrows; the tyre card has a tyre icon instead of the words "Tyres psi"; the parked car is seen from the front, not from behind; and P R N D and the battery are a bit smaller. The README says how to run it.

The owner chose to start the Android app before issue 2 was answered (22 December 2026). Issue 2 still decides whether the app can be installed in the car.

## Commands

Run these in `web-ui`: `npm run dev`, `npm test`, `npm run test:screens`, `npm run lint`, `npm run typecheck`, `npm run build`, `npm run size`. Run lint before every commit. The owner doesn't want other automatic checks. Run a test only when it helps with the change at hand, and look at the page after changing the look.

## Rules

- Exactly the five screens in the mockup. Blind spots are left out of the first version and come back later. Keep it simple, and ask before adding anything. Issue 77 lists what was left out on purpose.
- A normal app only: no root, no firmware changes, no Google Play Services.
- Only read from the car. Never control it.
- Unknown is never shown as clear. If the car doesn't share a value, the screen says so.
- Nothing heavy, and nothing that runs in the background all the time.
- Fill only the area above BYD's bottom buttons. Never cover them. No home button of our own.
- Shifting from P to D opens split screen by itself, with our app on the left and BYD's navigation on the right. It does this once after each P, so a split the driver closes stays closed. There is no button for it. If it can't be done, our app stays as it is.
- A soft, low chime of our own plays when the gear changes, in Tesla's style: up for D, down for R, three steps down for P. Never use Tesla's recording: the repo is public.
- The app must work in split screen beside BYD's navigation. Narrow windows (`narrow` in `web-ui/src/layout.ts`) have their own places for a few parts. Full screen stays as it is.
- One battery gauge: the plain average of battery and fuel percent. No separate fuel gauge. No km normally: a tap on the battery shows the battery km and the fuel km for 5 seconds.
- No CPU or memory readout on the screens. It was removed on purpose.
- The gear strip slides in below 15 km/h, and while parked with the brake pressed. It sits beside the speed, which moves over for it, with the acceleration line between them. It follows the real shifter: up for R, down for D. For show only, never a control.
- Below 7 km/h the car is shown from above, for parking. With the left or right signal on it stays on the road, because the driver is waiting to turn, unless a parking sensor reports something near.
- A thin line at the left edge beside the speed grows up while speeding up (black by day, white at night) and down in green while slowing down. It comes from how fast the speed changes.
- A padlock above the car shows unlocked or unknown, only in P. When the doors lock it snaps shut and then goes away, so no padlock in P means locked. On the Parked screen an open window lights up light red, with words at the top saying which. The car faces the front there, so an open boot shows only in the words. It has no word "Parked": the two pedals show instead, with the brake in blue and "Press and hold brake". While the brake is held in P the brake stays blue, the words go away and the gear strip comes in. After shifting from P to D the accelerator is the blue one, with "Press to drive" in the place of the speed, until the car first moves. For show only: never lock, unlock, open or close anything.
- Two small icons sit under the speed, or under the pedals while parked. In split screen they sit beside P R N D. The headlights are always there: faint gray when off, green for parking lights and low beam, blue for high beam. The driver's belt is red while it isn't fastened, and goes away once it is. A question mark means the car doesn't say. Never show unknown as off or fastened.
- The road is only lane lines on the plain background, by the owner's choice: two lanes, a broken line between them that moves with the speed, a solid line at each side, no gray road and no blue path. The car always stands straight in the right lane. Bending the road, turning the car with the steering and changing lanes were all tried and removed on 23 December 2026, so ask before bringing any of it back. It is for show.
- This is not a safety system. Testing never distracts the driver.
- The repo is public. Never commit keys, the VIN, plate numbers, locations or other personal details.

## Commits

- Don't add Claude as a co-author, and don't add any other line crediting Claude.
