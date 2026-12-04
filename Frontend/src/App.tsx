import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { SocketProvider } from "./context/SocketContext";
import { ThemeProvider } from "./context/ThemeContext";
import { ProtectedRoute, PublicOnlyRoute } from "./components/ProtectedRoute";
import { AuthPage } from "./pages/AuthPage";
import { NotebooksPage } from "./pages/NotebooksPage";
import { NotebookDashboardPage } from "./pages/NotebookDashboardPage";

export function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <SocketProvider>
          <BrowserRouter>
            <Routes>
              <Route element={<PublicOnlyRoute />}>
                <Route path="/auth" element={<AuthPage />} />
              </Route>

              <Route element={<ProtectedRoute />}>
                <Route path="/notebooks" element={<NotebooksPage />} />
                <Route path="/notebooks/:id" element={<NotebookDashboardPage />} />
              </Route>

              <Route path="*" element={<Navigate to="/notebooks" replace />} />
            </Routes>
          </BrowserRouter>
        </SocketProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;
