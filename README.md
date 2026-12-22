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

The same checks run on GitHub on every push. One of them compares every screen with an approved picture. After changing the look on purpose, run the "Approved pictures" workflow on GitHub and save its result in `web-ui/e2e/approved`.

## The simulator

The bar under the screen is the made-up car. It is only there while developing.

- Pick one of the five screens, or **Play all**. `?screen=parked` in the address opens one directly.
- **Brake pedal** presses the brake. At a standstill the gear strip appears, and the P, R, N and D buttons move the small car on it.
- **More controls** changes every value, or makes it unknown. It also shows what the drawing costs.

## How the parts fit together

```text
the car  ->  small Android app  ->  web screens
             (not built yet)        web-ui
```

The Android app will read the car and send messages. The screens check every message in `src/car`, choose what to show in `src/screen.ts` and move it in `src/motion.ts`. The simulator sends the same messages, so the screens can't tell the difference.

To stay light, the 3D car is drawn once and kept as a picture. Only the road is redrawn while driving, at most 30 times a second, and nothing is drawn when nothing moves.

The blue path is decoration. It doesn't show navigation or the real lanes.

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
