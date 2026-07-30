import { Routes, Route, Navigate } from "react-router-dom";

// Authentication
import AdminLogin from "../pages/Login/AdminLogin";
import ForgotPassword from "../pages/ForgotPassword/ForgotPassword";
import OTPVerification from "../pages/OTPVerification/OTPVerification";
import ResetPassword from "../pages/ResetPassword/ResetPassword";

// Layout
import AdminLayout from "../layouts/AdminLayout";

// Protected Route
import ProtectedRoute from "../components/ProtectedRoute/ProtectedRoute";

// Pages
import Dashboard from "../pages/Dashboard/Dashboard";
import Products from "../pages/Products/Products";
import Orders from "../pages/Orders/Orders";
import Users from "../pages/Users/Users";
import Analytics from "../pages/Analytics/Analytics";
import Inventory from "../pages/Inventory/Inventory";
import Categories from "../pages/Categories/Categories";
import Coupons from "../pages/Coupons/Coupons";
import Reports from "../pages/Reports/Reports";
import Returns from "../pages/Returns/Returns";
import Reviews from "../pages/Reviews/Reviews";
import Banners from "../pages/Banners/Banners";
import NotificationCenter from "../pages/Notifications/NotificationCenter";
import MediaLibrary from "../pages/MediaLibrary/MediaLibrary";
import RolesPermissions from "../pages/RolesPermissions/RolesPermissions";
import CMSPages from "../pages/CMS/CMSPages";
import CMSEditor from "../pages/CMS/CMSEditor";

// Settings Pages
import Settings from "../pages/Settings/Settings";
import Profile from "../pages/Settings/Profile";
import ChangePassword from "../pages/Settings/ChangePassword";

function AdminRoutes() {
  return (
    <Routes>
      {/* Root Redirect */}
      <Route path="/" element={<Navigate to="/admin/login" replace />} />

      {/* Authentication */}
      <Route path="login" element={<AdminLogin />} />
      <Route path="forgot-password" element={<ForgotPassword />} />
      <Route path="verify-otp" element={<OTPVerification />} />
      <Route path="reset-password" element={<ResetPassword />} />

      {/* Protected Routes */}
      <Route element={<ProtectedRoute />}>
        <Route element={<AdminLayout />}>
          <Route path="dashboard" element={<Dashboard />} />
          <Route path="products" element={<Products />} />
          <Route path="orders" element={<Orders />} />
          <Route path="users" element={<Users />} />
          <Route path="analytics" element={<Analytics />} />
          <Route path="inventory" element={<Inventory />} />
          <Route path="categories" element={<Categories />} />
          <Route path="coupons" element={<Coupons />} />
          <Route path="reports" element={<Reports />} />
          <Route path="returns" element={<Returns />} />
          <Route path="reviews" element={<Reviews />} />
          <Route path="banners" element={<Banners />} />
          <Route path="notifications" element={<NotificationCenter />} />
          <Route path="media-library" element={<MediaLibrary />} />
          <Route path="roles-permissions" element={<RolesPermissions />} />
          <Route path="cms" element={<CMSPages />} />
          <Route path="cms/:id" element={<CMSEditor />} />

          {/* Settings */}
          <Route path="settings" element={<Settings />} />
          <Route path="settings/profile" element={<Profile />} />
          <Route
            path="settings/change-password"
            element={<ChangePassword />}
          />
        </Route>
      </Route>

      {/* 404 / Catch-all Route */}
      <Route path="*" element={<Navigate to="/admin/login" replace />} />
    </Routes>
  );
}

export default AdminRoutes;