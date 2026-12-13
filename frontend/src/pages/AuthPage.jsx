import { useCallback, useEffect, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import {
  getRedirectResult,
  signInWithPopup,
  signInWithRedirect,
} from "firebase/auth";
import { ref, set, get } from "firebase/database";
import { ToastContainer, toast } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";

import { signIn, signUp, logOut } from "@/authService";
import { auth, database, provider } from "@/firebaseConfig";
import { ROLES } from "@/constants/roles";
import { useAuth } from "@/UserContext";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

const PENDING_ROLE_STORAGE_KEY = "greenbite_pending_oauth_role";

const POPUP_FALLBACK_CODES = new Set([
  "auth/popup-blocked",
  "auth/popup-closed-by-user",
  "auth/cancelled-popup-request",
  "auth/operation-not-supported-in-this-environment",
]);

const ROLE_LABELS = {
  [ROLES.USER]: "User Authentication",
  [ROLES.NGO]: "NGO Authentication",
  [ROLES.ADMIN]: "Admin Authentication",
};

const ROLE_DESCRIPTIONS = {
  [ROLES.USER]: "Manage your food inventory, expiry alerts, and donations.",
  [ROLES.NGO]: "Manage NGO donations and food rescue requests.",
  [ROLES.ADMIN]: "Sign in with an administrator account.",
};

function formatAuthError(error, fallback) {
  const message = error?.message || fallback;
  if (message.toLowerCase().includes("permission denied")) {
    return "Firebase Realtime Database permission denied. Your Firebase RTDB security rules are blocking reads/writes (often caused by expired test-mode rules in Firebase Console).";
  }
  return message;
}

const AuthPage = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { refreshRole } = useAuth();
  const [isLoading, setIsLoading] = useState(false);
  const [authError, setAuthError] = useState("");

  const role =
    location.state?.role ||
    sessionStorage.getItem(PENDING_ROLE_STORAGE_KEY) ||
    ROLES.USER;

  const completeGoogleAuth = useCallback(
    async (user, targetRole) => {
      if (targetRole === ROLES.NGO) {
        const ngoData = await get(ref(database, `ngos/${user.uid}`));
        if (ngoData.exists() && ngoData.val().approved !== false) {
          await refreshRole();
          toast.success("Logged in with Google successfully");
          navigate("/ngo");
          return;
        }

        const pendingNgoRef = ref(database, `pendingNgos/${user.uid}`);
        const pendingData = await get(pendingNgoRef);
        if (!pendingData.exists()) {
          await set(pendingNgoRef, {
            name: user.displayName || user.email,
            email: user.email,
            userId: user.uid,
            role: ROLES.NGO,
            createdAt: new Date().toISOString(),
            approved: false,
          });
        }
        await logOut();
        toast.info("Your NGO registration is pending admin approval.");
        return;
      }

      const userRef = ref(database, `users/${user.uid}`);
      const userData = await get(userRef);
      if (!userData.exists()) {
        await set(userRef, {
          name: user.displayName || user.email,
          email: user.email,
          userId: user.uid,
          role: ROLES.USER,
          createdAt: new Date().toISOString(),
        });
      }

      await refreshRole();
      toast.success("Logged in with Google successfully");
      navigate("/dashboard");
    },
    [navigate, refreshRole]
  );

  // Handle Google OAuth redirect result if popup fell back to redirect
  useEffect(() => {
    let isMounted = true;
    getRedirectResult(auth)
      .then(async (result) => {
        if (!isMounted || !result?.user) return;
        const storedRole =
          sessionStorage.getItem(PENDING_ROLE_STORAGE_KEY) || ROLES.USER;
        sessionStorage.removeItem(PENDING_ROLE_STORAGE_KEY);
        setIsLoading(true);
        await completeGoogleAuth(result.user, storedRole);
      })
      .catch((error) => {
        if (!isMounted) return;
        sessionStorage.removeItem(PENDING_ROLE_STORAGE_KEY);
        console.error("Google redirect auth error:", error);
        const msg = error?.message || "Failed to sign in with Google.";
        setAuthError(msg);
        toast.error(msg);
      })
      .finally(() => {
        if (isMounted) setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [completeGoogleAuth]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setAuthError("");
    setIsLoading(true);

    const formData = new FormData(e.target);
    const email = String(formData.get("email") || "").trim();
    const password = String(formData.get("password") || "");

    try {
      const result = await signIn(email, password);
      const user = result.user;

      if (role === ROLES.ADMIN) {
        const adminSnapshot = await get(ref(database, `admins/${user.uid}`));
        const userSnapshot = await get(ref(database, `users/${user.uid}`));
        const isAdmin =
          adminSnapshot.exists() ||
          (userSnapshot.exists() && userSnapshot.val().role === ROLES.ADMIN);

        if (!isAdmin) {
          await logOut();
          const msg = "Account does not have administrator privileges.";
          setAuthError(msg);
          toast.error(msg);
          return;
        }

        await refreshRole();
        toast.success("Admin logged in successfully");
        setTimeout(() => navigate("/admin"), 800);
        return;
      }

      if (role === ROLES.NGO) {
        const approvedNgoData = await get(ref(database, `ngos/${user.uid}`));
        if (approvedNgoData.exists()) {
          await refreshRole();
          toast.success("Logged in successfully");
          setTimeout(() => navigate("/ngo"), 800);
          return;
        }

        const pendingNgoData = await get(ref(database, `pendingNgos/${user.uid}`));
        await logOut();
        const msg = pendingNgoData.exists()
          ? "Your NGO registration is pending approval."
          : "NGO account not found.";
        setAuthError(msg);
        toast.error(msg);
        return;
      }

      const userData = await get(ref(database, `users/${user.uid}`));
      if (userData.exists()) {
        await refreshRole();
        toast.success("Logged in successfully");
        setTimeout(() => navigate("/dashboard"), 800);
      } else {
        await logOut();
        const msg = "User account not found. Please sign up first.";
        setAuthError(msg);
        toast.error(msg);
      }
    } catch (error) {
      console.error("Login error:", error);
      const msg = formatAuthError(error, "Invalid email or password");
      setAuthError(msg);
      toast.error(msg);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSignUp = async (e) => {
    e.preventDefault();
    setAuthError("");

    if (role === ROLES.ADMIN) {
      toast.error("Admin self-registration is disabled.");
      return;
    }

    setIsLoading(true);
    const formData = new FormData(e.target);
    const name = String(formData.get("name") || "").trim();
    const email = String(formData.get("email") || "").trim();
    const password = String(formData.get("password") || "");
    const confirmPassword = String(formData.get("confirmPassword") || "");

    if (password !== confirmPassword) {
      const msg = "Passwords do not match";
      setAuthError(msg);
      toast.error(msg);
      setIsLoading(false);
      return;
    }

    try {
      const result = await signUp(email, password);
      const user = result.user;

      if (role === ROLES.NGO) {
        await set(ref(database, `pendingNgos/${user.uid}`), {
          name,
          email: user.email,
          userId: user.uid,
          role: ROLES.NGO,
          createdAt: new Date().toISOString(),
          approved: false,
        });
        await logOut();
        toast.success("NGO registration request sent. Please wait for admin approval.");
      } else {
        await set(ref(database, `users/${user.uid}`), {
          name,
          email: user.email,
          userId: user.uid,
          role: ROLES.USER,
          createdAt: new Date().toISOString(),
        });
        await refreshRole();
        toast.success("Account created successfully!");
        setTimeout(() => navigate("/dashboard"), 800);
      }
    } catch (error) {
      console.error("Signup error:", error);
      const msg = "Failed to create account: " + formatAuthError(error, "Unknown error");
      setAuthError(msg);
      toast.error(msg);
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleRedirect = async () => {
    sessionStorage.setItem(PENDING_ROLE_STORAGE_KEY, role);
    await signInWithRedirect(auth, provider);
  };

  const handleGoogleLogin = async () => {
    if (role === ROLES.ADMIN) return;

    setAuthError("");
    setIsLoading(true);
    try {
      const result = await signInWithPopup(auth, provider);
      await completeGoogleAuth(result.user, role);
    } catch (error) {
      console.error("Google popup auth error:", error);
      if (POPUP_FALLBACK_CODES.has(error?.code)) {
        try {
          toast.info("Redirecting to Google sign-in...");
          await handleGoogleRedirect();
          return;
        } catch (redirectError) {
          const msg =
            "Failed to redirect to Google sign-in: " +
            (redirectError?.message || "Unknown error");
          setAuthError(msg);
          toast.error(msg);
        }
      } else {
        const msg =
          "Failed to login with Google: " + formatAuthError(error, "Unknown error");
        setAuthError(msg);
        toast.error(msg);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const isAdminRole = role === ROLES.ADMIN;

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-100 px-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>{ROLE_LABELS[role] || "Authentication"}</CardTitle>
          <CardDescription>
            {ROLE_DESCRIPTIONS[role] || "Sign in to continue."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {authError && (
            <div className="mb-4 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              {authError}
            </div>
          )}

          <Tabs defaultValue="login" className="w-full">
            {!isAdminRole && (
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="login">Login</TabsTrigger>
                <TabsTrigger value="signup">Sign Up</TabsTrigger>
              </TabsList>
            )}
            <TabsContent value="login">
              <form onSubmit={handleLogin} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="login-email">Email</Label>
                  <Input id="login-email" name="email" type="email" required />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="login-password">Password</Label>
                  <Input id="login-password" name="password" type="password" required />
                </div>
                <Button type="submit" className="w-full" disabled={isLoading}>
                  {isLoading ? "Please wait..." : "Login"}
                </Button>
                {!isAdminRole && (
                  <>
                    <Button
                      type="button"
                      variant="outline"
                      className="w-full"
                      onClick={handleGoogleLogin}
                      disabled={isLoading}
                    >
                      {isLoading ? "Please wait..." : "Login with Google"}
                    </Button>
                    <button
                      type="button"
                      onClick={handleGoogleRedirect}
                      disabled={isLoading}
                      className="w-full text-center text-xs text-muted-foreground hover:underline"
                    >
                      Popup blocked? Sign in via Google redirect
                    </button>
                  </>
                )}
              </form>
            </TabsContent>
            {!isAdminRole && (
              <TabsContent value="signup">
                <form onSubmit={handleSignUp} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="signup-name">
                      {role === ROLES.NGO ? "Organization Name" : "Full Name"}
                    </Label>
                    <Input id="signup-name" name="name" type="text" required />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="signup-email">Email</Label>
                    <Input id="signup-email" name="email" type="email" required />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="signup-password">Password</Label>
                    <Input
                      id="signup-password"
                      name="password"
                      type="password"
                      minLength={6}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="signup-confirm">Confirm Password</Label>
                    <Input
                      id="signup-confirm"
                      name="confirmPassword"
                      type="password"
                      minLength={6}
                      required
                    />
                  </div>
                  <Button type="submit" className="w-full" disabled={isLoading}>
                    {isLoading ? "Please wait..." : "Sign Up"}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full"
                    onClick={handleGoogleLogin}
                    disabled={isLoading}
                  >
                    {isLoading ? "Please wait..." : "Sign Up with Google"}
                  </Button>
                  <button
                    type="button"
                    onClick={handleGoogleRedirect}
                    disabled={isLoading}
                    className="w-full text-center text-xs text-muted-foreground hover:underline"
                  >
                    Popup blocked? Sign up via Google redirect
                  </button>
                </form>
              </TabsContent>
            )}
          </Tabs>
        </CardContent>
      </Card>
      <ToastContainer position="top-center" />
    </div>
  );
};

export default AuthPage;
