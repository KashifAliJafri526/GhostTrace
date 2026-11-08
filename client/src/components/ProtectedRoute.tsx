
import type { ReactNode } from "react";
import { useAuth } from "../context/AuthContext";
import AuthPage from "../pages/AuthPage";

interface ProtectedRouteProps {
  children: ReactNode;
}

function ProtectedRoute({ children }: ProtectedRouteProps) {
  const { isAuthenticated } = useAuth();

  if (!isAuthenticated) {
    return <AuthPage />;
  }

  return <>{children}</>;
}

export default ProtectedRoute;
