import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import { AuthProvider } from './context/AuthContext';
import { SocketProvider } from './context/SocketContext';
import ProtectedRoute from './components/ProtectedRoute';
import MainLayout from './layouts/MainLayout';
import PageLoader from './components/PageLoader';
import { routeImporters } from './utils/prefetch';

const LoginPage = lazy(routeImporters.login);
const RegisterPage = lazy(routeImporters.register);
const ForgotPasswordPage = lazy(routeImporters.forgotPassword);
const HomePage = lazy(routeImporters.home);
const ExplorePage = lazy(routeImporters.explore);
const SharedPostsPage = lazy(routeImporters.shared);
const NotificationsPage = lazy(routeImporters.notifications);
const MessagesPage = lazy(routeImporters.messages);
const ProfilePage = lazy(routeImporters.profile);
const PostDetailPage = lazy(routeImporters.postDetail);

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <SocketProvider>
            <BrowserRouter>
              <Suspense fallback={<PageLoader />}>
                <Routes>
                  <Route path="/login" element={<LoginPage />} />
                  <Route path="/register" element={<RegisterPage />} />
                  <Route path="/forgot-password" element={<ForgotPasswordPage />} />

                  <Route
                    path="/"
                    element={
                      <ProtectedRoute>
                        <MainLayout />
                      </ProtectedRoute>
                    }
                  >
                    <Route index element={<HomePage />} />
                    <Route path="explore" element={<ExplorePage />} />
                    <Route path="shared" element={<SharedPostsPage />} />
                    <Route path="notifications" element={<NotificationsPage />} />
                    <Route path="messages" element={<MessagesPage />} />
                    <Route path="profile/:username" element={<ProfilePage />} />
                    <Route path="posts/:id" element={<PostDetailPage />} />
                  </Route>

                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </Suspense>
            </BrowserRouter>
          </SocketProvider>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}
