# BYD infotainment cockpit

A simple 3D cockpit app for the BYD Sealion 6 DM-i. The design is done and the web project is set up. The screens themselves are not built yet.

## Moving mockup

`design/mockup` holds the mockup of all five screens. Every value in it is a sample. [Pictures of each screen](design/screens) are in `design/screens`.

To run it, start a small web server in that folder:

```sh
cd design/mockup
python3 -m http.server 8000
```

Then open <http://localhost:8000>. Opening `index.html` directly does not work, because browsers block the 3D car file that way. You need internet the first time, for the 3D library and the font.

## Web screens

`web-ui` holds the real screens: Vite, React, TypeScript and React Three Fiber. It is an empty full-screen page for now. It needs Node 24 (see `web-ui/.nvmrc`).

```sh
cd web-ui
npm ci
npm run dev
```

Other scripts: `build`, `preview`, `typecheck`, `lint` and `test`. The build targets Chrome 74, the oldest browser engine the car is expected to have.

## Research

[Where we left off](docs/research.md) covers what we know, what is still unproven, and what to check in the car next.

## Credits and licences

- **Car model:** based on [2024 BYD Seal U DM-i](https://sketchfab.com/3d-models/2024-byd-seal-u-dm-i-e3a2ef09dcc547ccafe1687328ec05f0) by Ddiaz Design, licensed under [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). It was simplified and repainted, and it cannot be used commercially. Selling the app would need a different model. See [the full credits](design/mockup/CREDITS.md).
- **Font:** [Hanken Grotesk](https://github.com/marcologous/hanken-grotesk), under the SIL Open Font License 1.1.
- **Code:** no licence has been chosen yet, so nobody else may reuse it for now. Whatever is chosen will not cover the car model, pictures of the car model, or the font.

This is an unofficial project, not connected to BYD.
