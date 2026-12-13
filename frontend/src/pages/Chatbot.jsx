import { useEffect, useMemo, useState } from "react";
import { onValue, ref, remove, set } from "firebase/database";
import { useLocation } from "react-router-dom";
import { Bookmark, BookmarkCheck, Clock, ExternalLink, Sparkles } from "lucide-react";
import { toast, ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";

import { AppShell } from "@/components/AppShell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { SPOONACULAR_API_KEY } from "@/config";
import { database } from "@/firebaseConfig";
import { getDaysUntilExpiry } from "@/lib/dateUtils";
import { useAuth } from "@/UserContext";

function Chatbot() {
  const location = useLocation();
  const { user } = useAuth();
  const userId = user?.uid || null;

  const [inventoryIngredients, setInventoryIngredients] = useState([]);
  const [selectedIngredients, setSelectedIngredients] = useState(() => {
    const initial = location.state?.preselectedIngredients;
    return Array.isArray(initial) ? initial : [];
  });
  const [recipes, setRecipes] = useState([]);
  const [savedRecipes, setSavedRecipes] = useState([]);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    if (!userId) {
      setInventoryIngredients([]);
      setSavedRecipes([]);
      return;
    }

    const unsubItems = onValue(ref(database, `users/${userId}/foodItems`), (snapshot) => {
      const byName = new Map();
      snapshot.forEach((childSnapshot) => {
        const val = childSnapshot.val();
        const name = val?.name?.trim().toLowerCase();
        if (!name) return;
        const daysLeft = getDaysUntilExpiry(val.expiryDate);
        const isExpiring = daysLeft !== null && daysLeft >= 0 && daysLeft <= 7;
        const existing = byName.get(name);
        if (!existing || isExpiring) {
          byName.set(name, { name, isExpiring });
        }
      });
      setInventoryIngredients(Array.from(byName.values()));
    });

    const unsubSaved = onValue(ref(database, `users/${userId}/savedRecipes`), (snapshot) => {
      const loaded = [];
      snapshot.forEach((childSnapshot) => {
        loaded.push({ id: childSnapshot.key, ...childSnapshot.val() });
      });
      setSavedRecipes(loaded);
    });

    return () => {
      unsubItems();
      unsubSaved();
    };
  }, [userId]);

  const expiringIngredientNames = useMemo(
    () => inventoryIngredients.filter((item) => item.isExpiring).map((item) => item.name),
    [inventoryIngredients]
  );

  const savedIds = useMemo(
    () => new Set(savedRecipes.map((r) => String(r.id))),
    [savedRecipes]
  );

  const toggleIngredient = (ingredient) => {
    setSelectedIngredients((prev) =>
      prev.includes(ingredient)
        ? prev.filter((item) => item !== ingredient)
        : [...prev, ingredient]
    );
  };

  const selectExpiringItems = () => {
    if (expiringIngredientNames.length === 0) {
      toast.info("No items are expiring within 7 days.");
      return;
    }
    setSelectedIngredients(expiringIngredientNames);
  };

  const fetchRecipes = async () => {
    if (selectedIngredients.length === 0) return;

    if (!SPOONACULAR_API_KEY) {
      setErrorMessage(
        "Spoonacular API key is missing. Add VITE_SPOONACULAR_API_KEY to frontend/.env."
      );
      return;
    }

    setLoading(true);
    setErrorMessage("");
    const ingredientString = encodeURIComponent(selectedIngredients.join(","));
    const url = `https://api.spoonacular.com/recipes/findByIngredients?ingredients=${ingredientString}&number=6&ranking=1&apiKey=${SPOONACULAR_API_KEY}`;

    try {
      const response = await fetch(url);
      const data = await response.json();

      if (!response.ok || !Array.isArray(data)) {
        throw new Error(data?.message || `API request failed (${response.status})`);
      }

      const fullRecipes = await Promise.all(
        data.map(async (recipe) => {
          try {
            const detailsResponse = await fetch(
              `https://api.spoonacular.com/recipes/${recipe.id}/information?apiKey=${SPOONACULAR_API_KEY}`
            );
            const details = await detailsResponse.json();
            return {
              ...recipe,
              sourceUrl: details?.sourceUrl || null,
              readyInMinutes: details?.readyInMinutes || null,
            };
          } catch {
            return { ...recipe, sourceUrl: null, readyInMinutes: null };
          }
        })
      );

      setRecipes(fullRecipes);
    } catch (error) {
      console.error("Error fetching recipes:", error);
      setRecipes([]);
      setErrorMessage(error?.message || "Failed to fetch recipes. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const toggleSaveRecipe = async (recipe) => {
    if (!userId) return;
    const recipeKey = String(recipe.id);
    const recipeRef = ref(database, `users/${userId}/savedRecipes/${recipeKey}`);

    try {
      if (savedIds.has(recipeKey)) {
        await remove(recipeRef);
        toast.info("Removed from saved recipes");
      } else {
        await set(recipeRef, {
          id: recipe.id,
          title: recipe.title,
          image: recipe.image || null,
          sourceUrl: recipe.sourceUrl || null,
          readyInMinutes: recipe.readyInMinutes || null,
          savedAt: new Date().toISOString(),
        });
        toast.success("Recipe saved!");
      }
    } catch (error) {
      toast.error("Could not update saved recipes: " + error.message);
    }
  };

  return (
    <AppShell title="Recipe Generator">
      <div className="space-y-6">
        <Tabs defaultValue="discover">
          <TabsList>
            <TabsTrigger value="discover">Discover Recipes</TabsTrigger>
            <TabsTrigger value="saved">Saved Recipes ({savedRecipes.length})</TabsTrigger>
          </TabsList>

          <TabsContent value="discover" className="space-y-6 mt-4">
            <Card>
              <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <CardTitle>Select Ingredients from Your Inventory</CardTitle>
                {expiringIngredientNames.length > 0 && (
                  <Button type="button" variant="outline" size="sm" onClick={selectExpiringItems}>
                    <Sparkles className="mr-1.5 h-4 w-4 text-amber-500" />
                    Select Expiring ({expiringIngredientNames.length})
                  </Button>
                )}
              </CardHeader>
              <CardContent>
                {inventoryIngredients.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {inventoryIngredients.map(({ name, isExpiring }) => (
                      <Button
                        key={name}
                        type="button"
                        variant={selectedIngredients.includes(name) ? "default" : "outline"}
                        className="capitalize gap-2"
                        onClick={() => toggleIngredient(name)}
                      >
                        <span>{name}</span>
                        {isExpiring && (
                          <Badge className="bg-amber-400 text-black text-[10px] px-1.5 py-0">
                            Soon
                          </Badge>
                        )}
                      </Button>
                    ))}
                  </div>
                ) : (
                  <p className="text-muted-foreground">
                    No ingredients available. Add food items first to generate recipes.
                  </p>
                )}
                <div className="mt-4 flex items-center gap-3">
                  <Button
                    type="button"
                    onClick={fetchRecipes}
                    disabled={selectedIngredients.length === 0 || loading}
                  >
                    {loading ? "Searching..." : `Get Recipes (${selectedIngredients.length})`}
                  </Button>
                  {selectedIngredients.length > 0 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setSelectedIngredients([])}
                    >
                      Clear
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Suggested Recipes</CardTitle>
              </CardHeader>
              <CardContent>
                {errorMessage && (
                  <div className="mb-4 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
                    {errorMessage}
                  </div>
                )}

                {loading ? (
                  <div className="flex justify-center items-center py-8">
                    <p className="text-muted-foreground animate-pulse text-lg">
                      Finding recipes for your ingredients...
                    </p>
                  </div>
                ) : recipes.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                    {recipes.map((recipe) => {
                      const isSaved = savedIds.has(String(recipe.id));
                      return (
                        <Card key={recipe.id} className="overflow-hidden flex flex-col justify-between">
                          {recipe.image && (
                            <img
                              src={recipe.image}
                              alt={recipe.title}
                              className="h-44 w-full object-cover"
                            />
                          )}
                          <CardHeader className="pb-2">
                            <CardTitle className="text-base leading-snug">{recipe.title}</CardTitle>
                          </CardHeader>
                          <CardContent className="space-y-3">
                            <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
                              {recipe.usedIngredientCount != null && (
                                <Badge variant="secondary">
                                  Uses {recipe.usedIngredientCount}
                                </Badge>
                              )}
                              {recipe.missedIngredientCount != null && (
                                <Badge variant="outline">
                                  Needs {recipe.missedIngredientCount} more
                                </Badge>
                              )}
                              {recipe.readyInMinutes && (
                                <span className="inline-flex items-center gap-1">
                                  <Clock className="h-3.5 w-3.5" />
                                  {recipe.readyInMinutes}m
                                </span>
                              )}
                            </div>
                            <div className="flex items-center justify-between pt-1">
                              {recipe.sourceUrl ? (
                                <Button size="sm" asChild>
                                  <a
                                    href={recipe.sourceUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                  >
                                    View Recipe
                                    <ExternalLink className="ml-1.5 h-3.5 w-3.5" />
                                  </a>
                                </Button>
                              ) : (
                                <span className="text-xs text-muted-foreground">
                                  Source link unavailable
                                </span>
                              )}
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                onClick={() => toggleSaveRecipe(recipe)}
                                aria-label={isSaved ? "Remove saved recipe" : "Save recipe"}
                              >
                                {isSaved ? (
                                  <BookmarkCheck className="h-4 w-4 text-primary" />
                                ) : (
                                  <Bookmark className="h-4 w-4" />
                                )}
                              </Button>
                            </div>
                          </CardContent>
                        </Card>
                      );
                    })}
                  </div>
                ) : (
                  <div className="text-center py-6">
                    <p className="text-muted-foreground">
                      Select ingredients above and click Get Recipes to discover meals!
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="saved" className="mt-4">
            <Card>
              <CardHeader>
                <CardTitle>Your Saved Recipes</CardTitle>
              </CardHeader>
              <CardContent>
                {savedRecipes.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                    {savedRecipes.map((recipe) => (
                      <Card key={recipe.id} className="overflow-hidden flex flex-col justify-between">
                        {recipe.image && (
                          <img
                            src={recipe.image}
                            alt={recipe.title}
                            className="h-40 w-full object-cover"
                          />
                        )}
                        <CardHeader className="pb-2">
                          <CardTitle className="text-base">{recipe.title}</CardTitle>
                        </CardHeader>
                        <CardContent className="flex items-center justify-between">
                          {recipe.sourceUrl ? (
                            <Button size="sm" asChild>
                              <a
                                href={recipe.sourceUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                              >
                                Open Recipe
                                <ExternalLink className="ml-1.5 h-3.5 w-3.5" />
                              </a>
                            </Button>
                          ) : (
                            <span className="text-xs text-muted-foreground">Saved</span>
                          )}
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => toggleSaveRecipe(recipe)}
                          >
                            Remove
                          </Button>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                ) : (
                  <p className="text-muted-foreground py-4">
                    No saved recipes yet. Bookmark any recipe from the Discover tab.
                  </p>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
      <ToastContainer position="top-right" />
    </AppShell>
  );
}

export default Chatbot;
