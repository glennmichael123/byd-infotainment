# Research notes: where we left off

Last updated 22 December 2026. The car is a BYD Sealion 6 DM-i (sold in Europe as the Seal U DM-i), Philippine version from before 2027, when only one variant was sold there. Car software 2.2.0. The screen's own software version starts with 13.

**Nothing here has been tested in the car yet.** It comes from BYD's manuals, press reports and the code and notes of other BYD apps.

## Where we stopped

- The design is done: five screens, in [`design/mockup`](../design/mockup). The web project in `web-ui` is set up, with no screens yet.
- The biggest unknown is whether the car lets us install our own app at all.
- Blind spots are left out of the first version (decided 22 December 2026). The owner's car has no blind spot system of its own, and the camera options are parked until after the first version. The research below is kept for then.
- How light the app must be (issue 78) is researched on the Mac. See [How light the app can be](#how-light-the-app-can-be). The numbers for the car are still estimates.

## Check these in the car next

1. The full screen software version, starting with 13. Look under Settings > System > Version.
2. The screen's size in inches and its resolution, for the layout (issue 3).
3. Whether the debug menu offers a wireless debugging switch or asks for a BYD QR code.
4. Whether BYD's USB installer accepts an app.
5. Whether a car software update newer than 2.2.0 is waiting. Europe's Seal U DM-i got 2.3.1 in November 2026. Do checks 1, 3 and 4 before accepting it (see below).

Do these while parked.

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
| Brake pedal | BYD's system has a "how far the brake is pressed" value beside the speed, and a pressed or not value beside the gear. [OverDrive](https://github.com/yash-srivastava/Overdrive-release) has code that reads both. No result was found from a car like ours | Unproven here |
| Open windows | BYD's system has open or closed, and how far open in percent, for each of the four windows and the sunroof. [BYDLink](https://github.com/engancha2/BYDLink/blob/main/protocol/telemetria.md) marks open or closed as confirmed on a Dolphin Surf with DiLink 3 and Android 10. The percent is not confirmed there. [BYD's phone app](https://www.byd.com/content/byd-site/en-lb/support/app) shows window status too, so the car knows it | Likely, if the car lets us read at all |
| Door locks | BYD's system has locked or unlocked for each door, read from [a copy of its SDK](https://github.com/adricl/byd-tablet-decompiled). It has no named command to lock or unlock there. The app only shows it (22 December 2026) | Unproven here |
| Boot | BYD's system has open or closed for each door, the bonnet and the boot. [BYDLink](https://github.com/engancha2/BYDLink/blob/main/protocol/telemetria.md) marks them as seen on a Dolphin Surf | Unproven here |
| Headlights, belts, drive mode, charging cable | [BYD's list](https://github.com/adricl/byd-tablet-decompiled) has parking lights, low and high beam (`getLightStatus`), each belt (`getSafetyBeltStatus`), the drive mode and EV or HEV (`getOperationMode`, `getEnergyMode`), and the cable (`getChargingGunState`). The headlights and the driver's belt are on our screens, and the car test asks for all of them | Unproven here |
| Steering wheel | `getSteeringWheelValue(1)` in the bodywork part, with a stated range of 780 each way. [SharkHub](https://github.com/Peacemaker105/SharkHub/blob/main/docs/VEHICLE_CONTROLS.md) got a number on a parked Shark 6, but divides it by 10 and swaps left and right. The app doesn't use it until the car test shows the unit and the direction here | Unproven here |
| Curve of the road | Not in the older list of BYD's readings. [BYD's map launcher](https://github.com/leminhtran8668/BydLauncherMap-3.722) names a curvature for the left and right lane lines, but its numbers for them are blank. Entries can be read by number through a public `get` that [OverDrive](https://github.com/yash-srivastava/Overdrive-release) uses too. The car test looks the names up on the car itself. No project was found that reads them | Only a guess |
| Who may read car data | Sources disagree. [Notes on a Dolphin](https://github.com/wheregoes/byd-dolphin-hacking/blob/master/docs/bydauto-api.md) with screen software 13.1.32 say any app may ask for most of BYD's permissions. [A check of a 2019 car](https://github.com/shihabal3amri/DiPlay/issues/706) says reading is kept for BYD's own apps. BYDLink gets its permissions through wireless debugging. Only the test screen can settle it (issue 59) | Unknown |
| Car's home buttons | BYD's bottom buttons stay on screen, so the app fills only the area above them | Seen by the owner |

## Blind spots: after the first version

The owner decided on 22 December 2026 to leave blind spots out of the first version and come back to them later. The first version has no red shadow while driving and no live side camera. The notes below are kept for when this is picked up again.

### A. Read the car's own warning: ruled out

The owner confirmed on 22 December 2026 that this car has no blind spot detection. There is nothing to read, so issue 66 no longer applies. The notes below are kept in case a future car has it.


- The car's system uses two radars at the rear bumper corners, not the parking sensors. It lights a lamp in the door mirror.
- BYD's manuals disagree on the speed range: 15 to 150 km/h in the ones that name this model, and 13.6 to 146 km/h in another.
- On DiLink 3, the simple value says something is there but not which side. The open-source app [OverDrive](https://github.com/yash-srivastava/Overdrive-release/pull/1653) gets the side from a lower-level car message. To receive it, the app first adds an entry to a list shared by the whole car system, so it is not a pure read.
- OverDrive once showed [false warnings on a newer BYD](https://github.com/yash-srivastava/Overdrive-release/issues/2337) because it misread that message.

### B. Judge closeness from the 360 cameras

This is the owner's idea, and it matches how the car is already driven: the 360 view is turned on by hand before a lane change, together with the mirrors. With option A ruled out, the cameras are the only source left for the red shadow.

The Philippine Sealion 6 sold before 2027 came in one version, with a "360-degree view camera with See-Through Mode" and a 15.6 inch rotating screen ([TopGear Philippines, July 2024](https://www.topgear.com.ph/news/car-news/2024-byd-sealion-6-ph-a5100-20240725)). So the cameras are there. Read from the code of three open-source apps, none of them tested on this car:

**Getting the picture**

- [OverDrive](https://github.com/yash-srivastava/Overdrive-release) has a camera setting named "BYD Seal U DM-i (DiLink 3.0)". It opens camera 0 and gets one 5120 x 960 picture: four 1280 x 960 views side by side, in the order rear, left, right, front. Its notes say camera 1 opened without delivering pictures on the unit it was tested on.
- All three apps reach the cameras through a hidden BYD camera class, not the standard Android camera. [BYD LaneWatch](https://github.com/Galalike/byd-lanewatch) logs a different picture size (1920 x 972) on an Atto 3, so the size has to be checked in the car.
- OverDrive and [BYDMate](https://github.com/Marcomh92/BYDMate) open the cameras from a helper that runs through wireless debugging. LaneWatch's install steps don't mention debugging, but nothing shows that a normal app actually gets the picture. **So B and C most likely depend on wireless debugging (issues 2 and 60), the same as the car data.**
- BYDMate's notes say newer car software turns debugging off at every restart, and it has a setting to turn it back on.

**Letting BYD's own view win**

- OverDrive watches for BYD's camera view, hands the camera over, and takes it back 200 ms after BYD's view closes.
- LaneWatch hides when the car reports its 360 view as open, or when one of BYD's camera apps is in front. It checks every 1.5 seconds.
- A BYDMate tester saw BYD's 360 view stutter while BYDMate kept the camera open underneath. Our app must let go fully, not share.

**Reading the turn signal**

- LaneWatch reads it from BYD's car data service: left, right or hazard, checked every 40 to 65 ms. BYDMate does the same every 150 ms. Both use the debugging helper as a fallback, so a normal app may not be allowed to read it (issue 64).

**How fast vehicles can be found**

Measured by OverDrive on a Snapdragon 662, which has the same processor cores and graphics chip as the car's chip:

| Where it runs | Time for one picture | |
|---|---|---|
| Processor, one core | about 0.2 to 0.3 seconds | Measured by OverDrive |
| Graphics chip | about 0.05 to 0.08 seconds | Measured by OverDrive. It moved off the graphics chip because it slowed the rest of the system down |
| Android's AI accelerator | no gain: almost all of the work fell back to the processor | Measured by OverDrive |

OverDrive checks for vehicles twice a second. A car coming up 30 km/h faster than us covers about 4 metres in half a second, so the shadow could appear a few metres late. **Estimated.**

**What it costs against the YouTube limit**

Checking both sides twice a second keeps one processor core busy about all the time. That is roughly an eighth of the whole processor, likely more than YouTube uses. **Estimated**, to be measured in issue 70. Two ways to make it lighter:

- Check only while the turn signal is on, and only on the side being signalled. That is the moment the owner already checks the 360 view, and it costs nothing the rest of the time. The catch: screens like "Night, car on your right" show a shadow without signalling, and they would only work while signalling.
- Check both sides all the time, but only once a second. Lighter, and later.

### C. Live side camera while signalling

Show the live side camera while the driver signals, and let the driver judge the distance. LaneWatch and BYDMate both do this. It needs no vehicle finding, so it is lighter and has no delay apart from the picture itself. It needs the same camera access as B. It adds a view the five screens don't have, so it needs a design in the mockup first.

### Still possible: none

BYD's own 360 view stays the only check. This is the first version.

**When this is picked up again:** the owner's earlier choice was C, the live side camera while signalling. A middle way is C plus looking for cars on the signalled side only, so a red shadow can light up while signalling. Either way, first check that the app can get the side views at all, which most likely needs wireless debugging (issue 2). The parking corners still come from the parking sensors.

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
- Spinning wheels (issue 37) would need the car redrawn every frame. Dropped: the wheels stay still.

### Proposed limit

These are starting numbers, to be replaced by YouTube's real numbers from the car (issue 70). All **estimated**.

- No drawing at all when nothing changes, for example when parked.
- At most 30 frames a second while driving, and only for the road and the shadows.
- The app's own memory under 200 MB, below YouTube's lower figure.
- No screen smoothing (multisampling). Draw at the screen's own pixel count, never double.
- On average, processor use no higher than YouTube's once that is measured.

### Choice

**Option 2**, with **option 3** as the fallback if it is still too heavy in the car. Before drawing anything (issue 16), also make the car lighter (issue 44): one-sided surfaces, a cheaper paint material, no point lights inside the car's shaders, and fewer triangles.

The wheels don't spin. The owner decided this on 22 December 2026, to keep the app light.

## Parking sensors

- The manual says they stop above 10 km/h, and also after D has been engaged for more than 10 seconds. After that, "no warning" may only mean the sensors are off.
- How many sensors this car has is not confirmed. Count them on the bumpers. Press reports about newer Philippine variants don't apply to this car.

## Split screen

The app opens split screen by itself when the driver shifts from P to D (decided 23 December 2026).

- Tried in the Android 10 and Android 15 emulators with a made-up gearbox and a stand-in navigation app. Both split, with our app on the left. A split the driver closed stays closed until the next P. With no navigation app, or one that only works full screen, our app stays as it is. Not yet tried on this car, and BYD may have changed this part of Android.
- Android 10 has no official way. `ActivityOptions.setLaunchWindowingMode` isn't documented, but [Google's list](https://dl.google.com/developers/android/qt/non-sdk/hiddenapi-flags.csv) lets apps use it there. It only puts newly opened apps in the left half, so our app closes and opens again there, and keeps its screens so nothing loads twice.
- Android 10 comes with Chrome 74 as its browser part. The 3D library needs `WeakRef` and `FinalizationRegistry`, which came in 84, so `web-ui/src/olderBrowsers.ts` stands in for them. Without it the 3D car didn't load.
- The name of BYD's navigation app here isn't known. Other cars have `com.byd.launchermap`, `com.byd.automap` or `com.byd.naviauto`. The car test lists what is installed.

## Gear chime

- Tesla has one since update 2023.12, and its manual says it plays on every shift. Measured from two owners' videos ([one](https://www.youtube.com/watch?v=_r_I7WO8f_0), [two](https://www.youtube.com/watch?v=ASiavCpr2DQ)): short, almost pure low tones about 0.2 seconds apart. D is 197 then 263 Hz, R is 263 then 197, and P is 263, 223, 176 and fades. N wasn't clear.
- Ours is made from plain tones in that style. No recording is used.
- In the Android 10 and 15 emulators it plays on each shift and doesn't ask for audio focus, so it shouldn't pause other apps' music. How it sounds over CarPlay in the car isn't known.

## Decisions already made

- Five screens: driving by day, driving by night, signalling, slow parking and parked. No blind spots in the first version (decided 22 December 2026). No map, dashcam, sentry mode, car controls or separate reverse screen.
- A normal app: no root, no firmware changes, no Google Play Services.
- It only reads from the car and never controls it.
- The wheels don't spin. Only the broken lane lines move, which keeps the app light.
- One battery gauge shows the plain average of battery and fuel percent. Tapping it shows the distance for battery and for fuel, and they hide after 5 seconds (22 December 2026).
- No CPU or memory line on the screens (removed 22 December 2026).
- A slim gear strip shows below 15 km/h, and while parked with the brake pressed (changed 23 December 2026). A small car slides up for Reverse and down for Drive, the way BYD's shifter moves. For show only (22 December 2026).
- No home button of our own.
- When the car doesn't share a value, the screen says so. Unknown never looks like "clear".
- React, TypeScript and React Three Fiber for the screens, inside a small Kotlin app.
- The car is Harbour Grey, the owner's colour. The mockup stays white.

## Still to decide

- A licence for the code.
- Whether the car model may be shared here. Its author based it on a model from another site, so its full origin is not confirmed.

## Other apps worth looking at

- [OverDrive](https://github.com/yash-srivastava/Overdrive-release): open source, and the most detailed for DiLink 3
- [Yoldaş](https://yoldas.io/en/byd-seal-u-dm-i): lists this model as supported on versions starting with 13
- [BYD LaneWatch](https://github.com/Galalike/byd-lanewatch): side camera when signalling
- [BYDMate](https://github.com/Marcomh92/BYDMate): side cameras when signalling, and car data through wireless debugging
- [Kinex](https://kinex.lexwah.com/): a home screen app that lists the Seal U and Sealion 6 DM-i as supported

These are other people's projects. We haven't installed or tested any of them.
