import assert from "node:assert/strict";
import test from "node:test";
import { computeAchievementsState } from "../src/lib/achievementsUtils.js";

test("computeAchievementsState starts at Level 1 with 0 XP for empty user", () => {
  const result = computeAchievementsState({
    foodItems: [],
    stats: {},
    savedRecipesCount: 0,
  });

  assert.equal(result.level, 1);
  assert.equal(result.totalXp, 0);
  assert.equal(result.badges.every((b) => !b.earned), true);
});

test("computeAchievementsState unlocks milestones and increases level dynamically", () => {
  const futureDate = new Date(Date.now() + 10 * 86400000);
  const foodItems = Array.from({ length: 5 }, (_, idx) => ({
    id: String(idx),
    name: `Item ${idx}`,
    expiryDate: futureDate,
  }));

  const result = computeAchievementsState({
    foodItems,
    stats: {
      itemsLogged: 5,
      itemsConsumed: 10,
      donationsCount: 3,
      campaignsBacked: 1,
    },
    savedRecipesCount: 3,
  });

  assert.equal(result.achievements.every((a) => a.completed), true);
  assert.equal(result.badges.every((b) => b.earned), true);
  assert.ok(result.level > 1);
  assert.ok(result.totalXp > 1000);
});
