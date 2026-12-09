
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
} from "react-router-dom";
import History from "./pages/History";
import Workspace from "./components/Workspace";
import Infrastructure from "./pages/Infrastructure";
import InfrastructureDetailsPage from "./pages/InfrastructureDetails";
import Register from "./pages/Register";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import ConnectAWS from "./pages/ConnectAWS";
import ResourceInventory from "./pages/ResourceInventory";
// Protect pages that require login
function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const token = localStorage.getItem("access_token");

  return token ? <Workspace>{children}</Workspace> : <Navigate to="/login" replace />;
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route
          path="/"
          element={<Navigate to={localStorage.getItem("access_token") ? "/dashboard" : "/login"} replace />}
        />

        <Route path="/register" element={<Register />} />

        <Route path="/login" element={<Login />} />

        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <Dashboard />
            </ProtectedRoute>
          }
        />

        <Route
          path="/connect-aws"
          element={
            <ProtectedRoute>
              <ConnectAWS />
            </ProtectedRoute>
          }
        />

        <Route
          path="/infrastructure"
          element={
            <ProtectedRoute>
              <Infrastructure />
            </ProtectedRoute>
          }
        />
        
        <Route
  path="/history"
  element={
    <ProtectedRoute>
      <History />
    </ProtectedRoute>
  }
/>

        <Route
          path="/infrastructure/:requestId"
          element={
            <ProtectedRoute>
              <InfrastructureDetailsPage />
            </ProtectedRoute>
          }
        />

        <Route
  path="/resources"
  element={
    <ProtectedRoute>
      <ResourceInventory />
    </ProtectedRoute>
  }
/>

        <Route
          path="*"
          element={<Navigate to="/register" replace />}
        />
      </Routes>
    </BrowserRouter>
  );
}
