import { useEffect, useMemo, useState } from "react";
import { onValue, ref } from "firebase/database";
import {
  Award,
  ChefHat,
  HeartHandshake,
  Package,
  ShieldCheck,
  Sparkles,
  Star,
  TrendingUp,
} from "lucide-react";

import { AppShell } from "@/components/AppShell";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { database } from "@/firebaseConfig";
import { computeAchievementsState } from "@/lib/achievementsUtils";
import { useAuth } from "@/UserContext";

const ACHIEVEMENT_ICONS = {
  "first-log": <Package className="h-5 w-5" />,
  "waste-reducer": <TrendingUp className="h-5 w-5" />,
  "freshness-guardian": <ShieldCheck className="h-5 w-5" />,
  "food-donor": <HeartHandshake className="h-5 w-5" />,
  "recipe-explorer": <ChefHat className="h-5 w-5" />,
  "campaign-supporter": <Sparkles className="h-5 w-5" />,
};

const BADGE_COLORS = {
  novice: "text-yellow-500",
  tracker: "text-blue-500",
  saver: "text-green-500",
  donor: "text-purple-500",
  champion: "text-amber-500",
};

function Achievements() {
  const { user } = useAuth();
  const userId = user?.uid || null;

  const [foodItems, setFoodItems] = useState([]);
  const [stats, setStats] = useState({});
  const [savedRecipesCount, setSavedRecipesCount] = useState(0);

  useEffect(() => {
    if (!userId) {
      setFoodItems([]);
      setStats({});
      setSavedRecipesCount(0);
      return;
    }

    const unsubItems = onValue(ref(database, `users/${userId}/foodItems`), (snapshot) => {
      const items = [];
      snapshot.forEach((childSnapshot) => {
        items.push({ id: childSnapshot.key, ...childSnapshot.val() });
      });
      setFoodItems(items);
    });

    const unsubStats = onValue(ref(database, `users/${userId}/stats`), (snapshot) => {
      setStats(snapshot.val() || {});
    });

    const unsubRecipes = onValue(ref(database, `users/${userId}/savedRecipes`), (snapshot) => {
      setSavedRecipesCount(snapshot.exists() ? snapshot.size : 0);
    });

    return () => {
      unsubItems();
      unsubStats();
      unsubRecipes();
    };
  }, [userId]);

  const { achievements, badges, totalXp, level, levelProgressPct, metrics } = useMemo(
    () => computeAchievementsState({ foodItems, stats, savedRecipesCount }),
    [foodItems, stats, savedRecipesCount]
  );

  return (
    <AppShell title="Achievements">
      <div className="container mx-auto max-w-5xl space-y-6">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm text-muted-foreground">Items Logged</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold">{metrics.itemsLogged}</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm text-muted-foreground">Items Used</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold text-green-600">{metrics.itemsConsumed}</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm text-muted-foreground">Donations</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold text-blue-600">{metrics.donationsCount}</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm text-muted-foreground">Total XP</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold text-amber-600">{totalXp}</p>
            </CardContent>
          </Card>
        </div>

        <Tabs defaultValue="achievements">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="achievements">Achievements</TabsTrigger>
            <TabsTrigger value="badges">Badges</TabsTrigger>
          </TabsList>

          <TabsContent value="achievements">
            <Card>
              <CardHeader>
                <CardTitle>Your Sustainability Milestones</CardTitle>
                <CardDescription>
                  Progress updates live as you log, consume, cook, and donate food items.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ScrollArea className="h-[420px] w-full pr-4">
                  <div className="space-y-6">
                    {achievements.map((achievement) => (
                      <div key={achievement.id}>
                        <div className="flex items-center mb-2">
                          <div className="mr-4 p-2.5 bg-primary rounded-full text-primary-foreground">
                            {ACHIEVEMENT_ICONS[achievement.id] || <Award className="h-5 w-5" />}
                          </div>
                          <div className="flex-1">
                            <div className="flex items-center gap-2">
                              <h3 className="text-base font-semibold">{achievement.name}</h3>
                              <span className="text-xs text-muted-foreground">
                                ({achievement.current}/{achievement.target})
                              </span>
                            </div>
                            <p className="text-sm text-muted-foreground">
                              {achievement.description}
                            </p>
                          </div>
                          {achievement.completed ? (
                            <Badge className="ml-auto bg-green-600 text-white">Completed</Badge>
                          ) : (
                            <Badge variant="outline" className="ml-auto">
                              {achievement.progress}%
                            </Badge>
                          )}
                        </div>
                        <Progress value={achievement.progress} className="w-full" />
                      </div>
                    ))}
                  </div>
                </ScrollArea>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="badges">
            <Card>
              <CardHeader>
                <CardTitle>Earned Badges</CardTitle>
                <CardDescription>Unlock badges by reaching sustainability goals</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-4">
                  {badges.map((badge) => (
                    <div
                      key={badge.id}
                      className="flex flex-col items-center p-4 border rounded-lg text-center"
                    >
                      <div className={`mb-2 ${badge.earned ? "" : "opacity-30"}`}>
                        <Star className={`h-7 w-7 ${BADGE_COLORS[badge.id] || "text-primary"}`} />
                      </div>
                      <span className="text-sm font-medium">{badge.name}</span>
                      <span className="text-xs text-muted-foreground mt-1">
                        {badge.requirement}
                      </span>
                      {badge.earned ? (
                        <Badge variant="secondary" className="mt-2">
                          Earned
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="mt-2">
                          Locked
                        </Badge>
                      )}
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        <Card>
          <CardHeader>
            <CardTitle>Overall Level Progress</CardTitle>
            <CardDescription>
              Earn 250 XP per level by tracking items, preventing waste, and supporting the community.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-center space-x-4">
              <Award className="h-10 w-10 text-primary" />
              <div className="flex-1">
                <Progress value={levelProgressPct} className="w-full" />
              </div>
              <span className="text-lg font-semibold">Level {level}</span>
            </div>
            <p className="mt-2 text-sm text-muted-foreground">
              {totalXp} XP total · {250 - (totalXp % 250)} XP to Level {level + 1}
            </p>
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}

export default Achievements;
