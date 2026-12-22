# DO BHAI — Art Direction & Quality Bar (v0.3)

*Owner: lead producer / art director. Everything that ships is checked against this page.*

## 1. The look in one line
**"A Mumbai street photograph, rebuilt as a hand-made diorama."** Warm key light, cool sky shadows, dust and grime on every surface, and a city so dense with cables, laundry and signboards that it never looks empty.

## 2. Reference pillars
| Pillar | What it means on screen |
|---|---|
| **Lived-in** | No clean surface. Every material carries a grime-noise pass, crevice darkening (AO) and roughness breakup. Facades get chajjas, window grills, AC units, drain pipes, potted plants, curtains and laundry. |
| **Dense** | No empty tiles and no map void. The playable map sits inside a backdrop ring of city blocks and sea. Overhead cable bundles sag between lamps and buildings. |
| **Cinematic light** | AgX "Punchy" colour management in Blender. In game, a time-of-day grade (dawn pink → noon neutral → 5:30 PM gold with god rays → dusk violet → sodium-lit indigo night), plus bloom on lamps, windows and headlights, film grain and vignette. |
| **Readable** | Characters always read: buildings fade when they occlude a brother (occlusion cutaway), and each brother has a name, a facing chevron and a stamina ring. Interaction prompts show a key glyph. |
| **Human** | Characters have faces (lids, irises, brows, a smile), jointed limbs (knees and elbows), hands, footwear and signature silhouettes (Kabir's school bag and mop hair, the Havaldar's cap and lathi, Sawant's Nehru jacket). |

## 3. Technical spec
- **Projection:** 2:1 dimetric. Blender ortho camera at 60° / 135°, 90.51 px per metre (rendered at 2×, displayed at 1× or higher via zoom).
- **Renderer:** Cycles CPU. Edge bevel modifier (1.4 cm, 40° limit) on all hard-surface models. Key sun (warm, 5.2) plus a cool rim sun (1.4) plus a sky-blue world fill (0.85).
- **Materials:** generated in `lib.py → mat()`. Object-space noise grime × AO crevice ramp × base colour, a roughness map range and micro-bump. Emissive materials (window light, bulbs, signals) skip the grime.
- **Night:** each lit asset gets a `_n` light-only pass (non-emissive materials forced black, sun and sky off), composited additively in the engine.
- **Characters:** 8 directions × (idle + 6-frame walk) for NPCs, plus a 6-frame carry walk and carry idle for the brothers. 3/4 portrait busts (85 mm, area key light) are used in dialogue.
- **Shadows:** soft contact shadows come from a shadow catcher baked into every sprite.

## 4. Character sheet (silhouette first)
| Character | Silhouette hook | Palette |
|---|---|---|
| Arjun (15) | Tall, messy hair, untucked red shirt with rolled sleeves | Red / ink blue |
| Kabir (9) | Small, big mop hair, oversized yellow tee, blue school bag | Turmeric / denim |
| Havaldar | Cap with blue band, moustache, belly, lathi | Khaki |
| Pakya | Slicked hair, shades, open black shirt over vest, gold chain | Black / gold |
| Sawant | Grey hair, glasses, white kurta with Nehru jacket | White / charcoal |
| Aai (saree) | Bun, bindi, draped pallu | Magenta / gold border |

## 5. Do / Don't
- **Do** break every flat wall with at least three kinds of dressing. **Don't** ship a facade that's just windows.
- **Do** keep saturation high in the props (Mumbai is loud) and let the grade calm it. **Don't** push saturation in the grade itself.
- **Do** give every district one landmark you can read from 30 tiles away (station clock, Sawant tower, hoarding, pandal). **Don't** use the same building twice in a row.
- **Do** make the city react: pigeons scatter, steam rises from stalls, exhaust comes off autos and buses, rain splashes. **Don't** leave a static frame anywhere the player looks.

## 6. Still below AAA (next milestones)
1. Characters are clean low-poly. Next: sculpted heads, cloth sim on the saree and kurta, and hand-authored mocap-style walk cycles.
2. Hand-painted texture atlases to replace procedural grime, plus unique hero buildings (Churchgate needs its real Gothic arches).
3. A real-time engine port (Unity URP / Godot 4) for dynamic lights, real shadows from the moving sun, and camera rotation.
4. Recorded audio: a live tabla and bansuri score, field-recorded Churchgate ambience, and VO.
