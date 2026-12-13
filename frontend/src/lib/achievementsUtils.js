import { getDaysUntilExpiry } from "./dateUtils.js";

/**
 * Computes live achievements, badges, XP, and level from user activity metrics.
 */
export function computeAchievementsState({
  foodItems = [],
  stats = {},
  savedRecipesCount = 0,
}) {
  const activeCount = foodItems.length;
  const freshCount = foodItems.filter((item) => {
    const daysLeft = getDaysUntilExpiry(item.expiryDate);
    return daysLeft === null || daysLeft >= 0;
  }).length;

  const itemsLogged = Math.max(stats.itemsLogged || 0, activeCount);
  const itemsConsumed = stats.itemsConsumed || 0;
  const donationsCount = stats.donationsCount || 0;
  const campaignsBacked = stats.campaignsBacked || 0;
  const freshRatio = activeCount > 0 ? Math.round((freshCount / activeCount) * 100) : 0;

  const achievements = [
    {
      id: "first-log",
      name: "Inventory Starter",
      description: "Log at least 5 food items into your tracker",
      current: itemsLogged,
      target: 5,
      progress: Math.min(100, Math.round((itemsLogged / 5) * 100)),
      completed: itemsLogged >= 5,
      xp: 100,
    },
    {
      id: "waste-reducer",
      name: "Zero-Waste Hero",
      description: "Consume 10 tracked items before they spoil",
      current: itemsConsumed,
      target: 10,
      progress: Math.min(100, Math.round((itemsConsumed / 10) * 100)),
      completed: itemsConsumed >= 10,
      xp: 200,
    },
    {
      id: "freshness-guardian",
      name: "Freshness Guardian",
      description: "Keep at least 80% of your active inventory non-expired",
      current: freshRatio,
      target: 80,
      progress: activeCount === 0 ? 0 : Math.min(100, Math.round((freshRatio / 80) * 100)),
      completed: activeCount > 0 && freshRatio >= 80,
      xp: 150,
    },
    {
      id: "food-donor",
      name: "Community Rescuer",
      description: "Donate 3 surplus food items to partner NGOs",
      current: donationsCount,
      target: 3,
      progress: Math.min(100, Math.round((donationsCount / 3) * 100)),
      completed: donationsCount >= 3,
      xp: 250,
    },
    {
      id: "recipe-explorer",
      name: "Leftover Chef",
      description: "Bookmark 3 recipes to turn surplus ingredients into meals",
      current: savedRecipesCount,
      target: 3,
      progress: Math.min(100, Math.round((savedRecipesCount / 3) * 100)),
      completed: savedRecipesCount >= 3,
      xp: 100,
    },
    {
      id: "campaign-supporter",
      name: "Sustainability Backer",
      description: "Support or launch 1 community crowdfunding campaign",
      current: campaignsBacked,
      target: 1,
      progress: Math.min(100, campaignsBacked >= 1 ? 100 : 0),
      completed: campaignsBacked >= 1,
      xp: 150,
    },
  ];

  const badges = [
    { id: "novice", name: "Starter", earned: itemsLogged >= 1, requirement: "Log 1 item" },
    { id: "tracker", name: "Tracker", earned: itemsLogged >= 5, requirement: "Log 5 items" },
    { id: "saver", name: "Food Saver", earned: itemsConsumed >= 3, requirement: "Use 3 items" },
    { id: "donor", name: "Donor", earned: donationsCount >= 1, requirement: "Donate 1 item" },
    {
      id: "champion",
      name: "Champion",
      earned: achievements.filter((a) => a.completed).length >= 4,
      requirement: "Complete 4 achievements",
    },
  ];

  const totalXp =
    itemsLogged * 10 +
    itemsConsumed * 25 +
    donationsCount * 40 +
    campaignsBacked * 30 +
    savedRecipesCount * 15 +
    achievements.reduce((sum, a) => sum + (a.completed ? a.xp : 0), 0);

  const xpPerLevel = 250;
  const level = Math.floor(totalXp / xpPerLevel) + 1;
  const levelProgressPct = Math.round(((totalXp % xpPerLevel) / xpPerLevel) * 100);

  return {
    achievements,
    badges,
    totalXp,
    level,
    levelProgressPct,
    metrics: {
      itemsLogged,
      itemsConsumed,
      donationsCount,
      campaignsBacked,
    },
  };
}
