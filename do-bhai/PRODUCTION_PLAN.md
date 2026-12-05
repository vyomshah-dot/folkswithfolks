# DO BHAI — Asset Plan & Laptop Pipeline Plan

**Status:** the Blender pipeline is now real. `blender/assets.py` procedurally builds every model, renders isometric sprites (day plus night-light pass) into `game/assets/`, exports GLBs to `art/models/` and saves `art/do_bhai_assets.blend`. On Windows, run `tools/rebuild-assets.bat`. To sync the project into `D:\Games\Do Bhai`, run `tools/sync-windows.ps1`.

---

## Part A — Asset plan

### A1. Art direction locks (do these first, in week 1)
1. **Style frame:** one painted isometric shot of Churchgate at dusk, used as the north star for every asset.
2. **Isometric grid spec:** 2:1 dimetric, 64×32 px base tile (×4 = 256×128 for HD painting). Camera at 30° pitch and 45° yaw if you go 3D.
3. **Palette sheet:** about 24 swatches (saffron, tarp blue, kaali-peeli, local maroon, sodium orange, monsoon teal).
4. **Character scale:** Arjun is about 1.0 tile-height units tall and Kabir about 0.78.

### A2. Asset list (Act 1 vertical slice)
| Category | Assets | Count | Priority |
|---|---|---|---|
| **Characters** | Arjun, Kabir (8-direction or 3D-rigged) | 2 | P0 |
| | Havaldar, Pakya plus 2 gang members, Salim Chacha, Rekha Tai, Gafoor | 7 | P0 |
| | Crowd variants (office-goers, vendors, tourists, kids) as modular kits | 12+ | P1 |
| **Animations** | Idle, walk, run, carry (light/heavy), polish, sell, knocked-down, faint, sleep, celebrate, hug | ~14 per brother | P0 |
| **Environment** | Station platform kit, local train (3 cars), track, footbridge | 1 kit | P0 |
| | Road kit (lanes, zebra crossing, signal, divider), Marine Drive sea wall and tetrapods | 1 kit | P0 |
| | Buildings: Art Deco facades (Marine Drive), chawl blocks, shop fronts. Modular walls, windows, balconies, AC units, wires | 1 kit, ~40 pieces | P0 |
| | Props: vada-pav stall, chai tapri, kabadi cart, tarp shelter, dabba tin, bottles, bags/trunks, gajra basket | ~30 | P0 |
| **Vehicles** | Kaali-peeli taxi, auto-rickshaw, BEST bus, car ×3, bike | 7 | P0 |
| **VFX** | Rain, puddle splash, dust, steam (chai), streetlight glow, money pop | ~10 | P1 |
| **UI** | HUD frames, rupee icons, story-card frame, dialogue box, skill-check dice, fonts (Devanagari + Latin) | ~25 | P0 |
| **Audio** | Brothers' theme, 3 district loops, ambience beds, ~80 SFX, VO barks | — | P1 |

### A3. Production method per asset type
| Asset type | Make in | Speed-up option | Export |
|---|---|---|---|
| Concept & style frames | Krita / Photoshop / Procreate | AI image generation for moodboards only (not shipped art) | PNG |
| 3D props, buildings, vehicles | Blender (low-poly + hand-painted textures) | Kitbash modular kits; text/image-to-3D for blockouts | FBX / GLB |
| Characters | Blender (model) + Mixamo or Blender rig | Mixamo auto-rig plus stock walk/carry animations, then customise | FBX |
| Textures | Substance Painter, or Blender texture paint | Hand-painted trim sheets | PNG |
| 2D sprites (if you go sprite route) | Aseprite / Krita | Render 3D models to 8-direction sprite sheets from Blender | PNG atlas |
| UI | Figma | Figma components → export | SVG/PNG |
| Music | FL Studio / Reaper / Logic | Live tabla/harmonium sessions | WAV / OGG |
| SFX & ambience | Field recording (phone/Zoom H1) in Mumbai + Audacity/Reaper | Freesound (CC0) for gaps | OGG |
| Story cutscenes / trailer | DaVinci Resolve / Premiere / Descript | — | MP4 |

> **Recommended route for a small team:** 3D low-poly in Blender with a fixed isometric camera in-engine. You get infinite angles, cheap animation reuse, and easy lighting for day/night and monsoon. Hand-painted textures keep it looking like art rather than a tech demo.

### A4. Naming & folders
```
do-bhai/
  art/
    concept/        style frames, moodboards
    characters/     CHR_Arjun_v001.blend  →  CHR_Arjun.fbx
    environment/    ENV_Station_Platform_A.fbx, PRP_ChaiTapri.fbx
    vehicles/       VEH_Taxi.fbx
    ui/             UI_HUD_Panel.png
  audio/  music/ sfx/ vo/
  engine/           Unity or Godot project
  game/             HTML prototype (current)
```
Convention: `TYPE_Name_Variant_v###`, where TYPE is CHR, ENV, PRP, VEH, UI, SFX, MUS or VO.

### A5. Asset schedule (vertical slice, ~12 weeks)
| Week | Art | Audio | Code |
|---|---|---|---|
| 1–2 | Style frame, palette, grid spec, brother concepts | Theme sketches | Port prototype to engine |
| 3–5 | Brothers modelled, rigged and animated; station kit | Ambience recording list | Character controller, co-op camera |
| 6–8 | Road and building kits, vehicles, NPCs | District loop 1, SFX pass | Jobs, NPC AI, save system |
| 9–10 | Props, VFX, UI | VO barks | Dialogue/skill-check system |
| 11–12 | Lighting, polish | Mix | Bugs, build, trailer capture |

---

## Part B — Connecting the software on your laptop

How it would work: this cloud session can't see your laptop yet. You can **attach your laptop folder** through Claude Remote Control (Claude desktop app → Settings → Claude Code → Remote Control). Then I can run Blender, Unity, Godot and similar tools from the command line, move files between them, and build the game.

### B1. Target toolchain & how each connects
| Tool | Role | How Claude/automation drives it |
|---|---|---|
| **Git + GitHub** (this repo) | Single source of truth; Git LFS for binaries | Already connected (`vyomshah-dot/folkswithfolks`) |
| **Blender** | 3D models, rigs, sprite rendering | `blender -b file.blend -P export.py`: headless Python scripts for batch FBX/GLB export and 8-direction sprite renders |
| **Unity 6** *(option A)* | Production engine | Unity CLI (`-batchmode -executeMethod`) for imports and builds. Unity skills are available in this environment (URP setup, multiplayer services, tile palettes, UI). |
| **Godot 4** *(option B, free/open)* | Production engine | `godot --headless --export-release`; GDScript is plain text, so it's easy to generate and edit |
| **Krita / Photoshop** | Concept, textures | Watched `art/concept` folder; Photoshop via ExtendScript/UXP if needed |
| **Aseprite** | Pixel/sprite cleanup | `aseprite -b` CLI to pack sprite sheets |
| **Figma** | UI design | Figma connector is available here (design ↔ code) |
| **Canva** | Marketing, Steam capsule, social posts | Canva connector is available here |
| **Audio DAW** (Reaper/FL/Audacity) | Music & SFX | Export to `audio/`; batch-convert with `ffmpeg` to OGG |
| **Descript / DaVinci** | Trailer, devlogs | Descript connector is available here |
| **Notion / Google Drive** | Bible, task board, docs | Connectors are available here (I can mirror this bible into Notion) |

### B2. Automated pipeline (planned)
```
Krita/PS concept ──► Blender (model) ──[blender -b export.py]──► engine/Assets/Art (FBX/GLB)
                                     └─[render_8dir.py]──► sprite atlases (if 2D route)
DAW ──[ffmpeg → ogg]──► engine/Assets/Audio
Figma ──[export]──► engine/Assets/UI
git push ──► GitHub Actions: headless engine build ──► itch.io/Steam test branch
```

### B3. What I need from you to connect
1. **Your engine choice:** Unity, Godot, or another.
2. **Which software is installed:** Blender, Photoshop/Krita, Aseprite, a DAW, and so on, with their versions.
3. **OS:** Windows or macOS.
4. **Attach your project folder** via Remote Control so I can run tools on your laptop. Alternatively, keep everything in this repo and use Git sync.

Once I have those, the next steps are: write `tools/blender_export.py` and `tools/render_8dir.py`, scaffold the engine project with the prototype logic ported in, and set up Git LFS and a CI build.
