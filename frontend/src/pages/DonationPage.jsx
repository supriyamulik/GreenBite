import { useEffect, useState } from "react";
import { get, increment, onValue, push, ref, set, update } from "firebase/database";
import { toast, ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";

import { AppShell } from "@/components/AppShell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { database } from "@/firebaseConfig";
import { formatExpiryDate } from "@/lib/dateUtils";
import { logFoodEvent } from "@/lib/sqlAudit";
import { useAuth } from "@/UserContext";

const STATUS_BADGE = {
  Pending: "bg-yellow-100 text-yellow-800",
  Accepted: "bg-blue-100 text-blue-800",
  "Picked Up": "bg-green-100 text-green-800",
  Declined: "bg-red-100 text-red-800",
};

function DonationPage() {
  const [foodItems, setFoodItems] = useState([]);
  const [ngos, setNgos] = useState([]);
  const [myDonations, setMyDonations] = useState([]);
  const [selectedNgo, setSelectedNgo] = useState("");
  const [pickupAddress, setPickupAddress] = useState("");
  const { user } = useAuth();
  const userId = user?.uid || null;

  useEffect(() => {
    if (!userId) {
      setFoodItems([]);
      setMyDonations([]);
      return;
    }

    get(ref(database, `users/${userId}`)).then((snapshot) => {
      if (snapshot.exists() && snapshot.val().address) {
        setPickupAddress(snapshot.val().address);
      }
    }).catch(() => {});

    const unsubItems = onValue(ref(database, `users/${userId}/foodItems`), (snapshot) => {
      const items = [];
      snapshot.forEach((childSnapshot) => {
        items.push({ id: childSnapshot.key, ...childSnapshot.val() });
      });
      setFoodItems(items);
    });

    const unsubNgos = onValue(ref(database, "ngos"), (snapshot) => {
      const ngosList = [];
      snapshot.forEach((childSnapshot) => {
        ngosList.push({ id: childSnapshot.key, ...childSnapshot.val() });
      });
      setNgos(ngosList);
    });

    const unsubDonations = onValue(ref(database, "donations"), (snapshot) => {
      const mine = [];
      snapshot.forEach((childSnapshot) => {
        const val = childSnapshot.val();
        if (val?.donorId === userId) {
          mine.push({ id: childSnapshot.key, ...val });
        }
      });
      mine.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
      setMyDonations(mine);
    });

    return () => {
      unsubItems();
      unsubNgos();
      unsubDonations();
    };
  }, [userId]);

  const handleDonate = async (item) => {
    if (!selectedNgo) {
      toast.error("Please select an NGO to donate to.");
      return;
    }

    const targetNgo = ngos.find((n) => n.id === selectedNgo);
    const donationRef = push(ref(database, "donations"));
    const donationId = donationRef.key;
    const payload = {
      donorId: userId,
      donorName: user?.displayName || user?.email?.split("@")[0] || "Donor",
      donorEmail: user?.email || "",
      ngoId: selectedNgo,
      ngoName: targetNgo?.name || "Partner NGO",
      itemId: item.id,
      itemName: item.name,
      quantity: item.quantity || 1,
      unit: item.unit || "pcs",
      expiryDate: item.expiryDate || null,
      pickupAddress: pickupAddress.trim() || "Not specified",
      status: "Pending",
      createdAt: new Date().toISOString(),
    };

    try {
      await set(donationRef, payload);
      await set(ref(database, `ngos/${selectedNgo}/donations/${donationId}`), payload);
      await update(ref(database, `users/${userId}/foodItems/${item.id}`), {
        status: "In Progress",
      });
      await update(ref(database, `users/${userId}/stats`), {
        donationsCount: increment(1),
      });
      logFoodEvent({
        item_name: item.name,
        category: item.category || "Other",
        action: "donated",
        quantity: Number(item.quantity) || 1,
        actor_email: user?.email || "",
      });
      toast.success("Donation request sent successfully!");
    } catch (error) {
      toast.error("Failed to donate item: " + error.message);
    }
  };

  return (
    <AppShell title="NGO Donations">
      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Donate Surplus Food</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="ngo-select">Select Approved NGO</Label>
                <select
                  id="ngo-select"
                  className="border rounded-md px-3 py-2 w-full bg-background text-sm"
                  value={selectedNgo}
                  onChange={(e) => setSelectedNgo(e.target.value)}
                >
                  <option value="">Select NGO</option>
                  {ngos.map((ngo) => (
                    <option key={ngo.id} value={ngo.id}>
                      {ngo.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="pickup-address">Pickup Address / Note</Label>
                <Input
                  id="pickup-address"
                  placeholder="Enter pickup address or instructions"
                  value={pickupAddress}
                  onChange={(e) => setPickupAddress(e.target.value)}
                />
              </div>
            </div>

            <div className="overflow-x-auto rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Food Item</TableHead>
                    <TableHead>Quantity</TableHead>
                    <TableHead>Expiry Date</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {foodItems.map((item) => {
                    const status = item.status || "Available";
                    const isInProgress = status === "In Progress" || status === "Accepted";

                    return (
                      <TableRow key={item.id}>
                        <TableCell className="font-medium">{item.name}</TableCell>
                        <TableCell>
                          {item.quantity} {item.unit || "pcs"}
                        </TableCell>
                        <TableCell>{formatExpiryDate(item.expiryDate)}</TableCell>
                        <TableCell>
                          <Badge
                            className={
                              isInProgress
                                ? "bg-yellow-100 text-yellow-800"
                                : "bg-green-100 text-green-800"
                            }
                          >
                            {status}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <Button
                            size="sm"
                            onClick={() => handleDonate(item)}
                            disabled={isInProgress || !selectedNgo}
                          >
                            {isInProgress ? "Requested" : "Donate"}
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                  {foodItems.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={5} className="text-center py-6 text-muted-foreground">
                        No food items available to donate.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Your Donation History ({myDonations.length})</CardTitle>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Item</TableHead>
                  <TableHead>NGO</TableHead>
                  <TableHead>Quantity</TableHead>
                  <TableHead>Pickup Address</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {myDonations.map((donation) => (
                  <TableRow key={donation.id}>
                    <TableCell className="font-medium">{donation.itemName}</TableCell>
                    <TableCell>{donation.ngoName || "Partner NGO"}</TableCell>
                    <TableCell>
                      {donation.quantity || 1} {donation.unit || "pcs"}
                    </TableCell>
                    <TableCell className="max-w-xs truncate">{donation.pickupAddress}</TableCell>
                    <TableCell>
                      <Badge className={STATUS_BADGE[donation.status] || "bg-secondary"}>
                        {donation.status}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
                {myDonations.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center py-6 text-muted-foreground">
                      No donations submitted yet.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
      <ToastContainer position="top-right" />
    </AppShell>
  );
}

export default DonationPage;
