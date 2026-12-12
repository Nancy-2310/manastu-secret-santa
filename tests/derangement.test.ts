import { describe, expect, it } from "vitest";
import { assertValidAssignments, generateAssignments, secureShuffle } from "@/lib/derangement";

describe("generateAssignments", () => {
  it("never assigns anyone to themselves and is a perfect 1:1 mapping (10,000 runs, sizes 3–40)", () => {
    for (let run = 0; run < 10_000; run++) {
      const n = 3 + (run % 38);
      const ids = Array.from({ length: n }, (_, i) => `p${i}`);
      const pairs = generateAssignments(ids);
      expect(pairs).toHaveLength(n);
      const givers = new Set(pairs.map((p) => p.giver));
      const receivers = new Set(pairs.map((p) => p.receiver));
      expect(givers.size).toBe(n);
      expect(receivers.size).toBe(n);
      for (const p of pairs) {
        expect(p.giver).not.toBe(p.receiver);
        expect(ids).toContain(p.receiver);
      }
    }
  });

  it("forms a single gift loop (no closed A↔B pairs) for 3+ people", () => {
    for (let run = 0; run < 2000; run++) {
      const ids = ["Nancy", "Alex", "Sarah", "Michael", "Emily", "Daniel"];
      const map = new Map(generateAssignments(ids).map((p) => [p.giver, p.receiver]));
      let cur = ids[0];
      const seen = new Set<string>();
      while (!seen.has(cur)) {
        seen.add(cur);
        cur = map.get(cur)!;
      }
      expect(seen.size).toBe(ids.length);
    }
  });

  it("is random: every valid recipient appears for a given giver", () => {
    const ids = ["A", "B", "C", "D", "E", "F"];
    const counts = new Map<string, number>();
    for (let i = 0; i < 6000; i++) {
      const r = generateAssignments(ids).find((p) => p.giver === "A")!.receiver;
      counts.set(r, (counts.get(r) ?? 0) + 1);
    }
    expect([...counts.keys()].sort()).toEqual(["B", "C", "D", "E", "F"]);
    for (const c of counts.values()) expect(c).toBeGreaterThan(900); // ~1200 expected each
  });

  it("rejects pools that are too small or contain duplicates", () => {
    expect(() => generateAssignments(["a", "b"])).toThrow(/At least 3/);
    expect(() => generateAssignments(["a", "a", "b"])).toThrow(/unique/);
  });

  it("validator catches self-assignment, duplicates and outsiders", () => {
    const ids = ["a", "b", "c"];
    expect(() => assertValidAssignments(ids, [{ giver: "a", receiver: "a" }, { giver: "b", receiver: "c" }, { giver: "c", receiver: "b" }])).toThrow(/themselves/);
    expect(() => assertValidAssignments(ids, [{ giver: "a", receiver: "b" }, { giver: "b", receiver: "b" }, { giver: "c", receiver: "a" }])).toThrow();
    expect(() => assertValidAssignments(ids, [{ giver: "a", receiver: "b" }, { giver: "b", receiver: "x" }, { giver: "c", receiver: "a" }])).toThrow(/pool/);
    expect(() => assertValidAssignments(ids, [{ giver: "a", receiver: "b" }, { giver: "b", receiver: "c" }])).toThrow(/exactly one/);
  });

  it("secureShuffle keeps all elements", () => {
    const a = [1, 2, 3, 4, 5, 6, 7];
    expect(secureShuffle(a).sort()).toEqual(a);
  });
});
