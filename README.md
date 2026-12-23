# BYD infotainment cockpit

A simple 3D cockpit app for the BYD Sealion 6 DM-i. It shows the car on the road, seen from above when parking, or parked, with the speed, gear, battery, tyres and music around it.

![The driving screen](docs/driving.png)

This is a personal project. It is not made or approved by BYD, and it is not a safety system. Always trust the car's own warnings and cameras.

All five screens run in a browser with a made-up car. The Android app and the link to the real car are not built yet.

## Run it on a Mac

You need [Node 24](https://nodejs.org) (see `web-ui/.nvmrc`), and Google Chrome for the browser tests.

```sh
cd web-ui
npm ci
npm run dev
```

Then open the address it prints.

| Command | What it does |
|---|---|
| `npm run dev` | Runs the screens with the car simulator |
| `npm test` | Tests the logic: car data, which screen to show, movement |
| `npm run test:screens` | Opens every screen in Chrome and checks it |
| `npm run lint` and `npm run typecheck` | Check the code. `npm run format` fixes the layout of it |
| `npm run build` and `npm run size` | Make the files for the car and check that they stay small |
| `npm run lighten-car` | Makes the light 3D car again from the original |

Only lint runs on GitHub. The tests are there to run by hand when they help.

## The simulator

The keyboard drives a made-up car. This is only there while developing.

- Hold **W** to accelerate and **S** to brake. Let go and the car slows down quickly, like strong regen. In N it just rolls.
- Once the car has stopped, the brake stays down until you tap it or press the accelerator. Slide the small car on the gear strip up for R, down for D, or to the middle for P. A tap in the middle swaps P and N. In the car the strip can't be touched.
- The made-up doors lock at 20 km/h and unlock in P. The padlock above the car shows only in P: tap it to see it snap shut and go away, and tap the same place to unlock.
- Press **J** to signal left and **L** to signal right. The same key again turns it off.
- Press **H** for the next headlight setting: off, parking lights, low beam and high beam. Press **B** to fasten or unfasten the driver's belt.
- Press **C** on the keyboard for everything else, and again to hide it. Pick one of the five screens, or **Play all**. `?screen=parked` in the address opens one directly.
- Those controls also change every value, or make it unknown, and show what the drawing costs.

## The Android app

A small Kotlin app in `android` that shows the built screens. It has no internet permission. On a Mac it needs Java 17 and Google's Android tools:

```sh
brew install openjdk@17 android-commandlinetools
sdkmanager "platforms;android-36" "build-tools;36.0.0" "platform-tools"
```

Build the screens first, then the app:

```sh
(cd web-ui && npm run build)
cd android
export JAVA_HOME=/opt/homebrew/opt/openjdk@17/libexec/openjdk.jdk/Contents/Home
export ANDROID_HOME=/opt/homebrew/share/android-commandlinetools
./gradlew assembleDebug
```

The app file is then `android/app/build/outputs/apk/debug/app-debug.apk`. It installs two icons. **Cockpit** is the app. **Cockpit car test** has a button to try split screen, asks the car for each value once and shows what works, what is refused and what is missing. Use it parked.

## How the parts fit together

```text
the car  ->  small Android app  ->  web screens
             android                web-ui
```

The Android app reads the car through BYD's own SDK and sends messages. The SDK is part of the car's system and isn't published, so the app looks for it by name while running. Away from the car every value is unknown. The screens check every message in `src/car`, choose what to show in `src/screen.ts` and move it in `src/motion.ts`. The simulator sends the same messages, so the screens can't tell the difference.

To stay light, the 3D car is drawn once and kept as a picture. It is drawn again only when something about it changes, such as a lamp or the light. Otherwise only the lane lines are redrawn while driving, at most 30 times a second, and nothing is drawn when nothing moves.

The lane lines are decoration. They don't show the real lanes.

## Rules

- Exactly five screens: driving by day, driving by night, signalling, slow parking and parked.
- A normal app: no root, no firmware changes, no Google Play Services.
- It only reads from the car and never controls it. The gear strip is for show.
- If the car doesn't share a value, the screen says so. Unknown never looks like "clear".
- No constant work in the background.

## Moving mockup

`design/mockup` holds the mockup of all five screens. Every value in it is a sample. [Pictures of each screen](design/screens) are in `design/screens`.

To run it, start a small web server in that folder:

```sh
cd design/mockup
python3 -m http.server 8000
```

Then open <http://localhost:8000>. Opening `index.html` directly does not work, because browsers block the 3D car file that way. You need internet the first time, for the 3D library and the font.

## Research

[Where we left off](docs/research.md) covers what we know, what is still unproven, and what to check in the car next.

## Credits and licences

- **Car model:** based on [2024 BYD Seal U DM-i](https://sketchfab.com/3d-models/2024-byd-seal-u-dm-i-e3a2ef09dcc547ccafe1687328ec05f0) by Ddiaz Design, licensed under [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). It was simplified and repainted, and it cannot be used commercially. Selling the app would need a different model. See [the full credits](design/mockup/CREDITS.md).
- **Font:** [Hanken Grotesk](https://github.com/marcologous/hanken-grotesk), under the SIL Open Font License 1.1.
- **Code:** no licence has been chosen yet, so nobody else may reuse it for now. Whatever is chosen will not cover the car model, pictures of the car model, or the font.
