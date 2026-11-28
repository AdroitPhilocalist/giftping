import { describe, expect, it } from "vitest";
import { playDawnChorus } from "./dawn-chorus";

describe("dawn chorus", () => {
  it("stays silent (and safe) when the environment has no Web Audio context", () => {
    // Server render, an old browser or a blocked context: the welcome must still work, just without sound.
    expect(playDawnChorus()).toBeNull();
  });
});
