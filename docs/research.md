# Research notes: where we left off

Last updated 22 December 2026. The car is a BYD Sealion 6 DM-i (sold in Europe as the Seal U DM-i), Philippine version, car software 2.2.0. The screen's own software version starts with 13.

**Nothing here has been tested in the car yet.** It comes from BYD's manuals, press reports and the code and notes of other BYD apps.

## Where we stopped

- The design is done: seven screens, in [`design/mockup`](../design/mockup). No app code exists yet.
- The biggest unknown is whether the car lets us install our own app at all.
- Blind spot detection is unproven, and we haven't chosen how to do it. Research on it is paused.
- How light the app must be (issue 78) is researched on the Mac. See [How light the app can be](#how-light-the-app-can-be). The numbers for the car are still estimates.

## Check these in the car next

1. The full screen software version, starting with 13. Look under Settings > System > Version.
2. The trim: a 15.6 inch screen means Premium, 12.8 inch means Dynamic.
3. Whether a small lamp in the door mirror lights up when a vehicle is beside you. If it does, the car has its own blind spot system.
4. Whether the debug menu offers a wireless debugging switch or asks for a BYD QR code.
5. Whether BYD's USB installer accepts an app.
6. Whether a car software update newer than 2.2.0 is waiting. Europe's Seal U DM-i got 2.3.1 in November 2026. Do checks 1, 4 and 5 before accepting it (see below).

Do these while parked, except the mirror lamp, which a passenger can watch for on a normal drive.

## What we know

| Topic | Finding | How sure |
|---|---|---|
| Screen system | A version starting with 13 points to DiLink 3 on Android 10. [Notes on a Dolphin and Atto 3](https://github.com/RGarrido03/byd-atto3-cluster-research/blob/main/docs/01-architecture.md) find build 13.1.32 running Android 10 on DiLink 3 | Likely |
| Screen chip | The same notes name a Qualcomm QCM6125. That is the [industrial twin](https://www.qualcomm.com/internet-of-things/products/q6-series/qcs6125) of the Snapdragon 665: eight cores up to 2 GHz and an Adreno 610 graphics chip, a budget phone chip from 2019. Memory size not found | Likely, not seen on this model |
| Browser engine | No source gives the WebView version on any BYD. Issue 7 keeps Chrome 74 as the floor until the car shows it | Unknown |
| Installing our app | European owners report that newer software asks for a BYD QR code before wireless debugging can be turned on, and blocks installs by USB. Nothing found for a Philippine car | Unknown |
| BYD closing the debugging route | In October 2026 BYD said an update would remove the [way to turn on debugging from the screen menus](https://www.carguide.ph/2026/10/byd-responds-to-alleged-cybersecurity.html) on the Shark 6, and that it is checking other models with related software. By 22 December no report was found of this reaching the Sealion 6 | Unknown |
| Installing over Wi-Fi | Works with `adb` if wireless debugging can be turned on. An iPhone hotspot [may not work since iOS 18](https://developer.apple.com/forums/thread/773086), so use home Wi-Fi or a travel router | Likely |
| Speed, gear, battery, fuel, tyres | The car's system has channels for these. In [a test on another BYD](https://github.com/shihabal3amri/DiPlay/issues/706), a normal app was refused. Other apps read them through a helper that uses wireless debugging | Unproven here |
| Speed backup | GPS, with a short lag and gaps in tunnels and car parks | Works on Android in general |
| CPU and memory | An Android app can measure its own use, but not the whole system's | Sure |
| Car's home buttons | BYD's bottom buttons stay on screen, so the app fills only the area above them | Seen by the owner |

## Blind spots: two possible ways

### A. Read the car's own warning

- The car's system uses two radars at the rear bumper corners, not the parking sensors. It lights a lamp in the door mirror.
- Philippine press lists it [on the Premium only](https://mb.com.ph/article/10945286/drive/byd-sealion-6-dm-i-makes-bestseller-even-better-with-new-dynamic-and-premium-variants).
- BYD's manuals disagree on the speed range: 15 to 150 km/h in the ones that name this model, and 13.6 to 146 km/h in another.
- On DiLink 3, the simple value says something is there but not which side. The open-source app [OverDrive](https://github.com/yash-srivastava/Overdrive-release/pull/1653) gets the side from a lower-level car message. To receive it, the app first adds an entry to a list shared by the whole car system, so it is not a pure read.
- OverDrive once showed [false warnings on a newer BYD](https://github.com/yash-srivastava/Overdrive-release/issues/2337) because it misread that message.

### B. Judge closeness from the 360 cameras

This is the owner's idea, and it matches how the car is already driven: the 360 view is turned on by hand before a lane change, together with the mirrors.

- OverDrive's code has a camera setting for this model on DiLink 3, with all four views arriving as one wide picture. So getting the picture looks possible.
- Finding vehicles in that picture is slow on this hardware: roughly 0.2 to 0.4 seconds for each view. A fast car or motorcycle could show up late.
- The cameras have very wide lenses, so distances judged from the picture are rough.
- When BYD's own 360 view needs the cameras, our app must let go of them.

### C. A simpler version of B

Show the live side camera when the driver signals, with the driver judging the distance. [OverDrive](https://github.com/yash-srivastava/Overdrive-release) and [BYD LaneWatch](https://github.com/Galalike/byd-lanewatch) both offer this. It is not in the seven screens, so it needs a decision first.

**Next step:** check the mirror lamp and the trim. They decide whether A is possible at all.

## How light the app can be

Issue 78. The owner's limit: never heavier than YouTube playing a video on the car's screen. Each number below says whether it was **measured** or is **estimated**.

### What YouTube costs

- The video is decoded by a separate part of the chip made for video, and shown on its own layer. The processor and the graphics chip do very little. **Estimated**, from how Android plays video in general.
- Memory: about 150 to 350 MB while playing, from [one consumer article](https://www.sammobile.com/news/how-do-streaming-apps-affect-my-phones-performance/) that does not say how it measured. **Estimated.**
- No source gives YouTube's numbers on this chip. They can only be measured in the car, with `adb shell dumpsys meminfo` and `top`. That needs wireless debugging, so it depends on issue 2.

The lesson: playing a video barely touches the graphics chip. A full-screen 3D scene redrawn 60 times a second is heavier than YouTube by its nature, so the app can stay under the limit only by redrawing rarely and redrawing little.

### What the mockup costs

On the Mac (Apple M2 Pro), drawn at 1920 x 1080:

| | Value | |
|---|---|---|
| Draw calls per frame | 60 | Measured |
| Triangles per frame | about 154,000 | Measured |
| Shader programs | 15 | Measured |
| Lights | 5, three of them point lights that stay in every shader even when off | Measured |
| Script memory | about 8 MB | Measured |
| Share of the drawing time spent on the car | almost all of it. The road, the path and the shadows took no measurable time | Measured, but the Mac is too fast for exact numbers |
| Screen buffers with the current smoothing | about 75 MB of graphics memory, against about 17 MB without it | Calculated |

Other things in the mockup that cost more than they need to:

- Every car surface is drawn from both sides.
- The paint uses the most expensive material, with a clear coat layer.
- On sharp screens it draws at twice the pixel count.
- It redraws every frame at full speed, even when parked and nothing moves.

The Adreno 610 is many times slower than the Mac's graphics. Our guess is that the mockup as it stands would run well below 60 frames a second in the car and run hot. **Estimated**, to be measured in issue 70.

### The options

1. **Full 3D every frame** (the mockup). The heaviest, and far above YouTube.
2. **Draw the car once, keep it as a picture.** Redraw the car picture only when the view, day or night, or a lamp changes. In between, only the road, the path and the red shadow are drawn, which the Mac shows to be almost free. Full 3D runs only during the 1.5 second swing between views.
3. **Ready-made pictures, no 3D library.** The lightest. The swing between views becomes a fade, and the car can't be re-lit at run time.
4. **Native Android drawing.** Can't be previewed in a Mac browser, which breaks the way the screens are built and checked.

Option 2 has three catches, because some things change the car itself:

- Blinking signals (issue 38): draw the lamp glow as a small layer over the picture, instead of redrawing the car twice a second.
- The red light falling on the car body: redraw the car picture once when a side turns red, not every frame.
- Spinning wheels (issue 37): they need the car redrawn every frame. Either drop the spin or draw the wheels as a small separate layer.

### Proposed limit

These are starting numbers, to be replaced by YouTube's real numbers from the car (issue 70). All **estimated**.

- No drawing at all when nothing changes, for example when parked.
- At most 30 frames a second while driving, and only for the road and the shadows.
- The app's own memory under 200 MB, below YouTube's lower figure.
- No screen smoothing (multisampling). Draw at the screen's own pixel count, never double.
- On average, processor use no higher than YouTube's once that is measured.

### Choice

**Option 2**, with **option 3** as the fallback if it is still too heavy in the car. Before drawing anything (issue 16), also make the car lighter (issue 44): one-sided surfaces, a cheaper paint material, no point lights inside the car's shaders, and fewer triangles.

Not decided yet: whether the wheels spin at all. That is a look question for the owner.

## Parking sensors

- The manual says they stop above 10 km/h, and also after D has been engaged for more than 10 seconds. After that, "no warning" may only mean the sensors are off.
- Press reports give 4 rear sensors on the Dynamic and 6 sensors in total on the Premium.

## Decisions already made

- Seven screens only. No map, dashcam, sentry mode, car controls or separate reverse screen.
- A normal app: no root, no firmware changes, no Google Play Services.
- It only reads from the car and never controls it.
- One battery gauge shows the plain average of battery and fuel percent, with the total range.
- A tiny line shows CPU and memory only.
- No home button of our own.
- When the car doesn't share a value, the screen says so. Unknown never looks like "clear".
- React, TypeScript and React Three Fiber for the screens, inside a small Kotlin app.

## Still to decide

- Blind spots: A, B or C.
- Whether the wheels spin. Spinning wheels make the app heavier (see How light the app can be).
- The car's real paint colour. The mockup uses white as a placeholder.
- A licence for the code.
- Whether the car model may be shared here. Its author based it on a model from another site, so its full origin is not confirmed.

## Other apps worth looking at

- [OverDrive](https://github.com/yash-srivastava/Overdrive-release): open source, and the most detailed for DiLink 3
- [Yoldaş](https://yoldas.io/en/byd-seal-u-dm-i): lists this model as supported on versions starting with 13
- [BYD LaneWatch](https://github.com/Galalike/byd-lanewatch): side camera when signalling
- [Kinex](https://kinex.lexwah.com/): a home screen app that lists the Seal U and Sealion 6 DM-i as supported

These are other people's projects. We haven't installed or tested any of them.
