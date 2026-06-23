import { METERS, DAMAGE } from "../config/constants";

export type MeterKey = "livelihood" | "sanity" | "hope";

// The three things the Citizen can lose. If any hits zero, the run ends.
export default class Meters {
  livelihood: number = METERS.start;
  sanity: number = METERS.start;
  hope: number = METERS.start;

  get values(): Record<MeterKey, number> {
    return { livelihood: this.livelihood, sanity: this.sanity, hope: this.hope };
  }

  // Slow erosion just from being alive. Livelihood erodes faster.
  drain(dtSec: number): void {
    const base = METERS.passiveDrainPerSec * dtSec;
    this.livelihood = clamp(this.livelihood - base * DAMAGE.passiveLivelihoodMult);
    this.sanity = clamp(this.sanity - base);
    this.hope = clamp(this.hope - base);
  }

  hit(meter: MeterKey, amount: number): void {
    this[meter] = clamp(this[meter] - amount);
  }

  add(meter: MeterKey, amount: number): void {
    this[meter] = clamp(this[meter] + amount);
  }

  get isDead(): boolean {
    return this.livelihood <= 0 || this.sanity <= 0 || this.hope <= 0;
  }
}

function clamp(v: number): number {
  return Math.max(0, Math.min(METERS.max, v));
}
