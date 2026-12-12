import { randomInt } from "node:crypto";

/**
 * Cryptographically secure Fisher–Yates shuffle (uses crypto.randomInt).
 */
export function secureShuffle<T>(items: readonly T[]): T[] {
  const a = items.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = randomInt(0, i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export type Pair<T> = { giver: T; receiver: T };

/**
 * Build a Secret Santa assignment for every participant.
 *
 * We securely shuffle the participants and then link each one to the next in
 * the shuffled order (the last links back to the first). The result is a single
 * gift-giving loop, which guarantees:
 *   - nobody gets themselves,
 *   - every participant gives exactly once and receives exactly once,
 *   - no closed pairs (A→B, B→A) when there are 3+ people, so knowing who has
 *     you never tells you who you have.
 */
export function generateAssignments<T>(ids: readonly T[]): Pair<T>[] {
  if (new Set(ids).size !== ids.length) throw new Error("Participant ids must be unique");
  if (ids.length < 3) throw new Error("At least 3 participants are needed for a Secret Santa draw");
  const order = secureShuffle(ids);
  const pairs = order.map((giver, i) => ({ giver, receiver: order[(i + 1) % order.length] }));
  assertValidAssignments(ids, pairs);
  return pairs;
}

/** Throws if the pairs are not a perfect derangement of `ids`. */
export function assertValidAssignments<T>(ids: readonly T[], pairs: readonly Pair<T>[]): void {
  const pool = new Set(ids);
  if (pairs.length !== pool.size) throw new Error("Every participant must have exactly one assignment");
  const givers = new Set<T>();
  const receivers = new Set<T>();
  for (const { giver, receiver } of pairs) {
    if (!pool.has(giver) || !pool.has(receiver)) throw new Error("Assignment outside the participant pool");
    if (giver === receiver) throw new Error("A participant was assigned to themselves");
    if (givers.has(giver)) throw new Error("A participant gives more than once");
    if (receivers.has(receiver)) throw new Error("A participant receives more than once");
    givers.add(giver);
    receivers.add(receiver);
  }
}
