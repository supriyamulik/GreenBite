import { useEffect, useState } from "react";
import { onValue, ref, remove, set, update } from "firebase/database";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { API_URL, ML_API_URL, SQL_API_URL } from "@/config";
import { ROLES } from "@/constants/roles";
import { database } from "@/firebaseConfig";
import { useTheme } from "@/ThemeContext";
import { useAuth } from "@/UserContext";

const AdminDashboard = () => {
  const [users, setUsers] = useState([]);
  const [pendingNgos, setPendingNgos] = useState([]);
  const [approvedNgos, setApprovedNgos] = useState([]);
  const [tickets, setTickets] = useState([]);
  const [serviceHealth, setServiceHealth] = useState({
    email: "checking",
    ml: "checking",
    sql: "checking",
  });

  const { user } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  useEffect(() => {
    const unsubUsers = onValue(ref(database, "users"), (snapshot) => {
      const list = [];
      snapshot.forEach((childSnapshot) => {
        list.push({ id: childSnapshot.key, ...childSnapshot.val() });
      });
      setUsers(list);
    });

    const unsubPending = onValue(ref(database, "pendingNgos"), (snapshot) => {
      const list = [];
      snapshot.forEach((childSnapshot) => {
        list.push({ id: childSnapshot.key, ...childSnapshot.val() });
      });
      setPendingNgos(list);
    });

    const unsubApproved = onValue(ref(database, "ngos"), (snapshot) => {
      const list = [];
      snapshot.forEach((childSnapshot) => {
        list.push({ id: childSnapshot.key, ...childSnapshot.val() });
      });
      setApprovedNgos(list);
    });

    const unsubFeedback = onValue(ref(database, "feedback"), (snapshot) => {
      const list = [];
      snapshot.forEach((childSnapshot) => {
        list.push({ id: childSnapshot.key, ...childSnapshot.val() });
      });
      list.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
      setTickets(list);
    });

    Promise.all([
      fetch(`${API_URL}/health`).then((r) => (r.ok ? "online" : "offline")).catch(() => "offline"),
      fetch(`${ML_API_URL}/health`).then((r) => (r.ok ? "online" : "offline")).catch(() => "offline"),
      fetch(`${SQL_API_URL}/health`).then((r) => (r.ok ? "online" : "offline")).catch(() => "offline"),
    ]).then(([email, ml, sql]) => setServiceHealth({ email, ml, sql }));

    return () => {
      unsubUsers();
      unsubPending();
      unsubApproved();
      unsubFeedback();
    };
  }, []);

  const handleApproveNGO = async (ngo) => {
    try {
      const emailResponse = await fetch(`${API_URL}/api/send-approval-email`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: ngo.email,
          ngoName: ngo.name || ngo.organizationName || "Partner NGO",
        }),
      });

      if (!emailResponse.ok) {
        throw new Error(`Email service error: ${emailResponse.status}`);
      }

      const emailResult = await emailResponse.json();
      if (!emailResult.success) {
        throw new Error(emailResult.error || "Failed to send approval email");
      }

      await set(ref(database, `ngos/${ngo.id}`), {
        ...ngo,
        role: ROLES.NGO,
        approved: true,
        approvalDate: new Date().toISOString(),
        status: "approved",
      });

      await remove(ref(database, `pendingNgos/${ngo.id}`));
      toast.success(`NGO ${ngo.name || ngo.organizationName} approved and notified!`);
    } catch (error) {
      toast.error(`Failed to complete NGO approval: ${error.message}`);
    }
  };

  const handleDeleteNgo = async (ngoId, isPending) => {
    if (!window.confirm("Are you sure you want to delete this NGO?")) return;

    try {
      const path = `${isPending ? "pendingNgos" : "ngos"}/${ngoId}`;
      await remove(ref(database, path));
      toast.success("NGO deleted successfully!");
    } catch (error) {
      toast.error(`Failed to delete NGO: ${error.message}`);
    }
  };

  const handleResolveTicket = async (ticketId, currentStatus) => {
    const nextStatus = currentStatus === "Resolved" ? "Open" : "Resolved";
    try {
      await update(ref(database, `feedback/${ticketId}`), {
        status: nextStatus,
        updatedAt: new Date().toISOString(),
      });
      toast.success(`Ticket marked as ${nextStatus}`);
    } catch (error) {
      toast.error("Failed to update ticket: " + error.message);
    }
  };

  const handleLogout = async () => {
    try {
      await logOut();
      navigate("/role");
    } catch (error) {
      toast.error(`Failed to log out: ${error.message}`);
    }
  };

  const openTicketCount = tickets.filter((t) => (t.status || "Open") !== "Resolved").length;

  return (
    <div className="min-h-screen bg-background">
      <header className="flex flex-wrap min-h-16 items-center justify-between gap-3 px-4 py-2 border-b bg-card/85 backdrop-blur-sm">
        <div className="flex items-center gap-3">
          <img
            src="/icon.png"
            alt="GreenBite Logo"
            className="h-8 w-8 object-contain bg-primary p-1.5 rounded-lg shadow-sm"
          />
          <h1 className="text-xl sm:text-2xl font-bold text-primary">Admin Console</h1>
        </div>
        <div className="flex items-center gap-2">
          {user?.email && (
            <div className="hidden sm:block bg-secondary px-3 py-1.5 rounded-md border">
              <span className="text-sm font-medium">{user.email}</span>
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
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm text-muted-foreground">Total Users</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-bold text-blue-600">{users.length}</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm text-muted-foreground">Pending NGOs</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-bold text-amber-600">{pendingNgos.length}</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm text-muted-foreground">Approved NGOs</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-bold text-green-600">{approvedNgos.length}</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm text-muted-foreground">Open Tickets & APIs</CardTitle>
            </CardHeader>
            <CardContent className="space-y-1">
              <p className="text-2xl font-bold">{openTicketCount} open</p>
              <div className="flex gap-2 text-xs">
                <Badge variant={serviceHealth.email === "online" ? "secondary" : "destructive"}>
                  Email: {serviceHealth.email}
                </Badge>
                <Badge variant={serviceHealth.ml === "online" ? "secondary" : "destructive"}>
                  ML: {serviceHealth.ml}
                </Badge>
                <Badge variant={serviceHealth.sql === "online" ? "secondary" : "destructive"}>
                  SQL: {serviceHealth.sql}
                </Badge>
              </div>
            </CardContent>
          </Card>
        </div>

        <Tabs defaultValue="ngos">
          <TabsList>
            <TabsTrigger value="ngos">
              NGOs ({pendingNgos.length + approvedNgos.length})
            </TabsTrigger>
            <TabsTrigger value="users">Users ({users.length})</TabsTrigger>
            <TabsTrigger value="tickets">Support Tickets ({tickets.length})</TabsTrigger>
          </TabsList>

          <TabsContent value="ngos" className="space-y-6 mt-4">
            <Card>
              <CardHeader>
                <CardTitle>Pending NGOs ({pendingNgos.length})</CardTitle>
              </CardHeader>
              <CardContent className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead>Email</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {pendingNgos.map((ngo) => (
                      <TableRow key={ngo.id}>
                        <TableCell className="font-medium">{ngo.name}</TableCell>
                        <TableCell>{ngo.email}</TableCell>
                        <TableCell className="space-x-2">
                          <Button size="sm" onClick={() => handleApproveNGO(ngo)}>
                            Approve
                          </Button>
                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={() => handleDeleteNgo(ngo.id, true)}
                          >
                            Delete
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                    {pendingNgos.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={3} className="text-center py-6 text-muted-foreground">
                          No pending NGO requests
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Approved NGOs ({approvedNgos.length})</CardTitle>
              </CardHeader>
              <CardContent className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead>Email</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {approvedNgos.map((ngo) => (
                      <TableRow key={ngo.id}>
                        <TableCell className="font-medium">{ngo.name}</TableCell>
                        <TableCell>{ngo.email}</TableCell>
                        <TableCell>
                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={() => handleDeleteNgo(ngo.id, false)}
                          >
                            Remove
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                    {approvedNgos.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={3} className="text-center py-6 text-muted-foreground">
                          No approved NGOs yet
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="users" className="mt-4">
            <Card>
              <CardHeader>
                <CardTitle>Registered Users</CardTitle>
              </CardHeader>
              <CardContent className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead>Email</TableHead>
                      <TableHead>Role</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {users.map((entry) => (
                      <TableRow key={entry.id}>
                        <TableCell className="font-medium">{entry.name || "Unnamed"}</TableCell>
                        <TableCell>{entry.email}</TableCell>
                        <TableCell>
                          <Badge variant="outline">{entry.role || "user"}</Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                    {users.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={3} className="text-center py-6 text-muted-foreground">
                          No registered users yet
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="tickets" className="mt-4">
            <Card>
              <CardHeader>
                <CardTitle>User Feedback & Support Tickets</CardTitle>
              </CardHeader>
              <CardContent className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Subject</TableHead>
                      <TableHead>User</TableHead>
                      <TableHead>Message</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {tickets.map((ticket) => {
                      const status = ticket.status || "Open";
                      return (
                        <TableRow key={ticket.id}>
                          <TableCell className="font-medium">{ticket.subject}</TableCell>
                          <TableCell>{ticket.email || ticket.userId}</TableCell>
                          <TableCell className="max-w-sm truncate">{ticket.message}</TableCell>
                          <TableCell>
                            <Badge variant={status === "Resolved" ? "secondary" : "default"}>
                              {status}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleResolveTicket(ticket.id, status)}
                            >
                              {status === "Resolved" ? "Reopen" : "Mark Resolved"}
                            </Button>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                    {tickets.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={5} className="text-center py-6 text-muted-foreground">
                          No support tickets submitted yet
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
      <ToastContainer position="top-center" />
    </div>
  );
};

export default AdminDashboard;
