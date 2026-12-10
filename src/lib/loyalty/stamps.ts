/**
 * The loyalty rule, in one place: "collect N stamps, get the reward".
 *
 * The database is the referee (add_stamps / redeem_reward do the real
 * counting, safely, see the Phase 3 migration). These functions describe the
 * same rule for the screens and the wallet cards, so everything shows the
 * same numbers.
 *
 * A card stores one number: `stamps`, the stamps collected since the last
 * reward. It may go past the goal (e.g. 9/10 + 2 coffees = 11): the reward is
 * then ready and 1 stamp is already counted for the next card.
 */

/** Most stamps one visit can give (same limit as the database). */
export const MAX_STAMPS_PER_VISIT = 10;

export type CardProgress = {
  /** Stamps collected since the last reward (can be more than `required`). */
  stamps: number;
  /** Stamps needed for one reward (2 to 20). */
  required: number;
  /** Stamps drawn as filled on the card: 0 to `required`. */
  filled: number;
  /** Stamps beyond a full card, kept for the next one ("+2"). */
  extra: number;
  /** Rewards the customer can take now. */
  rewardsAvailable: number;
  /** Stamps still missing before the next reward (0 when a reward is ready). */
  remaining: number;
  rewardReady: boolean;
};

function whole(value: number): number {
  return Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
}

export function cardProgress(stamps: number, required: number): CardProgress {
  const goal = Math.max(1, whole(required));
  const count = whole(stamps);
  const rewardsAvailable = Math.floor(count / goal);
  return {
    stamps: count,
    required: goal,
    filled: Math.min(count, goal),
    extra: Math.max(0, count - goal),
    rewardsAvailable,
    remaining: rewardsAvailable > 0 ? 0 : goal - count,
    rewardReady: rewardsAvailable > 0,
  };
}

/** "7/10", or "10/10 +2" when stamps go past a full card. */
export function stampsLabel(progress: CardProgress): string {
  const base = `${progress.filled}/${progress.required}`;
  return progress.extra > 0 ? `${base} +${progress.extra}` : base;
}

export function isValidStampCount(count: number): boolean {
  return Number.isInteger(count) && count >= 1 && count <= MAX_STAMPS_PER_VISIT;
}

/** Stamps after a visit that gives `count` stamps. */
export function stampsAfterVisit(stamps: number, count: number): number {
  if (!isValidStampCount(count)) {
    throw new RangeError(`A visit gives 1 to ${MAX_STAMPS_PER_VISIT} stamps, not ${count}`);
  }
  return whole(stamps) + count;
}

/** Stamps after giving one reward, or null when the card is not full yet. */
export function stampsAfterReward(stamps: number, required: number): number | null {
  const progress = cardProgress(stamps, required);
  return progress.rewardReady ? progress.stamps - progress.required : null;
}
