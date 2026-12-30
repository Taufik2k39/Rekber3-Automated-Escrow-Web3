import { useEffect } from "react";
import { RouterProvider, usePathname, useRouter } from "@/src/lib/router";
import { EscrowProvider, useEscrow } from "@/src/context/EscrowContext";
import { useTheme } from "@/src/composable/useTheme";
import AppShell from "@/src/components/AppShell";
import AuthLoginPage from "@/src/pages/AuthLoginPage";
import AuthRegisterPage from "@/src/pages/AuthRegisterPage";
import DashboardPage from "@/src/pages/DashboardPage";
import EscrowsPage from "@/src/pages/EscrowsPage";
import DisputesPage from "@/src/pages/DisputesPage";
import ArchitecturePage from "@/src/pages/ArchitecturePage";
import ProfilePage from "@/src/pages/ProfilePage";

function RouteView() {
  const pathname = usePathname();
  const { replace } = useRouter();
  const { connectedWallet } = useEscrow();
  useTheme();

  // Redirect unauthenticated visits on inner routes back to UI-01 Wallet Connect
  useEffect(() => {
    const isAuthRoute =
      pathname === "/" ||
      pathname === "/auth/login" ||
      pathname === "/auth/register" ||
      pathname === "/login" ||
      pathname === "/register";
    if (!connectedWallet && !isAuthRoute) {
      replace("/auth/login");
    }
  }, [connectedWallet, pathname, replace]);

  if (pathname === "/" || pathname === "/auth/login" || pathname === "/login") {
    return <AuthLoginPage />;
  }
  if (pathname === "/auth/register" || pathname === "/register") {
    return <AuthRegisterPage />;
  }
  if (pathname === "/escrows") {
    return <EscrowsPage />;
  }
  if (pathname === "/disputes") {
    return <DisputesPage />;
  }
  if (pathname === "/architecture") {
    return <ArchitecturePage />;
  }
  if (pathname.startsWith("/profile")) {
    return <ProfilePage />;
  }
  return <DashboardPage />;
}

export default function App() {
  return (
    <RouterProvider>
      <EscrowProvider>
        <AppShell>
          <RouteView />
        </AppShell>
      </EscrowProvider>
    </RouterProvider>
  );
}
