# DO BHAI — Game Design Document (v0.1)

| | |
|---|---|
| **Genre** | Isometric co-op narrative survival RPG |
| **Players** | 1–2: local co-op (shared screen), online co-op (later), solo with an AI brother or character swap |
| **Platforms** | PC (Steam) first, then consoles and Steam Deck. A mobile port is a stretch goal. |
| **Engine (production)** | Unity 6 (URP) or Godot 4. See `PRODUCTION_PLAN.md`. The prototype is HTML5 Canvas. |
| **Session** | 1 in-game day ≈ 12–15 real minutes (4.5 min in the prototype). Campaign ≈ 10–14 hours. |
| **Rating target** | PEGI 12 / ESRB T (mature themes, mild violence, no gore) |

---

## 1. Core loop
```
 MORNING ─► choose district & jobs ─► WORK (mini-games / hauling / selling)
    ▲                                         │
    │                                   manage HUNGER / ENERGY
    │                                   avoid HAVALDAR / GANG / TRAFFIC
    │                                         ▼
 STORY BEAT ◄── SLEEP & HAFTA ◄── RETURN HOME & DEPOSIT (pocket ➜ dabba)
```
**Meta loop:** savings goals → chapter story → new district, jobs and skills → harder pressure (rent, illness, monsoon).

## 2. Characters as player classes (D&D-inspired)
Each brother has stats from 1–10 that grow through use and story choices:

| Stat | Arjun start | Kabir start | Affects |
|---|---|---|---|
| **Grit** (STR/CON) | 6 | 3 | Carry weight, energy drain, intimidation |
| **Hustle** (DEX) | 4 | 6 | Move speed, mini-game timing windows, dodging |
| **Heart** (CHA) | 3 | 7 | Sales success, tips, persuasion checks |
| **Street-smarts** (WIS/INT) | 5 | 4 | Spotting scams, police patrol warnings, routes |

**Skill checks:** dialogue and encounter options roll *d20 + stat + Bond bonus*. You see the odds before you choose, as in a tabletop game. If both brothers are in the scene, either can attempt the check, or they can **"Assist"** (advantage: roll twice and take the higher).

## 3. Shared systems
### 3.1 Money
- **Pocket** (per brother): carried cash that can be stolen, fined or dropped when you faint.
- **Dabba** (shared savings tin at home): safe from street theft, but hafta and rent are taken from it.
- Later you can unlock a **bhishi savings circle** (Rekha Tai) for interest, a **post-office account** (needs an ID document, which is a story quest), and lending to friends.

### 3.2 Needs
| Need | Drains from | Restore | At zero |
|---|---|---|---|
| Hunger | Time (~100/day) | Vada pav, misal, langar (free but limited) | Slower speed, energy drain |
| Energy | Moving, carrying, work | Chai, sleep, rest spots | Faint: lose half your pocket and 90 minutes |
| Health (v0.2) | Rain, injuries, bad food | Medicine, doctor, rest | Illness debuff, events |
| Hope (v0.3) | Bad events, separation | Story moments, school, festivals | Low hope reduces bond gains and unlocks dark choices |

### 3.3 Bond (0–100)
Bond is the central co-op meter. It **rises** when you do co-op actions (two-person carries, standing together against gangs, sharing food) and from story choices. It **falls** if you stay apart for long periods, leave your brother alone at night, or make selfish choices.
- **Bond perks:** 30 = *Dhyaan Rakh* (see your brother's position through walls), 50 = *Saath Mein* (+10% pay on shared jobs), 70 = *Ek Awaaz* (gangs back off from the pair automatically), 90 = *Do Bhai* (revive your brother instantly from a faint).

### 3.4 Time & schedule
- The day runs 6 AM–midnight. Midnight away from home means a forced sleep and a theft roll.
- **The city has timetables:** local trains roughly every 70 in-game minutes (rush hours are busier), a signal cycle of green 14 s → amber 3 s → red 11 s, a havaldar patrol loop, and gangs active after 8 PM.

## 4. Jobs (work verbs)
| Job | Mechanic | Pay | Co-op twist | Status |
|---|---|---|---|---|
| **Boot polish** | Timing bar: stop the brush in the gold zone | ₹5 / ₹15 | Both at the stand: +₹5 each | ✅ prototype |
| **Coolie (bags)** | Pick up the bag from the train and haul it to the taxi stand | ₹25 | Heavy trunk needs both brothers within range; ₹60 split | ✅ prototype |
| **Gajra at signal** | Approach stopped cars on red and leave before green | ₹10–25 (55%) | One sells while the other watches for the havaldar | ✅ prototype |
| **Kabadi (bottles)** | Collect bottles across the map and sell them | ₹3 each | Split the map between you | ✅ prototype |
| Flower-market loading | Rhythm-carry at 4 AM | ₹80/shift | Relay chain | v0.2 |
| Food-stall helper | Order-matching (Overcooked-lite) | ₹150/night | One cooks, one serves | v0.2 |
| Newspaper delivery | Route planning across a district | ₹100 | Split routes | v0.3 |
| Monsoon car-pushing | Button-mash with both players | ₹50–200 | Mandatory co-op | Act 3 |

## 5. Threats (encounters)
- **Traffic:** moving vehicles knock you down, cost 25 energy and make you drop what you're carrying.
- **Havaldar:** patrols the signal and fines you if he sees you selling. In v0.2 he gets a bribe/plead/run choice with a skill check.
- **Pakya's gang:** at night they chase whichever brother has ₹20 or more. Alone, they take half your pocket. **Together, they back off.** That rule is the co-op thesis in one mechanic.
- **Hafta:** ₹20 per night from the dabba until you rent a kholi.
- **Random morning events:** fever (₹40 medicine), stolen tarp, a festival bonus, a free langar, or police clearing the footpath (forces you to relocate).

## 6. Encounter / dialogue format (tabletop style)
```
[PAKYA blocks the lane. Two of his boys behind him.]
 1. [Heart 12] "Bhai, kal doguna dunga. Aaj chhod de."
 2. [Grit 14]  Stand tall. (Advantage if Kabir is beside you)
 3. [Hustle 10] Grab Kabir and RUN through the fish market.
 4. Pay ₹50.
```
A failure doesn't end the game. It creates the next story (debt, injury, a grudge, a new contact).

## 7. Progression
- **Chapters** are unlocked through savings goals and story beats (prototype: ₹100 → ₹400 → ₹1200).
- **Upgrades** are bought from the dabba: a polish kit (wider gold zone), a coolie strap (less carry slowdown), slippers → shoes (energy), a second-hand cycle (fast travel in Act 4), and a phone (job alerts).
- **Reputation per district** opens better jobs and lowers fines.

## 8. Co-op design rules
1. Two players are never forced to stand on the same tile, but they're always *rewarded* for being near each other.
2. The camera is a shared screen that follows the midpoint and zooms out to a limit. Past that, leashing applies (the planned production feature).
3. Money is personal in the pocket and shared in the dabba. Deposits are mutual, which gives you co-op trust moments.
4. **Solo:** press Q to swap brothers, and the other one follows you (prototype). In production the AI companion does jobs autonomously at about 60% efficiency.

## 9. Controls
| Action | P1 (keyboard) | P2 (keyboard) | Gamepad |
|---|---|---|---|
| Move | WASD | Arrows | Left stick |
| Interact / work | E / Space | / or Enter | A / Cross |
| Swap brother (solo) | Q | — | Y / Triangle |
| Call brother (v0.2) | F | Right Shift | RB |
| Pause | P | P | Start |

## 10. UI / HUD
- Brother panels in the corners show name, pocket ₹, hunger and energy.
- The top centre shows the day, the time, the dabba savings and the current goal.
- Toasts at the bottom carry narration and NPC barks. Story cards pause the game for chapter beats.
- World-space feedback: +₹ floats, a polish timing bar, and a 🌼 on cars you can sell to.

## 11. Prototype scope (what's in `game/index.html`)
✅ Isometric map (Marine Drive, the signal, Churchgate platform, stalls, chawl lanes and the home tarp)
✅ Local co-op and solo swap
✅ 4 jobs, 2 food types, hunger and energy, fainting
✅ Traffic AI with a working signal, train schedule, havaldar patrol, and Pakya's night gang
✅ Day/night cycle with lighting, sleep, hafta, the fever event
✅ 3 story chapters with savings goals and an ending card

## 12. Milestones
| Milestone | Content | Target |
|---|---|---|
| **M0 Prototype** | This build | ✅ done |
| **M1 Vertical slice** | Production engine, Act 1 fully art-complete, gamepad support, save system | +3 months |
| **M2 Alpha** | Acts 1–3, monsoon systems, dialogue/skill checks, 8 jobs | +9 months |
| **M3 Beta** | All 5 acts, online co-op, VO, localisation | +15 months |
| **M4 Launch** | Polish, Steam release, console certification | +18 months |

---

## v0.2 update: missions, heat, the bigger city

### Story missions (implemented in `game/game.js`)
| # | Mission | Type (GTA-style) | Mechanic |
|---|---|---|---|
| 1 | **Chor!** | Chase | A thief flees using AI that maximises distance from the nearest brother. Two players have to cut him off. 80 s. |
| 2 | **Dabba Code** | Timed multi-drop delivery | Deliver 3 tiffins across the map in 150 s. Splitting up is faster. Unlocks repeatable tiffin runs. |
| 3 | **Signal King** | Stealth / hustle | Sell 5 gajras to cars stopped at RED lights while staying out of police vision cones. |
| — | **Pakya ka Kaam** *(optional)* | Smuggling / moral choice | Arjun alone carries a packet (making him VISIBLE) to a taxi. If Kabir comes within 8 tiles, bond −20. Pays ₹300 and affects the ending. |
| 4 | **Aai ka Gaana** | Tail | Follow the woman. Lose her past 9 tiles, or get seen inside her look-back cone, and you fail. |
| 5 | **The Ledger** | Co-op heist + escape | Kabir distracts the guard with a street act. Arjun sneaks past the guard's cone and takes the ledger. Then ★★★ with goons and police, and a run to the waiting last train. |
| 6 | **Do Bhai** | Finale | **The Secret Vote**: each player picks TAKE or EXPOSE in secret, leading to 4 endings. |

Savings goals gate the story: ₹400 for Kabir's school unlocks Mission 4, and ₹1000 for a kholi (which ends hafta) unlocks Mission 5.

### Heat ★ (wanted level)
- Kids are **invisible** by default: police ignore them.
- You become **VISIBLE** by selling at a signal, carrying the packet or the ledger, or by having heat.
- If a cop sees a visible kid you gain ★. Cops with heat chase whoever they see and fine half your pocket money if they catch you.
- Heat drops one star for every 9 s that nobody is chasing you. Vision cones are drawn on the ground (blue when calm, red when hunting) and shorter at night.

### Side activities
Boot polish (timing bar, team bonus), coolie bags (heavy trunks need both brothers), gajra, bottles → kabadi, tiffin runs (₹40, plus ₹20 for speed), bricks to the hoist (₹10, raising Sawant's tower), beach balloons (buy 5 for ₹30, sell to tourists and kids at ₹12), gully cricket (4–7:30 PM, bet ₹20, score 12+ runs in 6 balls), temple langar (free meal 12–2:30).

### World
56×48 tiles, 4 signalled junctions (cars queue at reds), 34 pedestrians, 4 police patrols, Pakya at night, trains every ~60–80 in-game minutes, monsoon rain after Act 2, a save every night (localStorage).

---

## v0.6 update: the open city
**Design rule: nobody dies.** The usual city-sandbox verbs (steal, ram, flee) are rebuilt around being two children: people dive clear, a cop's grip is a dialogue, and being unseen is the power.

| System | Numbers (tuning lives in `game/city.js`) |
|---|---|
| Rides | scooter 8.6 / auto 7.0 / taxi 9.2 tiles/s top speed; footpath ×0.86, sand and dirt ×0.66, rain cuts grip to 55% |
| Fares | base ₹10 + 0.85 per tile; comfort scales 45–100%; on-time tip up to 35%; streak +12% each, max 5 |
| Heat | 0–5 stars; jeeps from 3 (max 3 of them); a star fades after 9 s unseen |
| Checks | d20 + stat (2–12) + (bond − 50)/15; nat 20 always wins, nat 1 always fails; advantage within 4 tiles of your brother |
| Aai stealth | seen at 6.2 tiles in lamplight, 2.7 in shadow, ×1.5 if running; hum lures within 9 tiles, 7 s cooldown |
| Flood | 125 s, 46 manholes, 4 falls, avenues push 0.75 tiles/s |

Known gaps: numbers are simulation-tested, not playtested; rival AI rubber-bands; the 3D view needs a frame-rate check on real low-end GPUs (it lowers its own quality when slow).
