import { describe, expect, it } from "vitest";
import { rewardFromRoll } from "./robin-reward";

describe("Robin reward distribution", () => {
  it("maps each roll to the stated probabilities", () => {
    const rewards = Array.from({ length: 100 }, (_, roll) => rewardFromRoll(roll, { five: 60, ten: 30, fifteen: 10 }));
    expect(rewards.filter((value) => value === 5)).toHaveLength(60);
    expect(rewards.filter((value) => value === 10)).toHaveLength(30);
    expect(rewards.filter((value) => value === 15)).toHaveLength(10);
  });
  it("refuses invalid rolls or probability settings", () => {
    expect(() => rewardFromRoll(100, { five: 60, ten: 30, fifteen: 10 })).toThrow();
    expect(() => rewardFromRoll(0, { five: 0, ten: 0, fifteen: 0 })).toThrow();
    expect(() => rewardFromRoll(5, { five: -1, ten: 51, fifteen: 50 })).toThrow();
  });
  it("can represent exactly equal chances without rounding", () => {
    expect([0, 1, 2].map((roll) => rewardFromRoll(roll, { five: 1, ten: 1, fifteen: 1 }))).toEqual([5, 10, 15]);
  });
});
