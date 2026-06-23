# STUCK — Design Notes

A political-satire endless runner. You play **the Citizen**, stuck in the crossfire
between two fictional parties (EMP = red, CJP = orange) who are really fighting each
other. You can't win — you only survive "one more term." Built with Phaser 3 + TS,
geometry shapes only (prototype).

> Satire disclaimer ships in-game (BootScene). All parties/leaders/nation are
> fictional; commentary on political behaviour in general. Keep fire on behaviour
> (power abuse, corruption, broken promises) — never religion/caste/community.
> No real names, faces, logos, or emblems.

## Current mechanics (implemented)

- **Endless runner, free 2D movement.** The camera auto-advances forward on its own
  (`CAMERA.scrollSpeed`), decoupled from the player. The Citizen moves freely
  forward/back + left/right (WASD / arrows) within the view; idle players are carried
  forward by the scroll. **Dodge = Space**: short dash granting full damage immunity
  (i-frames), on a cooldown, and it **costs Livelihood** (`PLAYER.dodgeCost`) — the
  immunity isn't free, so spamming dodges drains your ability to live.
- **Crossfire, not a firing line.** Both parties fire from their flanks *across* the
  road at each other (`PROJECTILE.towardUs` blends the aim toward the Citizen so it
  also feels aimed at you); a few shots rain from ahead (`fromTopChance`). Volleys are
  random bursts (`burstMin/Max`) — chaos from many positions.
- **Homing.** Shots curve toward the Citizen when within `attractRadius`, harder the
  closer they get AND the lower **Sanity** is (`baseTurn + sanityBoost * (1 - sanity)`).
- **Potholes.** Dark craters on the road; touching one bogs down *only the Citizen*
  (`POTHOLE.slowFactor`) for `slowMs` — the world keeps moving. Dodging powers through.
- **Three meters.** Livelihood (drains fastest), Sanity (EMP hits + slow-mo fuel),
  Hope (CJP hits). Any hits 0 → game over. Score = terms survived.
- **Voting booth = term end.** A full-width cyan gate every `TERM.distance`; overlap it
  to cast → "Congratulations. Nothing changes. Term N begins." card → next term, the
  dominant party swaps. Fixed speed.
- **Slow-mo ability (bullet-time).** Hold **Shift** to slow the world to
  `SLOWMO.scale` (40%) while the Citizen stays responsive; drains **Sanity**
  (`drainPerSec`). Risk/reward: spending Sanity makes the homing more aggressive after.
  Blue tint + "◇ SLOW-MO ◇" banner while active.

All tunables live in `src/config/constants.ts`.

## Planned: ability / difficulty economy (risk ↔ reward)  — NEXT

Idea (from design discussion): between terms — at the election card / start of each
term — let the player **spend Truth and/or Vote charge to buy abilities and modes**
that tilt the risk/reward dial. Truth is currently a cosmetic Vote charge; this gives
it teeth and ties the resource to meaningful choices.

Sketch:

- **Currency:** banked **Truth** (and/or a charged **Vote**) accumulated during a term.
- **When:** a small "between terms" menu on the election card (before "Term N begins").
- **Buy EASIER (costs Truth) — lower risk, lower score multiplier:**
  - Extra slow-mo fuel / cheaper slow-mo this term.
  - Fewer potholes / reduced homing aggression.
  - A one-time shield (absorb N hits).
- **Buy HARDER (rewarded with Truth / score multiplier) — higher risk, higher reward:**
  - "Double crossfire," faster scroll, more potholes → bigger score multiplier and/or
    more Truth drops, feeding the secret **Receipts / Exposé** path (see GDD §7).
- **Tie-in to the secret ending:** choosing to *bank* Truth instead of spending it
  (the harder, riskier path) is exactly the GDD's Exposé mechanic — so this economy is
  the natural on-ramp to it.

Open questions: exact costs/curve, whether modes are per-term or persistent, how the
menu reads on the shareable "Nothing changes" card without diluting that beat.

## Deferred (per original GDD priority)

Full attack kits (5 per party), leaderboard, the hidden **Receipts** meter + **Exposé**
gauntlet, the two secret endings ("Half-Life" / "Heavy Lies the Crown"), real art/audio.
