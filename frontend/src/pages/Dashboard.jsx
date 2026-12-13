import { useEffect, useMemo, useState } from "react";
import { onValue, ref } from "firebase/database";
import { Link, useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  CheckCircle2,
  ChefHat,
  HeartHandshake,
  Package,
  Plus,
  XCircle,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { AppShell } from "@/components/AppShell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { database } from "@/firebaseConfig";
import {
  formatExpiryDate,
  getDaysUntilExpiry,
  getExpiryStatus,
  parseExpiryDate,
} from "@/lib/dateUtils";
import { fetchSqlSummary } from "@/lib/sqlAudit";
import { useAuth } from "@/UserContext";

function DashboardPage() {
  const [foodItems, setFoodItems] = useState([]);
  const [userStats, setUserStats] = useState({ itemsConsumed: 0, donationsCount: 0 });
  const [loadingItems, setLoadingItems] = useState(true);
  const [sortType, setSortType] = useState("expiryDate");
  const [sqlSummary, setSqlSummary] = useState(undefined);

  const { user } = useAuth();
  const navigate = useNavigate();
  const userId = user?.uid || null;

  useEffect(() => {
    if (!userId) {
      setFoodItems([]);
      setUserStats({ itemsConsumed: 0, donationsCount: 0 });
      setLoadingItems(false);
      return;
    }

    const unsubItems = onValue(ref(database, `users/${userId}/foodItems`), (snapshot) => {
      const items = [];
      snapshot.forEach((childSnapshot) => {
        items.push({ id: childSnapshot.key, ...childSnapshot.val() });
      });
      setFoodItems(items);
      setLoadingItems(false);
    });

    const unsubStats = onValue(ref(database, `users/${userId}/stats`), (snapshot) => {
      const val = snapshot.val() || {};
      setUserStats({
        itemsConsumed: val.itemsConsumed || 0,
        donationsCount: val.donationsCount || 0,
      });
    });

    return () => {
      unsubItems();
      unsubStats();
    };
  }, [userId]);

  useEffect(() => {
    let active = true;
    fetchSqlSummary().then((summary) => {
      if (active) setSqlSummary(summary);
    });
    return () => {
      active = false;
    };
  }, [foodItems.length]);

  const { expiringSoon, expired, fresh, expiryAlerts, expiringNames } = useMemo(() => {
    let soon = 0;
    let exp = 0;
    const alerts = [];
    const namesForRecipes = [];

    foodItems.forEach((item) => {
      const daysLeft = getDaysUntilExpiry(item.expiryDate);
      if (daysLeft === null) return;

      if (daysLeft < 0) {
        exp += 1;
        alerts.push({
          id: item.id,
          name: item.name,
          message: `${item.name} expired ${Math.abs(daysLeft)} day${Math.abs(daysLeft) === 1 ? "" : "s"} ago`,
          type: "error",
        });
      } else if (daysLeft <= 7) {
        soon += 1;
        if (item.name) namesForRecipes.push(item.name.toLowerCase());
        alerts.push({
          id: item.id,
          name: item.name,
          message:
            daysLeft === 0
              ? `${item.name} expires today`
              : `${item.name} expires in ${daysLeft} day${daysLeft === 1 ? "" : "s"}`,
          type: "warning",
        });
      }
    });

    return {
      expiringSoon: soon,
      expired: exp,
      fresh: Math.max(0, foodItems.length - (soon + exp)),
      expiryAlerts: alerts,
      expiringNames: [...new Set(namesForRecipes)],
    };
  }, [foodItems]);

  const statusChartData = [
    { name: "Fresh", value: fresh, fill: "#16a34a" },
    { name: "Expiring Soon", value: expiringSoon, fill: "#eab308" },
    { name: "Expired", value: expired, fill: "#dc2626" },
  ];

  const categoryChartData = useMemo(() => {
    const counts = {};
    foodItems.forEach((item) => {
      const cat = item.category || "Other";
      counts[cat] = (counts[cat] || 0) + 1;
    });
    return Object.entries(counts).map(([name, value]) => ({ name, value }));
  }, [foodItems]);

  const sortedItems = useMemo(() => {
    return [...foodItems].sort((a, b) => {
      if (sortType === "name") return (a.name || "").localeCompare(b.name || "");
      if (sortType === "quantity") return (Number(b.quantity) || 0) - (Number(a.quantity) || 0);
      if (sortType === "expiryDate") {
        const dateA = parseExpiryDate(a.expiryDate)?.getTime() ?? Number.MAX_SAFE_INTEGER;
        const dateB = parseExpiryDate(b.expiryDate)?.getTime() ?? Number.MAX_SAFE_INTEGER;
        return dateA - dateB;
      }
      if (sortType === "recentlyAdded") {
        const dateA = parseExpiryDate(a.createdAt || a.addedDate)?.getTime() ?? 0;
        const dateB = parseExpiryDate(b.createdAt || b.addedDate)?.getTime() ?? 0;
        return dateB - dateA;
      }
      return 0;
    });
  }, [foodItems, sortType]);

  return (
    <AppShell
      title="Dashboard"
      actions={
        <div className="hidden sm:flex items-center gap-2">
          <Button size="sm" asChild>
            <Link to="/items">
              <Plus className="mr-1.5 h-4 w-4" />
              Add Item
            </Link>
          </Button>
          {expiringNames.length > 0 && (
            <Button
              size="sm"
              variant="outline"
              onClick={() =>
                navigate("/chatbot", { state: { preselectedIngredients: expiringNames } })
              }
            >
              <ChefHat className="mr-1.5 h-4 w-4" />
              Cook Expiring ({expiringNames.length})
            </Button>
          )}
        </div>
      }
    >
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Active Items
              </CardTitle>
              <Package className="h-4 w-4 text-blue-600" />
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-bold">{foodItems.length}</p>
              <p className="text-xs text-muted-foreground mt-1">{fresh} fresh items</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Expiring Soon
              </CardTitle>
              <AlertTriangle className="h-4 w-4 text-amber-500" />
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-bold text-amber-600">{expiringSoon}</p>
              <p className="text-xs text-muted-foreground mt-1">Within next 7 days</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Expired Items
              </CardTitle>
              <XCircle className="h-4 w-4 text-red-600" />
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-bold text-red-600">{expired}</p>
              <p className="text-xs text-muted-foreground mt-1">Requires attention</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Items Saved
              </CardTitle>
              <CheckCircle2 className="h-4 w-4 text-green-600" />
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-bold text-green-600">
                {userStats.itemsConsumed + userStats.donationsCount}
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                {userStats.itemsConsumed} used · {userStats.donationsCount} donated
              </p>
            </CardContent>
          </Card>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Freshness Breakdown</CardTitle>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={statusChartData}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                  <XAxis dataKey="name" />
                  <YAxis allowDecimals={false} />
                  <Tooltip />
                  <Bar dataKey="value" radius={[6, 6, 0, 0]}>
                    {statusChartData.map((entry) => (
                      <Cell key={entry.name} fill={entry.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Inventory by Category</CardTitle>
            </CardHeader>
            <CardContent>
              {categoryChartData.length > 0 ? (
                <ResponsiveContainer width="100%" height={260}>
                  <BarChart data={categoryChartData}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                    <XAxis dataKey="name" />
                    <YAxis allowDecimals={false} />
                    <Tooltip />
                    <Bar dataKey="value" fill="hsl(var(--primary))" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-[260px] flex items-center justify-center text-muted-foreground">
                  Add items to see your category distribution.
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Priority Alerts</CardTitle>
            <div className="flex gap-2">
              {expiringNames.length > 0 && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    navigate("/chatbot", { state: { preselectedIngredients: expiringNames } })
                  }
                >
                  <ChefHat className="mr-1.5 h-4 w-4" />
                  Find Recipes
                </Button>
              )}
              <Button size="sm" variant="outline" asChild>
                <Link to="/donations">
                  <HeartHandshake className="mr-1.5 h-4 w-4" />
                  Donate
                </Link>
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {expiryAlerts.length > 0 ? (
              <ul className="space-y-2">
                {expiryAlerts.map((alert) => (
                  <li
                    key={alert.id}
                    className={`flex items-center justify-between rounded-md border px-3 py-2 text-sm ${
                      alert.type === "error"
                        ? "border-red-200 bg-red-50 text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300"
                        : "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-300"
                    }`}
                  >
                    <span className="font-medium">{alert.message}</span>
                    {alert.type === "warning" && alert.name && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() =>
                          navigate("/chatbot", {
                            state: { preselectedIngredients: [alert.name.toLowerCase()] },
                          })
                        }
                      >
                        Recipes
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-muted-foreground">
                No expiring soon or expired items. Everything looks fresh!
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>SQL Audit Summary</CardTitle>
          </CardHeader>
          <CardContent>
            {sqlSummary === undefined ? (
              <p className="text-sm text-muted-foreground">Loading SQL audit summary...</p>
            ) : sqlSummary === null ? (
              <p className="text-sm text-muted-foreground">
                SQL audit service is currently unavailable. Core inventory tracking remains active.
              </p>
            ) : (sqlSummary.by_action?.length || 0) === 0 ? (
              <p className="text-sm text-muted-foreground">
                No SQL audit events recorded yet. Add, consume, or donate an item to log activity.
              </p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {sqlSummary.by_action.map((entry) => (
                  <div key={entry.action} className="rounded-lg border p-3">
                    <p className="text-xs uppercase text-muted-foreground">{entry.action}</p>
                    <p className="text-2xl font-bold">{entry.count}</p>
                    <p className="text-xs text-muted-foreground">
                      Total qty: {entry.total_quantity ?? 0}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <CardTitle>Your Food Inventory</CardTitle>
            <select
              value={sortType}
              onChange={(e) => setSortType(e.target.value)}
              className="p-2 border rounded-lg text-sm bg-background"
            >
              <option value="expiryDate">Sort by Expiry Date</option>
              <option value="name">Sort by Name</option>
              <option value="quantity">Sort by Quantity</option>
              <option value="recentlyAdded">Recently Added</option>
            </select>
          </CardHeader>

          <CardContent className="overflow-x-auto">
            {loadingItems ? (
              <p className="text-muted-foreground py-4">Loading inventory...</p>
            ) : sortedItems.length === 0 ? (
              <div className="py-6 text-center space-y-3">
                <p className="text-muted-foreground">
                  No food items in your inventory yet.
                </p>
                <Button asChild size="sm">
                  <Link to="/items">Add Your First Item</Link>
                </Button>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Food Item</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead>Quantity</TableHead>
                    <TableHead>Expiry Date</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {sortedItems.map((item) => {
                    const status = getExpiryStatus(item.expiryDate);
                    return (
                      <TableRow key={item.id}>
                        <TableCell className="font-medium">{item.name}</TableCell>
                        <TableCell>
                          <Badge variant="outline">{item.category || "Other"}</Badge>
                        </TableCell>
                        <TableCell>
                          {item.quantity} {item.unit || "pcs"}
                        </TableCell>
                        <TableCell>{formatExpiryDate(item.expiryDate)}</TableCell>
                        <TableCell>
                          <Badge className={status.color}>{status.label}</Badge>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}

export default DashboardPage;
