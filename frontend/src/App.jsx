import { createBrowserRouter, RouterProvider } from "react-router-dom";
import { ThemeProvider } from "@/ThemeContext.jsx";
import { UserProvider } from "@/UserContext.jsx";
import { ROLES } from "@/constants/roles";
import ProtectedRoute from "./ProtectedRoute";

import About from "./pages/About";
import Account from "./pages/Account";
import Achievements from "./pages/Achievements";
import Admin from "./pages/AdminDashboard";
import AuthPage from "./pages/AuthPage";
import Chatbot from "./pages/Chatbot";
import Crowdfunding from "./pages/Crowdfunding";
import Dashboard from "./pages/Dashboard";
import Documentation from "./pages/Documentation";
import Help from "./pages/Help";
import HomePage from "./pages/HomePage";
import ItemPage from "./pages/ItemPage";
import Ngodonations from "./pages/DonationPage";
import NGOPage from "./pages/NGOPage";
import NotFound from "./pages/NotFound";
import RoleSelection from "./pages/RoleSelection";

const router = createBrowserRouter([
  { path: "/", element: <HomePage /> },
  { path: "/role", element: <RoleSelection /> },
  { path: "/auth", element: <AuthPage /> },
  { path: "/about", element: <About /> },
  { path: "/docs", element: <Documentation /> },
  {
    path: "/unauthorized",
    element: (
      <NotFound
        title="403 - Access Denied"
        message="You do not have permission to view this page."
      />
    ),
  },
  {
    path: "/",
    element: <ProtectedRoute />,
    children: [
      { path: "items", element: <ItemPage /> },
      { path: "help", element: <Help /> },
      { path: "dashboard", element: <Dashboard /> },
      { path: "achievements", element: <Achievements /> },
      { path: "donations", element: <Ngodonations /> },
      { path: "crowdfunding", element: <Crowdfunding /> },
      { path: "chatbot", element: <Chatbot /> },
      { path: "account", element: <Account /> },
    ],
  },
  {
    path: "/",
    element: <ProtectedRoute requiredRole={ROLES.NGO} />,
    children: [{ path: "ngo", element: <NGOPage /> }],
  },
  {
    path: "/",
    element: <ProtectedRoute requiredRole={ROLES.ADMIN} />,
    children: [{ path: "admin", element: <Admin /> }],
  },
  {
    path: "*",
    element: <NotFound />,
  },
]);

function App() {
  return (
    <ThemeProvider>
      <UserProvider>
        <RouterProvider router={router} />
      </UserProvider>
    </ThemeProvider>
  );
}

export default App;
