import { useEffect, useMemo, useState } from "react";
import { ref, onValue, update } from "firebase/database";
import { Moon, Sun } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { toast, ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";

import { logOut } from "@/authService";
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
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { database } from "@/firebaseConfig";
import { formatExpiryDate } from "@/lib/dateUtils";
import { useTheme } from "@/ThemeContext";
import { useAuth } from "@/UserContext";

const STATUS_STYLES = {
  Pending: "bg-yellow-100 text-yellow-800",
  Accepted: "bg-blue-100 text-blue-800",
  "Picked Up": "bg-green-100 text-green-800",
  Declined: "bg-red-100 text-red-800",
};

function NGOPage() {
  const [donations, setDonations] = useState([]);
  const [statusFilter, setStatusFilter] = useState("all");
  const { user } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const userId = user?.uid || null;
  const ngoEmail = user?.email || "";

  useEffect(() => {
    if (!userId) {
      setDonations([]);
      return;
    }

    const unsubGlobal = onValue(ref(database, "donations"), (snapshot) => {
      const items = [];
      snapshot.forEach((childSnapshot) => {
        const val = childSnapshot.val();
        if (val?.ngoId === userId) {
          items.push({ id: childSnapshot.key, ...val, source: "global" });
        }
      });
      items.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
      setDonations(items);
    });

    return () => unsubGlobal();
  }, [userId]);

  const filteredDonations = useMemo(() => {
    if (statusFilter === "all") return donations;
    return donations.filter((d) => d.status === statusFilter);
  }, [donations, statusFilter]);

  const handleStatusChange = async (donationId, newStatus) => {
    try {
      const payload = { status: newStatus, updatedAt: new Date().toISOString() };
      await update(ref(database, `donations/${donationId}`), payload);
      await update(ref(database, `ngos/${userId}/donations/${donationId}`), payload);
      toast.success(`Donation marked as ${newStatus}`);
    } catch (error) {
      toast.error("Failed to update donation: " + error.message);
    }
  };

  const handleLogout = async () => {
    try {
      await logOut();
      navigate("/");
    } catch (error) {
      toast.error("Error logging out: " + error.message);
    }
  };

  const pendingCount = donations.filter((d) => d.status === "Pending").length;
  const acceptedCount = donations.filter((d) => d.status === "Accepted").length;
  const completedCount = donations.filter((d) => d.status === "Picked Up").length;

  return (
    <div className="min-h-screen bg-background">
      <header className="flex flex-wrap min-h-16 items-center justify-between gap-3 px-4 py-2 border-b bg-card/85 backdrop-blur-sm">
        <div className="flex items-center gap-3">
          <img
            src="/icon.png"
            alt="GreenBite Logo"
            className="h-8 w-8 object-contain bg-primary p-1.5 rounded-lg shadow-sm"
          />
          <h1 className="text-xl sm:text-2xl font-bold text-primary">NGO Portal</h1>
        </div>
        <div className="flex items-center gap-2">
          {ngoEmail && (
            <div className="hidden sm:block bg-secondary px-3 py-1.5 rounded-md border">
              <span className="text-sm font-medium">{ngoEmail}</span>
            </div>
          )}
          <Button type="button" variant="ghost" size="icon" onClick={toggleTheme}>
            {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </Button>
          <Button variant="destructive" onClick={handleLogout}>
            Logout
          </Button>
        </div>
      </header>

      <div className="container mx-auto p-4 sm:p-6 space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm text-muted-foreground">Pending Requests</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-bold text-amber-600">{pendingCount}</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm text-muted-foreground">Accepted</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-bold text-blue-600">{acceptedCount}</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm text-muted-foreground">Picked Up</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-bold text-green-600">{completedCount}</p>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <CardTitle>Donation Requests ({filteredDonations.length})</CardTitle>
            <Tabs value={statusFilter} onValueChange={setStatusFilter}>
              <TabsList>
                <TabsTrigger value="all">All</TabsTrigger>
                <TabsTrigger value="Pending">Pending</TabsTrigger>
                <TabsTrigger value="Accepted">Accepted</TabsTrigger>
                <TabsTrigger value="Picked Up">Picked Up</TabsTrigger>
              </TabsList>
            </Tabs>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Item Name</TableHead>
                  <TableHead>Quantity</TableHead>
                  <TableHead>Expiry</TableHead>
                  <TableHead>Donor</TableHead>
                  <TableHead>Pickup Address</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredDonations.map((donation) => (
                  <TableRow key={donation.id}>
                    <TableCell className="font-medium">{donation.itemName}</TableCell>
                    <TableCell>
                      {donation.quantity || 1} {donation.unit || "pcs"}
                    </TableCell>
                    <TableCell>{formatExpiryDate(donation.expiryDate)}</TableCell>
                    <TableCell>{donation.donorName || donation.donorEmail || donation.donorId}</TableCell>
                    <TableCell className="max-w-xs truncate">
                      {donation.pickupAddress || "Not specified"}
                    </TableCell>
                    <TableCell>
                      <Badge className={STATUS_STYLES[donation.status] || "bg-secondary"}>
                        {donation.status}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-2">
                        {donation.status === "Pending" && (
                          <>
                            <Button
                              size="sm"
                              onClick={() => handleStatusChange(donation.id, "Accepted")}
                            >
                              Accept
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleStatusChange(donation.id, "Declined")}
                            >
                              Decline
                            </Button>
                          </>
                        )}
                        {donation.status === "Accepted" && (
                          <Button
                            size="sm"
                            onClick={() => handleStatusChange(donation.id, "Picked Up")}
                          >
                            Mark Picked Up
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
                {filteredDonations.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center py-8 text-muted-foreground">
                      No donation requests available
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
      <ToastContainer position="top-center" />
    </div>
  );
}

export default NGOPage;
