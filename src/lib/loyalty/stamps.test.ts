import { describe, expect, it } from "vitest";

import {
  cardProgress,
  isValidStampCount,
  MAX_STAMPS_PER_VISIT,
  stampsAfterReward,
  stampsAfterVisit,
  stampsLabel,
} from "./stamps";

describe("cardProgress", () => {
  it("new card: nothing filled, all stamps to go", () => {
    expect(cardProgress(0, 10)).toEqual({
      stamps: 0,
      required: 10,
      filled: 0,
      extra: 0,
      rewardsAvailable: 0,
      remaining: 10,
      rewardReady: false,
    });
  });

  it("half way", () => {
    expect(cardProgress(7, 10)).toMatchObject({ filled: 7, remaining: 3, rewardReady: false });
  });

  it("one stamp missing", () => {
    expect(cardProgress(9, 10)).toMatchObject({ filled: 9, remaining: 1, rewardReady: false });
  });

  it("exactly full: reward ready", () => {
    expect(cardProgress(10, 10)).toMatchObject({
      filled: 10,
      extra: 0,
      rewardsAvailable: 1,
      remaining: 0,
      rewardReady: true,
    });
  });

  it("past full: extra stamps are kept for the next card", () => {
    expect(cardProgress(12, 10)).toMatchObject({ filled: 10, extra: 2, rewardsAvailable: 1, remaining: 0 });
  });

  it("two full cards: two rewards", () => {
    expect(cardProgress(8, 4)).toMatchObject({ rewardsAvailable: 2, filled: 4, extra: 4 });
  });

  it("smallest and largest rules (2 and 20 stamps)", () => {
    expect(cardProgress(1, 2)).toMatchObject({ remaining: 1, rewardReady: false });
    expect(cardProgress(2, 2)).toMatchObject({ rewardReady: true });
    expect(cardProgress(19, 20)).toMatchObject({ remaining: 1 });
    expect(cardProgress(20, 20)).toMatchObject({ rewardReady: true });
  });

  it("never shows nonsense for bad input", () => {
    expect(cardProgress(-3, 10)).toMatchObject({ stamps: 0, filled: 0, remaining: 10 });
    expect(cardProgress(Number.NaN, 10)).toMatchObject({ stamps: 0 });
    expect(cardProgress(2.7, 10)).toMatchObject({ stamps: 2 });
    expect(cardProgress(3, 0)).toMatchObject({ required: 1, rewardsAvailable: 3 });
  });
});

describe("stampsLabel", () => {
  it("shows filled / required, and the extra stamps", () => {
    expect(stampsLabel(cardProgress(0, 10))).toBe("0/10");
    expect(stampsLabel(cardProgress(7, 10))).toBe("7/10");
    expect(stampsLabel(cardProgress(10, 10))).toBe("10/10");
    expect(stampsLabel(cardProgress(12, 10))).toBe("10/10 +2");
  });
});

describe("a visit", () => {
  it("adds 1 to 10 stamps", () => {
    expect(stampsAfterVisit(3, 1)).toBe(4);
    expect(stampsAfterVisit(9, 2)).toBe(11);
    expect(stampsAfterVisit(0, MAX_STAMPS_PER_VISIT)).toBe(10);
  });

  it("refuses 0, negative, too many or partial stamps", () => {
    for (const count of [0, -1, 11, 1.5, Number.NaN]) {
      expect(isValidStampCount(count)).toBe(false);
      expect(() => stampsAfterVisit(3, count)).toThrow(RangeError);
    }
  });
});

describe("giving the reward", () => {
  it("uses exactly one full card and keeps the extra stamps", () => {
    expect(stampsAfterReward(10, 10)).toBe(0);
    expect(stampsAfterReward(12, 10)).toBe(2);
    expect(stampsAfterReward(8, 4)).toBe(4);
  });

  it("is not possible before the card is full", () => {
    expect(stampsAfterReward(9, 10)).toBeNull();
    expect(stampsAfterReward(0, 10)).toBeNull();
  });

  it("a full cycle: 9 stamps, +2, reward, then 1 left for the next card", () => {
    const afterVisit = stampsAfterVisit(9, 2);
    expect(cardProgress(afterVisit, 10).rewardReady).toBe(true);
    const afterReward = stampsAfterReward(afterVisit, 10);
    expect(afterReward).toBe(1);
    expect(cardProgress(afterReward!, 10)).toMatchObject({ filled: 1, remaining: 9, rewardReady: false });
  });
});
