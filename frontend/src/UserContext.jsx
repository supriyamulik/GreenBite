import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { ref, get } from "firebase/database";
import { auth, database } from "@/firebaseConfig";
import { ROLES } from "@/constants/roles";

const UserContext = createContext();

export const UserProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [role, setRole] = useState(null);
  const [loading, setLoading] = useState(true);

  const resolveUserRole = useCallback(async (currentUser) => {
    if (!currentUser) {
      setRole(null);
      return null;
    }

    try {
      const adminSnapshot = await get(ref(database, `admins/${currentUser.uid}`));
      if (adminSnapshot.exists()) {
        setRole(ROLES.ADMIN);
        return ROLES.ADMIN;
      }

      const userSnapshot = await get(ref(database, `users/${currentUser.uid}`));
      if (userSnapshot.exists()) {
        const resolved = userSnapshot.val().role || ROLES.USER;
        setRole(resolved);
        return resolved;
      }

      const ngoSnapshot = await get(ref(database, `ngos/${currentUser.uid}`));
      if (ngoSnapshot.exists()) {
        const resolved = ngoSnapshot.val().role || ROLES.NGO;
        setRole(resolved);
        return resolved;
      }

      setRole(null);
      return null;
    } catch (error) {
      console.error("Error fetching user role from database:", error);
      setRole(null);
      return null;
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      await resolveUserRole(currentUser);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [resolveUserRole]);

  const refreshRole = useCallback(
    () => resolveUserRole(auth.currentUser),
    [resolveUserRole]
  );

  return (
    <UserContext.Provider value={{ user, role, loading, setUser, refreshRole }}>
      {children}
    </UserContext.Provider>
  );
};

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => useContext(UserContext);
