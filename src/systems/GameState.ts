import type { Side } from "./Spawner";

// Snapshot the ArenaScene publishes to the registry each frame for the HUD.
export interface HudState {
  term: number;
  progress: number; // 0..1 distance toward this term's voting booth
  livelihood: number;
  sanity: number;
  hope: number;
  voteCharge: number; // 0..1
  dominant: Side;
  slowActive: boolean;
  phase: "playing" | "card" | "gameover";
}

export const HUD_KEY = "hud";
