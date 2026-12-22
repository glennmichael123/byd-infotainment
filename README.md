# BYD infotainment cockpit

A simple 3D cockpit app for the BYD Sealion 6 DM-i. It is at the design stage: there is no app code yet.

## Moving mockup

`design/mockup` holds the mockup of all seven screens. Every value in it is a sample.

To run it, start a small web server in that folder:

```sh
cd design/mockup
python3 -m http.server 8000
```

Then open <http://localhost:8000>. Opening `index.html` directly does not work, because browsers block the 3D car file that way. You need internet the first time, for the 3D library and the font.

## Research

[Where we left off](docs/research.md) covers what we know, what is still unproven, and what to check in the car next.

## Credits

The car in `design/mockup/car.glb` is based on [2024 BYD Seal U DM-i](https://sketchfab.com/3d-models/2024-byd-seal-u-dm-i-e3a2ef09dcc547ccafe1687328ec05f0) by Ddiaz Design, licensed under [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). It was simplified and repainted for this project. The changed model is shared under the same licence, so it cannot be used commercially.

This is an unofficial project, not connected to BYD.
