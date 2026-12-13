import { useState, useEffect } from "react";
import { ref, get, update } from "firebase/database";
import { toast, ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";

import { AppShell } from "@/components/AppShell";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ROLES } from "@/constants/roles";
import { database } from "@/firebaseConfig";
import { useAuth } from "@/UserContext";

export default function Account() {
  const { user, role } = useAuth();
  const [isEditing, setIsEditing] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [profileData, setProfileData] = useState({
    name: "",
    email: "",
    address: "",
    contact: "",
  });

  const dbCollection = role === ROLES.NGO ? "ngos" : "users";

  useEffect(() => {
    if (!user?.uid) {
      setIsLoading(false);
      return;
    }

    let isMounted = true;
    const profileRef = ref(database, `${dbCollection}/${user.uid}`);

    get(profileRef)
      .then((snapshot) => {
        if (!isMounted) return;
        if (snapshot.exists()) {
          const data = snapshot.val();
          setProfileData({
            name: data.name || user.displayName || "",
            email: data.email || user.email || "",
            address: data.address || "",
            contact: data.contact || "",
          });
        } else {
          setProfileData((prev) => ({
            ...prev,
            name: user.displayName || "",
            email: user.email || "",
          }));
        }
      })
      .catch((error) => {
        console.error("Error fetching profile data:", error);
        toast.error("Failed to load profile data.");
      })
      .finally(() => {
        if (isMounted) setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [user?.uid, user?.displayName, user?.email, dbCollection]);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setProfileData((prevData) => ({
      ...prevData,
      [name]: value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!user?.uid) {
      toast.error("User not found.");
      return;
    }

    const profileRef = ref(database, `${dbCollection}/${user.uid}`);
    try {
      await update(profileRef, {
        name: profileData.name,
        email: profileData.email,
        address: profileData.address,
        contact: profileData.contact,
        updatedAt: new Date().toISOString(),
      });

      toast.success("Profile updated successfully!");
      setIsEditing(false);
    } catch (error) {
      console.error("Error updating profile:", error.message);
      toast.error("Error updating profile.");
    }
  };

  return (
    <AppShell title="Account">
      <Card className="w-full max-w-2xl mx-auto">
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-2xl font-bold">Profile</CardTitle>
          <Button onClick={() => setIsEditing(!isEditing)} disabled={isLoading}>
            {isEditing ? "Cancel" : "Edit Profile"}
          </Button>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <p className="text-muted-foreground py-4">Loading profile...</p>
          ) : (
            <>
              <div className="flex items-center space-x-4 mb-6">
                <Avatar className="w-20 h-20">
                  <AvatarImage src={user?.photoURL || undefined} alt="Profile picture" />
                  <AvatarFallback>
                    {profileData.name ? profileData.name.charAt(0).toUpperCase() : "?"}
                  </AvatarFallback>
                </Avatar>
                <div>
                  <h2 className="text-2xl font-bold">{profileData.name || "Unnamed User"}</h2>
                  <p className="text-muted-foreground">{profileData.email}</p>
                </div>
              </div>

              {isEditing ? (
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="name">Name</Label>
                    <Input
                      id="name"
                      name="name"
                      value={profileData.name}
                      onChange={handleInputChange}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="email">Email</Label>
                    <Input
                      id="email"
                      name="email"
                      type="email"
                      value={profileData.email}
                      onChange={handleInputChange}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="address">Address</Label>
                    <Input
                      id="address"
                      name="address"
                      value={profileData.address}
                      onChange={handleInputChange}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="contact">Contact</Label>
                    <Input
                      id="contact"
                      name="contact"
                      value={profileData.contact}
                      onChange={handleInputChange}
                    />
                  </div>
                  <Button type="submit">Save Changes</Button>
                </form>
              ) : (
                <div className="space-y-4">
                  <div>
                    <h3 className="font-semibold">Address</h3>
                    <p className="text-muted-foreground">
                      {profileData.address || "Not provided"}
                    </p>
                  </div>
                  <div>
                    <h3 className="font-semibold">Contact</h3>
                    <p className="text-muted-foreground">
                      {profileData.contact || "Not provided"}
                    </p>
                  </div>
                </div>
              )}
            </>
          )}
        </CardContent>
        <CardFooter>
          <p className="text-sm text-muted-foreground capitalize">Role: {role || "user"}</p>
        </CardFooter>
      </Card>
      <ToastContainer position="top-right" />
    </AppShell>
  );
}
