# AGENTS.md — Context handoff for AI agents working on STUCK

Read this first. It transfers everything needed to continue development without
prior conversation context. Pair it with `DESIGN_NOTES.md` (design intent) — this
file is the *engineering* handoff.

---

## 1. What this project is

**STUCK** is a political-satire **endless runner** game. You play **the Citizen**,
caught in the crossfire between two fictional parties who are really fighting each
other. The thesis: *you can't win — you only survive "one more term."* The signature
beat is the election card: **"Congratulations. Nothing changes. Term N begins."**

- **Status:** working prototype, **geometry shapes only** (no art/audio assets yet).
- **Stack:** Vite + TypeScript + Phaser 3. No backend.
- **Genre mechanics:** Subway-Surfers-style auto-scrolling runner + bullet-hell dodging.

This started as a fixed-arena bullet-hell and **pivoted** to a vertical runner. Some
naming still reflects history (e.g. the main gameplay scene is `ArenaScene`).

---

## 2. Run / build / verify

```bash
npm install
npm run dev      # Vite dev server on http://localhost:5173
npm run build    # tsc (typecheck) + vite build — MUST pass before committing
```

- `.claude/launch.json` defines a preview server named `stuck-dev` (npm run dev, port 5173).
- **Always run `npm run build` after changes** — `tsconfig` is strict
  (`noUnusedLocals`, `noUnusedParameters`, `strict`). The build typechecks the whole
  `src/` tree; a green build is the baseline correctness gate.
- In dev only, the Phaser game is exposed as `window.game` (see `src/main.ts`,
  guarded by `import.meta.env.DEV`). Use it for inspection/testing.

---

## 3. Architecture

### Scene flow
```
BootScene  ──(any key/click)──▶  ArenaScene  ──launches──▶  UIScene (parallel overlay)
```
- **`BootScene`** — title, tagline, **satire disclaimer**, "press any key". No assets to load.
- **`ArenaScene`** — all gameplay: player, camera, spawning, collisions, term flow,
  election card, game over. This is where ~all logic lives.
- **`UIScene`** — runs in parallel via `scene.launch`. Draws the HUD (3 meter bars,
  Vote charge, term + progress, slow-mo banner). It does **not** own game state.

### Cross-scene data flow
`ArenaScene` publishes a `HudState` snapshot every frame into the Phaser **registry**
under key `HUD_KEY` (`"hud"`). `UIScene.update()` reads it. See
`src/systems/GameState.ts` for the `HudState` shape. This one-way registry channel is
the only coupling between the two scenes — keep it that way.

### Systems (plain classes owned by ArenaScene, each manages a physics group)
- **`Spawner`** — the crossfire. Fires party projectiles + applies homing.
- **`Truth`** — yellow diamond pickups that charge the Vote.
- **`Potholes`** — craters that slow only the player.
- **`Meters`** — the three meters + drain/damage logic (pure data, no Phaser).
- **`Player`** (in `objects/`) — the Citizen GameObject (extends `Phaser.GameObjects.Arc`).

Pattern: each system takes the scene + a couple of getter callbacks in its constructor,
exposes a `group`, and has `start()/stop()/cull()`. ArenaScene wires
`physics.add.overlap` between the player and each group, and calls `cull()` each frame.

---

## 4. File map

| File | Responsibility |
|---|---|
| `src/main.ts` | Phaser game config, scene list, `window.game` dev hook |
| `src/config/constants.ts` | **ALL tunables.** Start here to change feel. |
| `src/scenes/BootScene.ts` | Title + disclaimer |
| `src/scenes/ArenaScene.ts` | Core gameplay, camera, term flow, overlays (largest file) |
| `src/scenes/UIScene.ts` | HUD overlay, reads registry |
| `src/objects/Player.ts` | Citizen: 2D movement, dodge, slow-mo time-compensation |
| `src/systems/Spawner.ts` | Crossfire spawning + homing |
| `src/systems/Truth.ts` | Truth pickups |
| `src/systems/Potholes.ts` | Potholes (player-only slow) |
| `src/systems/Meters.ts` | Livelihood / Sanity / Hope data |
| `src/systems/GameState.ts` | `HudState` interface + `HUD_KEY` |
| `DESIGN_NOTES.md` | Design intent + roadmap |

---

## 5. Core mechanics → where they live

All values referenced are in `src/config/constants.ts`.

- **Movement (free 2D).** `Player.update()`. The player moves forward/back + left/right
  (`PLAYER.moveSpeed`). Clamped to the road (x) and the viewport (y).
- **Camera (decoupled auto-scroll).** `ArenaScene.update()` does
  `cameras.main.scrollY -= CAMERA.scrollSpeed * dtSec * ts`. **The camera is NOT glued
  to the player** — this is deliberate (see §6). Idle players are dragged forward by the
  viewport y-clamp.
- **Dodge.** Space. Grants i-frames (`PLAYER.dodgeIFramesMs`) → full immunity, and
  **costs Livelihood** (`PLAYER.dodgeCost`). Implemented via a `"dodge"` event the
  Player emits; ArenaScene listens and calls `meters.hit("livelihood", ...)`.
- **Slow-mo (bullet-time).** Hold Shift. `ArenaScene.updateSlowmo()`. Slows the world
  via `physics.world.timeScale = 1/SLOWMO.scale` (Arcade is **inverse**: 2.5 = 40% speed)
  and `time.timeScale = SLOWMO.scale` (clock is **direct**). The player stays responsive
  because `Player.setTimeComp(1/scale)` boosts its velocity to cancel the world slow.
  Drains **Sanity** (`SLOWMO.drainPerSec`). `resetTime()` restores scales on card/gameover.
- **Crossfire + homing.** `Spawner`. Shots launch from a party's flank ACROSS the road,
  aim blended toward the player by `PROJECTILE.towardUs`; some rain from ahead
  (`fromTopChance`); volleys are random bursts (`burstMin/Max`). `homingUpdate()` curves
  in-flight shots toward the player, harder the closer + the lower Sanity is.
- **Meters.** EMP hits → Sanity, CJP hits → Hope, passive drain hits Livelihood hardest
  (`DAMAGE`). Any meter at 0 → game over.
- **Term loop.** Each term = `TERM.distance` of camera travel ending at a full-width
  **voting booth** (physics overlap → `reachBooth()`). Reaching it → "Nothing changes"
  card (`buildCard`) → `startTerm(n+1)`; the **dominant party swaps** each term
  (`n % 2`). Fixed speed. Score = terms survived.

---

## 6. Non-obvious decisions (don't "fix" these without understanding them)

- **Camera is decoupled from the player on purpose.** Originally the camera followed the
  player and forward speed = player speed, so a pothole that slowed the player slowed the
  *whole world*. Decoupling (camera auto-scrolls; player moves freely within the view)
  was the explicit fix so **potholes slow only the Citizen** while the world keeps moving.
- **Arcade `physics.world.timeScale` is inverse** (value 2 = half speed), but
  `time.timeScale` (the clock) is direct (0.5 = half speed). The slow-mo code relies on
  this asymmetry — see `updateSlowmo()`. Verified empirically.
- **Player time-compensation.** During slow-mo the player's physics body is also slowed
  by the world timeScale; `setTimeComp` multiplies player velocity by `1/scale` to keep
  it moving at normal world speed (= bullet-time advantage). If you change `SLOWMO.scale`,
  the compensation auto-tracks it.
- **World Y decreases upward.** "Forward"/"ahead" = smaller (more negative) Y. The world
  is effectively infinite upward; objects are culled once below the camera. Booth/spawn
  positions are computed relative to `cameras.main.scrollY`.
- **Booth trigger is a physics overlap, not a Y check.** The booth spans the full road
  width so the player always overlaps it as it scrolls past, regardless of lane.
- **Both escape tools cost a different meter** (dodge→Livelihood, slow-mo→Sanity) by
  design — overusing either kills you a different way, reinforcing the theme.

---

## 7. Conventions

- **All tuning goes through `src/config/constants.ts`.** Do not scatter magic numbers in
  logic files. Groups: `GAME, ROAD, CAMERA, COLORS, PLAYER, METERS, DAMAGE, SLOWMO,
  PROJECTILE, POTHOLE, TRUTH, TERM`.
- **Geometry only.** Build visuals from `add.rectangle/circle/triangle/ellipse` +
  `Graphics`. No image assets yet. Color via `COLORS.*`.
- **TypeScript strict + no unused.** The build fails on unused locals/params. If you must
  keep an intentionally-unused ref, the codebase uses `void x;` sparingly.
- **Comments explain *why*, matching the existing density** — short, purposeful.
- **Satire safety constraints (hard rules):** parties/leaders/nation stay fictional;
  archetypal titles only; **no real names, faces, logos, or emblems**; keep the fire on
  political *behaviour* (power abuse, corruption, broken promises), never religion/caste/
  community. The in-game disclaimer (BootScene) must ship. Pseudonymous solo release intended.

---

## 8. Testing & verification (and the gotchas)

This project is verified by running it in a headless browser preview and inspecting via
`window.game`. Typical loop:

1. Reload the page, then dispatch a keydown to leave BootScene:
   `window.dispatchEvent(new KeyboardEvent('keydown', {keyCode:88, bubbles:true}))`.
2. Get the scene: `const a = window.game.scene.getScene('ArenaScene')`.
3. Inspect/poke state, e.g. `a.meters.sanity`, `a.player.x`, `a.spawner.group.getChildren().length`.

**Gotchas learned the hard way:**
- **Simulated `KeyboardEvent`s don't reliably set Phaser key state** in the headless
  browser (the constructor `keyCode` can come through as 0). To test movement/abilities,
  drive the key objects directly: `a.player.keys.w.isDown = true; a.player.update();` or
  set `a.slowKey.isDown = true` and call the relevant method.
- **An idle, uncontrolled player dies fast** (the crossfire is lethal). Between async
  eval round-trips the player often hits game over, invalidating tests. To get a stable
  state: `window.game.scene.pause('ArenaScene')`, then set `a.phase='playing'` and top up
  `a.meters.*` before testing. Re-`publish()` if you need the HUD to reflect forced state.
- **The election card / booth auto-advance (~2.6s)** is faster than screenshot round-trips;
  pause the scene and call `a.buildCard(...)` / position the camera manually to capture.
- After poking state, `location.reload()` to return to a clean title screen.

There is no automated test suite yet. `npm run build` is the only static gate.

---

## 9. Roadmap (what's next / deferred)

See `DESIGN_NOTES.md` for detail. In priority order:

1. **NEXT (designed, not built): Truth/Vote ability & difficulty economy.** A between-terms
   menu (on the election card) to spend banked Truth/Vote on abilities or risk/reward
   difficulty modes. This is the on-ramp to the secret Exposé ending.
2. Telegraphs for homing shots (brief aim-line on lock-on) — optional polish discussed.
3. Full attack kits (5 per party), leaderboard/persistent score.
4. The hidden **Receipts** meter + **Exposé** gauntlet + two secret endings
   ("Half-Life" / "Heavy Lies the Crown") — the GDD's climax.
5. Real art/audio.

---

## 10. Quick orientation checklist for a new agent

- [ ] Read this file + `DESIGN_NOTES.md`.
- [ ] `npm install && npm run dev`, open the preview, play a few terms.
- [ ] Skim `src/config/constants.ts` (the whole game's feel is here).
- [ ] Read `ArenaScene.ts` top-to-bottom (it orchestrates everything).
- [ ] Make changes, `npm run build`, verify in-browser per §8, then commit.
