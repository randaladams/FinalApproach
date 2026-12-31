# Final Approach

A flight simulator for the **Amazon Fire TV Stick 4K** (Fire OS 6), played with the standard Fire TV remote.

Take off, fly and land a light single-engine plane at five airports with different terrain, weather and times of day, and unlock 34 achievements.

## Install on your Fire TV

Every push to `main` builds a new APK on GitHub Actions and publishes it as the latest release:

**https://github.com/randaladams/FinalApproach/releases/latest/download/FinalApproach.apk**

**With the Downloader app (easiest)**
1. On the Fire TV: search for and install **Downloader** (by AFTVnews).
2. Go to **Settings → My Fire TV → Developer Options → Apps from Unknown Sources** (or **Install unknown apps**) and turn it on for Downloader.
   If you don't see Developer Options, open **Settings → My Fire TV → About** and click the device name 7 times.
3. Open Downloader, enter the link above, and choose **Install**.
4. Final Approach appears under **Your Apps & Channels**.

The link only works from the Fire TV if this repository is **public**. For a private repo, download the APK on a computer and use the ADB method.

**With ADB from a computer**
1. On the Fire TV, turn on **Developer Options → ADB debugging**. Find its IP address under **Settings → My Fire TV → About → Network**.
2. Run `adb connect <fire-tv-ip>`, then `adb install -r FinalApproach.apk`.

New builds install over the old one, and your achievements are kept.

## Controls

| Remote button | In flight |
|---|---|
| D-pad Up / Down | Pitch. Pilot style (default): Up = nose down, Down = nose up. You can flip this in Settings. |
| Climb (hold) | With assist on, the nose comes up to the best climbing speed (about 65 kt clean) and holds it; the wing is never pulled past its stall angle. |
| D-pad Left / Right | Bank and turn. With assist on, the bank stays when you let go and the turn holds altitude; each tap adds 4°, holding rolls smoothly; it pauses briefly at a standard 2-minute turn (3°/s) and at wings level, max 45°. Roll back to level to stop turning. Steers the nose wheel on the ground. |
| Fast-forward / Rewind (hold) | Throttle up / down |
| Select | In the air: tap to cycle flaps (Up, 1, Full). On the ground: tap to step the brakes Light, Medium, Hard, Off (hold to change flaps). Adding power releases the brakes. |
| Play/Pause | Landing gear up / down |
| Menu (three lines) | Tap: camera (chase, cockpit, look left, look right, tower / fly-by). Hold half a second: map with the nearest places to land, your engine-off glide range, and "guide me there". |
| Back | Pause menu |

In menus: the D-pad moves, Left/Right changes a value, Select confirms and Back goes back.
A Fire TV game controller also works: A = Select, B = Back, X = gear, Y = camera, LB/RB = throttle.

## What's in it

- **One connected region** about 190 km across: all five airports, with the terrain blending between them (farmland, mountains, desert, the island coast and snowy fjords), plus three highways. Fly from any airport to any other.
- **Missions:** twenty-three story missions from easy (First Solo, Farm Fresh Eggs, Touch-and-Go School) to hard: passenger, medical, cargo, charter, sightseeing, training, a dead-stick highway landing (Highway Hero), a search at sea (Lost at Sea), fly-through photo rings (Peak Photographer) and a five-strip mail run (Strip Hopper) with multi-stop routes, pickups and drop-offs, time limits, passenger comfort ratings and fuel stops. Ratings of 1 to 3 stars are saved.
- **Fuel:** a full tank lasts about 36 minutes at cruise power. Stop on any airport's main runway after landing to refuel. Running dry stops the engine.
- **Engine failures:** very rarely (long flights only) the engine quits. Glide at 65 kt to a runway, a highway or a flat field. Settings has a temporary Engine failure test switch to try it on purpose.
- **Flight speed:** 1x/2x/4x in the pause menu for long legs. It drops to 1x on the ground, with the engine out, within 2.7 NM of your runway, or when ground within 2 NM ahead comes within 400 ft of your path (clouds don't count). After that it waits 10 s of clear flying before speeding up again.
- **Rewind:** after any crash you can go back 2 minutes and try again; on a mission that run then earns 1 star at most. Every mission starts with a full tank; the fuel-stop missions carry heavy loads that burn fuel faster.
- **Version:** shown at the bottom of the main menu and in Settings, with a What's New box for the first few launches after an update.
- **Check for updates (Settings):** asks GitHub for the latest release; if it's newer, downloads the APK and opens the Fire TV installer. The first time, Fire TV may ask you to allow Final Approach to install apps (Settings > My Fire TV > Developer options > Install unknown apps).
- **Landing help (assist on):** with the gear down below 500 ft, letting go of the stick holds your descent path, the plane flares by itself in the last few feet, lift is dumped on touchdown so it stays down, and the nose wheel straightens you out along the runway.
- **Airports:** Greenfield Regional (farmland), Pine Ridge Valley (mountains), Coral Key (island), Red Mesa (high desert) and Glacier Point (snow and fjords). Each has a main runway and a backcountry strip.
- **Weather:** clear, cloudy, gusty crosswind, rain, fog, snow and thunderstorms (with lightning). **Time of day:** day, sunset and night (lit runways).
- **Starting points:** on the runway, on final approach, or in the air.
- **Practice settings:** approach distance (Close 1 NM, Mid 2 NM, Far 4 NM) and optional glide path rings to fly through (the next ring is amber, rings you make turn green, misses turn red).
- **Tower radio:** a friendly tower controller talks to you with clearances, live wind and weather, approach tips, landing reactions and some small talk, plus a welcome on the main menu. The voice is pre-recorded with the open-source Kokoro voice model (`tools/make_voice.py`, phrases in `js/radio_phrases.js`), built into the app, and played through a radio filter. Calls are captioned on screen. Turn it off or change its volume in Settings. The feature lives in `js/radio*.js`; the version before it is on the `pre-tower-voice` branch.
- **Landing help:** glide path lights (two white and two red means you're on the right descent path), an approach guide on the HUD, altitude call-outs, and stall / gear / pull-up warnings.
- **Landing report:** grades A to F on touchdown rate, centerline, touchdown point, bank angle and speed.
- **34 achievements** in five groups: Flying, Landings, Weather, Explorer and Missions. They are saved on the device.

## How it's built

- `app/src/main/assets/www/` holds the game: HTML5 + WebGL 1, plain JavaScript, no libraries. All sounds are generated with WebAudio.
- `MainActivity.java` is a full-screen WebView that passes every remote button to the game.
- `.github/workflows/build.yml` builds and signs the APK and publishes the release.
- `app/finalapproach.keystore` is a signing key used only for this hobby app. It keeps updates installable over earlier builds. Replace it with your own key before publishing anywhere.

### Testing on a computer

Open `app/src/main/assets/www/index.html` in Chrome:
- Arrow keys work as the D-pad.
- Enter = Select, Esc = Back, M = Menu, G = Play/Pause (gear), `[` and `]` = Rewind / Fast-forward.

Headless smoke tests (Playwright): `node tools/test_game.js` and `node tools/test_landing.js`.
