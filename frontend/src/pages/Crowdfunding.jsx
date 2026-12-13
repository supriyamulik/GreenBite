import { useEffect, useMemo, useState } from "react";
import { differenceInDays } from "date-fns";
import { increment, onValue, push, ref, remove, set, update } from "firebase/database";
import { DollarSign, Heart, Search, Share2, Trash2 } from "lucide-react";
import { toast, ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";

import { AppShell } from "@/components/AppShell";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { database } from "@/firebaseConfig";
import { useAuth } from "@/UserContext";

function Crowdfunding() {
  const { user } = useAuth();
  const userId = user?.uid || null;

  const [campaigns, setCampaigns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [newCampaign, setNewCampaign] = useState({
    title: "",
    description: "",
    goal: "",
    durationDays: "30",
  });
  const [donationAmount, setDonationAmount] = useState("");
  const [openDialogId, setOpenDialogId] = useState(null);

  useEffect(() => {
    const campaignsRef = ref(database, "campaigns");
    const unsubscribe = onValue(
      campaignsRef,
      (snapshot) => {
        const loaded = [];
        snapshot.forEach((childSnapshot) => {
          loaded.push({ id: childSnapshot.key, ...childSnapshot.val() });
        });
        loaded.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
        setCampaigns(loaded);
        setLoading(false);
      },
      (error) => {
        console.error("Failed to load campaigns:", error.message);
        toast.error("Failed to load campaigns from database.");
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, []);

  const filteredCampaigns = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return campaigns;
    return campaigns.filter(
      (c) =>
        (c.title || "").toLowerCase().includes(q) ||
        (c.description || "").toLowerCase().includes(q)
    );
  }, [campaigns, searchQuery]);

  const handleCreateCampaign = async (e) => {
    e.preventDefault();
    if (!userId) {
      toast.error("Please sign in to create a campaign.");
      return;
    }

    const goalAmount = parseFloat(newCampaign.goal);
    const durationDays = parseInt(newCampaign.durationDays, 10) || 30;
    if (!newCampaign.title.trim() || !newCampaign.description.trim() || isNaN(goalAmount) || goalAmount <= 0) {
      toast.error("Please enter a valid campaign title, description, and goal.");
      return;
    }

    const creatorName = user?.displayName || user?.email?.split("@")[0] || "Community Member";
    const endsAt = new Date(Date.now() + durationDays * 86400000).toISOString();

    const campaignPayload = {
      title: newCampaign.title.trim(),
      description: newCampaign.description.trim(),
      goal: goalAmount,
      raised: 0,
      backers: 0,
      likes: 0,
      creatorId: userId,
      creatorName,
      endsAt,
      createdAt: new Date().toISOString(),
    };

    try {
      const newRef = push(ref(database, "campaigns"));
      await set(newRef, campaignPayload);
      await update(ref(database, `users/${userId}/stats`), {
        campaignsBacked: increment(1),
      });
      toast.success("Campaign created!");
      setNewCampaign({ title: "", description: "", goal: "", durationDays: "30" });
    } catch (error) {
      toast.error("Failed to create campaign: " + error.message);
    }
  };

  const handleDonate = async (campaign) => {
    const amount = parseFloat(donationAmount);
    if (isNaN(amount) || amount <= 0) {
      toast.error("Enter a valid donation amount.");
      return;
    }

    try {
      await update(ref(database, `campaigns/${campaign.id}`), {
        raised: (campaign.raised || 0) + amount,
        backers: (campaign.backers || 0) + 1,
      });

      if (userId) {
        await push(ref(database, `campaigns/${campaign.id}/pledges`), {
          userId,
          donorName: user?.displayName || user?.email?.split("@")[0] || "Supporter",
          amount,
          createdAt: new Date().toISOString(),
        });
        await update(ref(database, `users/${userId}/stats`), {
          campaignsBacked: increment(1),
        });
      }

      toast.success(`Thank you for pledging $${amount.toLocaleString()}!`);
    } catch (error) {
      toast.error("Could not process donation: " + error.message);
    }

    setDonationAmount("");
    setOpenDialogId(null);
  };

  const handleToggleLike = async (campaign) => {
    if (!userId) return;
    const likedBy = campaign.likedBy || {};
    const alreadyLiked = Boolean(likedBy[userId]);
    const nextLikes = Math.max(0, (campaign.likes || 0) + (alreadyLiked ? -1 : 1));

    try {
      await update(ref(database, `campaigns/${campaign.id}`), {
        likes: nextLikes,
        [`likedBy/${userId}`]: alreadyLiked ? null : true,
      });
    } catch (error) {
      toast.error("Could not update like: " + error.message);
    }
  };

  const handleDeleteCampaign = async (campaign) => {
    if (!window.confirm(`Delete campaign "${campaign.title}"?`)) return;
    try {
      await remove(ref(database, `campaigns/${campaign.id}`));
      toast.success("Campaign deleted.");
    } catch (error) {
      toast.error("Failed to delete campaign: " + error.message);
    }
  };

  const handleShare = async (campaign) => {
    const shareText = `Support "${campaign.title}" on GreenBite!`;
    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(window.location.href);
      }
      toast.success(`Link copied! ${shareText}`);
    } catch {
      toast.info(shareText);
    }
  };

  const getDaysRemaining = (campaign) => {
    if (campaign.endsAt) {
      return Math.max(0, differenceInDays(new Date(campaign.endsAt), new Date()));
    }
    return campaign.daysLeft ?? 30;
  };

  return (
    <AppShell title="Crowdfunding">
      <div className="container mx-auto max-w-6xl space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold">Community Crowdfunding</h1>
            <p className="text-muted-foreground text-sm">
              Launch and fund local food sustainability initiatives.
            </p>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search campaigns..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-8"
            />
          </div>
        </div>

        <Tabs defaultValue="browse" className="mb-8">
          <TabsList className="grid w-full grid-cols-2 max-w-md">
            <TabsTrigger value="browse">Browse Campaigns ({filteredCampaigns.length})</TabsTrigger>
            <TabsTrigger value="create">Create Campaign</TabsTrigger>
          </TabsList>

          <TabsContent value="browse" className="mt-6">
            {loading ? (
              <p className="text-muted-foreground py-8 text-center">Loading campaigns...</p>
            ) : filteredCampaigns.length === 0 ? (
              <Card>
                <CardContent className="py-10 text-center text-muted-foreground">
                  {campaigns.length === 0
                    ? "No active campaigns yet. Switch to Create Campaign to launch the first one!"
                    : "No campaigns match your search."}
                </CardContent>
              </Card>
            ) : (
              <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                {filteredCampaigns.map((campaign) => {
                  const creatorName = campaign.creatorName || "Community Member";
                  const progressPct = Math.min(
                    100,
                    Math.round(((campaign.raised || 0) / (campaign.goal || 1)) * 100)
                  );
                  const isLiked = Boolean(userId && campaign.likedBy?.[userId]);
                  const isOwner = Boolean(userId && campaign.creatorId === userId);

                  return (
                    <Card key={campaign.id} className="flex flex-col justify-between">
                      <CardHeader>
                        <div className="flex items-start justify-between gap-2">
                          <CardTitle className="text-lg">{campaign.title}</CardTitle>
                          {isOwner && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              onClick={() => handleDeleteCampaign(campaign)}
                              aria-label="Delete campaign"
                            >
                              <Trash2 className="h-4 w-4 text-destructive" />
                            </Button>
                          )}
                        </div>
                        <CardDescription>{campaign.description}</CardDescription>
                      </CardHeader>
                      <CardContent>
                        <Progress value={progressPct} className="mb-2" />
                        <div className="flex justify-between text-sm text-muted-foreground mb-3">
                          <span>${(campaign.raised || 0).toLocaleString()} raised</span>
                          <span>${(campaign.goal || 0).toLocaleString()} goal</span>
                        </div>
                        <div className="flex justify-between text-sm">
                          <span>{campaign.backers || 0} backers</span>
                          <span>{getDaysRemaining(campaign)} days left</span>
                        </div>
                      </CardContent>
                      <CardFooter className="flex justify-between items-center">
                        <div className="flex items-center space-x-2">
                          <Avatar className="h-8 w-8">
                            <AvatarFallback>{creatorName[0]?.toUpperCase() || "C"}</AvatarFallback>
                          </Avatar>
                          <span className="text-sm truncate max-w-[110px]">{creatorName}</span>
                        </div>
                        <div className="flex items-center space-x-1">
                          <Dialog
                            open={openDialogId === campaign.id}
                            onOpenChange={(open) => setOpenDialogId(open ? campaign.id : null)}
                          >
                            <DialogTrigger asChild>
                              <Button variant="outline" size="sm">
                                Donate
                              </Button>
                            </DialogTrigger>
                            <DialogContent>
                              <DialogHeader>
                                <DialogTitle>Donate to {campaign.title}</DialogTitle>
                                <DialogDescription>
                                  Enter the amount you wish to pledge.
                                </DialogDescription>
                              </DialogHeader>
                              <div className="flex items-center space-x-2">
                                <DollarSign className="text-muted-foreground" />
                                <Input
                                  type="number"
                                  min="1"
                                  placeholder="Amount"
                                  value={donationAmount}
                                  onChange={(e) => setDonationAmount(e.target.value)}
                                />
                              </div>
                              <DialogFooter>
                                <Button onClick={() => handleDonate(campaign)}>
                                  Confirm Donation
                                </Button>
                              </DialogFooter>
                            </DialogContent>
                          </Dialog>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleToggleLike(campaign)}
                            aria-label="Like campaign"
                          >
                            <Heart
                              className={`h-4 w-4 mr-1 ${
                                isLiked ? "fill-red-500 text-red-500" : ""
                              }`}
                            />
                            <span className="text-xs">{campaign.likes || 0}</span>
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleShare(campaign)}
                            aria-label="Share campaign"
                          >
                            <Share2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </CardFooter>
                    </Card>
                  );
                })}
              </div>
            )}
          </TabsContent>

          <TabsContent value="create" className="mt-6">
            <Card className="max-w-2xl">
              <CardHeader>
                <CardTitle>Create a New Campaign</CardTitle>
                <CardDescription>
                  Start a sustainability initiative for your community.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleCreateCampaign} className="space-y-4">
                  <div>
                    <Label htmlFor="title">Campaign Title</Label>
                    <Input
                      id="title"
                      value={newCampaign.title}
                      onChange={(e) => setNewCampaign({ ...newCampaign, title: e.target.value })}
                      required
                    />
                  </div>
                  <div>
                    <Label htmlFor="description">Description</Label>
                    <Textarea
                      id="description"
                      rows={4}
                      value={newCampaign.description}
                      onChange={(e) =>
                        setNewCampaign({ ...newCampaign, description: e.target.value })
                      }
                      required
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="goal">Funding Goal ($)</Label>
                      <Input
                        id="goal"
                        type="number"
                        min="1"
                        value={newCampaign.goal}
                        onChange={(e) => setNewCampaign({ ...newCampaign, goal: e.target.value })}
                        required
                      />
                    </div>
                    <div>
                      <Label htmlFor="duration">Duration (Days)</Label>
                      <Input
                        id="duration"
                        type="number"
                        min="1"
                        max="365"
                        value={newCampaign.durationDays}
                        onChange={(e) =>
                          setNewCampaign({ ...newCampaign, durationDays: e.target.value })
                        }
                        required
                      />
                    </div>
                  </div>
                  <Button type="submit">Create Campaign</Button>
                </form>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
      <ToastContainer position="top-right" />
    </AppShell>
  );
}

export default Crowdfunding;
