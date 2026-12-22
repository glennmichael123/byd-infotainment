# Research notes: where we left off

Last updated 22 December 2026. The car is a BYD Sealion 6 DM-i (sold in Europe as the Seal U DM-i), Philippine version, car software 2.2.0. The screen's own software version starts with 13.

**Nothing here has been tested in the car yet.** It comes from BYD's manuals, press reports and the code and notes of other BYD apps.

## Where we stopped

- The design is done: seven screens, in [`design/mockup`](../design/mockup). No app code exists yet.
- The biggest unknown is whether the car lets us install our own app at all.
- Blind spot detection is unproven, and we haven't chosen how to do it. Research on it is paused.

## Check these in the car next

1. The full screen software version, starting with 13. Look under Settings > System > Version.
2. The trim: a 15.6 inch screen means Premium, 12.8 inch means Dynamic.
3. Whether a small lamp in the door mirror lights up when a vehicle is beside you. If it does, the car has its own blind spot system.
4. Whether the debug menu offers a wireless debugging switch or asks for a BYD QR code.
5. Whether BYD's USB installer accepts an app.

Do these while parked, except the mirror lamp, which a passenger can watch for on a normal drive.

## What we know

| Topic | Finding | How sure |
|---|---|---|
| Screen system | A version starting with 13 points to DiLink 3, probably Android 10 | Likely |
| Installing our app | European owners report that newer software asks for a BYD QR code before wireless debugging can be turned on, and blocks installs by USB. Nothing found for a Philippine car | Unknown |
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
- The car's real paint colour. The mockup uses white as a placeholder.
- A licence for the code.
- Whether the car model may be shared here. Its author based it on a model from another site, so its full origin is not confirmed.

## Other apps worth looking at

- [OverDrive](https://github.com/yash-srivastava/Overdrive-release): open source, and the most detailed for DiLink 3
- [Yoldaş](https://yoldas.io/en/byd-seal-u-dm-i): lists this model as supported on versions starting with 13
- [BYD LaneWatch](https://github.com/Galalike/byd-lanewatch): side camera when signalling

These are other people's projects. We haven't installed or tested any of them.
