# Do Bhai — The Invisible City

An isometric co-op story game. Two orphaned brothers on the streets of Mumbai learn their mother is still alive somewhere in the city.

| Path | What |
|---|---|
| [`game/index.html`](game/index.html) | **Playable game.** Open it in Chrome or Edge, with nothing to install. |
| [`game/game.js`](game/game.js) | All game code: map, missions, traffic, police heat, minimap, endings |
| [`game/assets/`](game/assets) | Isometric sprites rendered from Blender (day plus night-light passes) |
| [`blender/assets.py`](blender/assets.py) | Procedural Blender builder for every 3D model: buildings, stalls, vehicles, characters (4 directions × walk/carry frames) |
| [`art/do_bhai_assets.blend`](art) · [`art/models/*.glb`](art/models) | Editable Blender scene plus GLB exports for Unity, Godot or Unreal |
| [`GAME_BIBLE.md`](GAME_BIBLE.md) | Story, characters, world, 4 endings |
| [`GDD.md`](GDD.md) | Systems, missions, jobs, controls |
| [`PRODUCTION_PLAN.md`](PRODUCTION_PLAN.md) | Asset pipeline and laptop toolchain |
| [`tools/sync-windows.ps1`](tools/sync-windows.ps1) | Clone or sync this project into `D:\Games\Do Bhai` |
| [`android/`](android) | Android app project (WebView shell). `./build-apk.sh` builds the APK |
| [`tools/build-windows.sh`](tools/build-windows.sh) | Builds the shareable `DoBhai-Windows.zip` with `Do Bhai.exe` |
| [`tools/rebuild-assets.bat`](tools/rebuild-assets.bat) | Re-render all sprites with your local Blender |

## Play
- **2 / Enter:** local co-op. P1 Arjun uses **WASD + E**, and P2 Kabir uses **Arrows + `/`**.
- **1: Single Player.** You play Arjun and Kabir is an AI partner with pathfinding. He follows you, helps lift trunks, stays close at night and when police are chasing, cuts off the thief in *Chor!*, takes a separate tiffin route, runs the guard distraction in the heist and races you to the train. **Q** swaps which brother you play, **T** tells him to wait or follow, and **G** sends him off to collect and sell bottles on his own. He also buys himself food when he's hungry.
- **C:** continue a saved game (it saves every night). The mouse wheel zooms.

## Sound and smoothness (v0.9)
**Sound.** 35 recorded effects and loops: traffic, market, rain, thunder, sea, flood, night, engines, siren, footsteps, breaking pots. They are placed left/right and by distance ([`audio.js`](game/audio.js)). The score now plays recorded tabla, dhol, bansuri and tanpura. 62 Hindi lines are spoken, with the English text as subtitles; everything else gets quieter while someone talks.

**Performance.** On Medium, average geometry per frame is about half of v0.8: small details cast shadows only near the player, the city is split into smaller blocks, and shadows refresh every second frame. Auto quality now lowers sharpness first, then detail, and climbs back when there is room. Shaders and textures are prepared during loading.

**Polish.** Loading bar, pause and autosave when the window loses focus, frame limit (Off/60/30), FPS display, voice volume, and an error no longer freezes the game.

To change a line: edit [`tools/voice-lines.py`](tools/voice-lines.py), delete its file in `audio/voice`, run `python3 tools/voice-lines.py > jobs.json`, `node tools/make-voices.js jobs.json`, then `python3 tools/pack-audio.py`.

| Audio | Source | Licence |
|---|---|---|
| Sound effects and instrument samples | [elevenlabs.io](https://elevenlabs.io), made on a free plan | **Non-commercial only, credit required.** Regenerate them on a paid plan before selling the game |
| Voices | [Besura](https://besura.capllio.com) (Kokoro-82M) | Apache 2.0 model, commercial use allowed |

## Light, relief and physics (v0.8)
| Technique | Where it is used |
|---|---|
| Triplanar mapping | every wall, road and tree trunk (`surf` in [`render3d.js`](game/render3d.js)) |
| Parallax occlusion mapping | the same surfaces near the camera, with self-shadowing |
| Bump mapping, roughness variation | fine grain on walls, ground and cloth; stains, dust and wet patches |
| Animated normals | sea, flood, puddles, raindrop rings, bunting |
| Alpha-cut foliage | leaves, grass, creepers; they sway, and grass parts around the player |
| Volumetric fog | ray-marched haze with sun shafts and lamp glow |
| Cinematic finish | screen-space reflections, depth of field, motion blur, split-tone grade, letterbox in dialogue |
| Poisson-disk sampling | grass, plants, litter, pebbles ([`procgen3d.js`](game/procgen3d.js)) |
| Space colonization | gulmohar, neem and banyan trees |
| L-systems | bushes, crotons, wall creepers |
| Shape grammar | 139 buildings in 29 designs, with recessed windows, balconies, galleries and shops |
| Rigid-body physics | about 400 loose objects that topple, roll, break and float ([`physics3d.js`](game/physics3d.js)), plus spring suspension on vehicles |

Vehicle steering is still the arcade model the missions are tuned for. Quality is under Settings > 3D graphics (Auto, Low, Medium, High, Ultra).
Credits: physics by [cannon-es](https://github.com/pmndrs/cannon-es) (MIT); shop signs in [Baloo 2](https://github.com/EkType/Baloo2) (OFL).

## Real people, real streets (v0.7)
Everything is measured in metres now (1 unit = 2.1 m). Before this, doors were 1 m high and taxis were 2.4 m long.
- **People** ([`humans/build_humans.py`](humans/build_humans.py)): 12 skinned characters with jointed walking, running, riding and carrying, in shirts, saree, kurta and uniform.
- **Streets**: raised kerbs, scanned plaster, brick, tin, asphalt and pavers, windows on every side of every building, contact shadows and sun shafts.
- **Vehicles and trees** ([`game/kit3d.js`](game/kit3d.js)): curved bodies and leaf-card trees, with simple far-away versions.
- **The flood follows the ground**: roads fill first, then low footpaths; the station stays dry.
- **Isometric view** on desktop is now a camera in the 3D world. Phones still start in the lighter sprite view.

### Asset credits (all CC0)
Bodies, clothes, hair and skins: [MakeHuman](http://www.makehumancommunity.org) system assets. Surfaces and street props: [Poly Haven](https://polyhaven.com).

## The open city (v0.6)
All of it lives in [`game/city.js`](game/city.js) (systems) and [`game/render3d.js`](game/render3d.js) (the 3D view, now the default on desktop).
- **A map four times bigger:** 112×96 tiles and 20 named districts, including Kumbharwada's lanes, the dead mills of Girangaon, Chitra Nagari film city, Koliwada, Malabar Hill, Glass City and Mazgaon Docks. **M** opens the city map; click it for a GPS route. Traffic drives on the left.
- **Drive (F):** scooters, autos and taxis, with drifting (Space), a horn that moves people (H) and three radio stations (R). Kabir rides pillion; his feet do not reach the pedals. Pedestrians always dive clear. Cows do not.
- **Sawaari:** drive an auto or taxi and stop for ₹ markers. Haggle, then keep the passenger comfortable and on time. Streaks pay more.
- **Police:** five stars, line of sight, jeeps from three stars. Lose them in lanes, in a crowd, by switching rides unseen, or with a respray at Ustad's garage. An arrest is a conversation, not a game over.
- **Tabletop checks:** d20 + Grit / Hustle / Heart / Street-smarts + bond. Brothers standing together roll twice and keep the better. Used stats grow.
- **New story chapters:** *Shanta* (play as Aai: lamplight betrays you, humming lures the watchers), *Auto Raja*, and *26 July* (carry Kabir through the flood; open manholes; a choice on the footbridge).
- **Also:** six street encounters with consequences, twelve chalk suns that tell Aai's side, and night races on Marine Drive after 8 PM.

## Cameras & mouse (v0.5)
- **Three camera modes (press V, or use Settings):** *Isometric* (the Blender-rendered sprite view), *Third person* (a chase camera that won't pass through buildings) and *First person*. The 3D modes run on three.js and use the real Blender models (`game/models3d/*.glb`, bundled into `models3d.js` so they load from `file://` in the exe and APK).
- **Mouse in 3D:** click to lock the cursor. Moving the mouse turns the camera, and WASD moves relative to where you look. Left click interacts, right click sprints, the wheel zooms the third-person camera, and Esc releases the cursor. Mouse sensitivity is in Settings.
- **Mouse in isometric:** left-click the ground to walk there (pathfinding). Click a stall, NPC, bag or stopped car to walk over and use it. Right-click to sprint there.
- **Menus and dialogue** work with mouse hover and click. On phones, drag the right side of the screen to look around in 3D, and the CAM button switches views.
- **NPC fix:** pedestrians, police, Pakya and the mission characters now use grid pathfinding (they used to walk in straight lines). They roam the whole city without getting stuck on props and buildings.
- `EXPORT_ONLY=1 blender -b -P blender/assets.py -- buildings stalls props vehicles items chars` re-exports the real-time GLBs. Then run `python3 tools/bundle-models.py`.

## Mobile (v0.4)
- **Android app:** `android/build-apk.sh` builds `app-release.apk`, a full-screen landscape app that runs the whole game offline. The Android back button opens the pause menu.
- **Installable web app (PWA):** host the `game/` folder on any HTTPS site, open it on a phone, and choose *Add to Home Screen*. It works offline after the first load (the service worker precaches every asset). This works on iPhone and Android.
- **Touch controls:** a floating joystick (left thumb), ACT and RUN buttons (with a stamina ring), and SWAP / WAIT / WORK for the AI brother. There's also a pause button, a RETRY button after a failed mission, pinch-to-zoom, tap to advance dialogue and tap menus. Portrait mode shows a "rotate your phone" screen.
- **Phone-ready rendering:** the HUD auto-scales for small screens, the minimap moves above the buttons, and the floor canvas uses lighter memory to stay inside iOS canvas limits. Single player is the default on touch, and co-op appears when two gamepads are connected.

## What's new in v0.3 (the AAA pass)
- **Art v2:** every model has weathering, edge bevels and contact shadows, with cinematic colour management. Facades are dressed with chajjas, grills, AC units, pipes, plants, curtains and laundry. There are new street props (film hoardings, scooters, gas cylinders, plastic chairs, crates).
- **Characters v2:** rebuilt with faces, knees, elbows, hands and footwear. Every character walks in 8 directions with a 6-frame cycle, and dialogue uses close-up 3D portraits.
- **The world:** a backdrop city ring with no map void, overhead cable bundles, pigeon flocks that scatter, stall steam, vehicle exhaust, sprint dust, rain splashes and coin sparks.
- **Lighting:** a time-of-day colour grade with golden-hour god rays, bloom on lamps, windows and headlights, film grain and vignette. Buildings fade when they hide a character.
- **Audio:** a live procedural score (tanpura, teentaal tabla, bansuri in Raag Yaman, and a dhol chase mode), city, sea and rain ambience, horns, and a full set of sound effects.
- **Gameplay:** sprint with stamina (sprinting near police makes you visible), hiding in crowds, instant mission retry, mission banners, hit-stop and screen shake, an upgrade shop, gamepad support (2 pads for co-op) and +/− zoom.
- **UI:** brand typography (Fraunces + Hanken Grotesk), a live-city main menu, pause and settings, cinematic letterbox dialogue with a typewriter effect, and a portrait HUD.
- See [`ART_DIRECTION.md`](ART_DIRECTION.md) for the quality bar.

## What's in v0.2
- A 56×48 map with 7 districts: Chowpatty beach, Marine Drive, Churchgate station, the Fort offices, a Crawford-style market with a maidan, the Girgaon chawls, and the Sawant Infra construction site.
- **6 story missions plus a finale:** a chase (*Chor!*), a timed delivery (*Dabba Code*), a stealth sales run (*Signal King*), an optional crime job (*Pakya ka Kaam*), a tailing mission (*Aai ka Gaana*), a co-op heist with a 3-star escape to the last train (*The Ledger*), and the **Secret Vote** finale with 4 endings.
- A GTA-style **★ heat system**: police vision cones, chases and fines. The "invisible kid" mechanic means police only react when you do something visible.
- **Jobs:** boot polish, coolie bags off live trains, gajra at red lights, bottles to the kabadiwala, tiffin runs, brick hauling, beach balloons and gully cricket. **Food:** vada pav, chai, pani puri and the temple langar.
- Traffic with 4 signalled junctions, pedestrians, trains, day/night with lit windows, monsoon rain, a minimap and objective arrows.

## Rebuild the 3D assets
```
blender -b -P blender/assets.py -- tiles buildings stalls props vehicles items chars
ONLY=b_chawl_a blender -b -P blender/assets.py -- buildings     # just one model
```
