import {
  FaSearch,
  FaBell,
  FaMoon,
  FaUserCircle,
  FaSignOutAlt,
} from "react-icons/fa";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import adminApi from "../../../services/adminApi";
import toast from "react-hot-toast";
import { useEffect, useState } from "react";
import notificationService from "../../../services/notificationService";

function Topbar() {
  const navigate = useNavigate();
  const { logout, admin } = useAuth();
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
  //   const loadUnread = async () => {
  //     try {
  //       const data = await notificationService.getUnreadCount(true);
  //       setUnreadCount(Number(data?.unread_count || 0));
  //     } catch {
  //       setUnreadCount(0);
  //     }
  //   };

  //   loadUnread();
  }, []);

  const handleLogout = async () => {
    try {
      await adminApi.post("/api/auth/logout");

      logout();

      toast.success("Logged out successfully");

      navigate("/admin/login");
    } catch (error) {
      toast.error(
        error.response?.data?.error || "Logout failed"
      );
    }
  };

  return (
    <header className="flex h-20 items-center justify-between border-b border-gray-200 bg-white px-8 shadow-sm">

      {/* Search */}
      <div className="relative w-96">
        <FaSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />

        <input
          type="text"
          placeholder="Search..."
          className="w-full rounded-xl border border-gray-300 py-3 pl-12 pr-4 outline-none transition focus:border-[#C9A227]"
        />
      </div>

      {/* Right Section */}
      <div className="flex items-center gap-6">

        <button className="rounded-full p-3 transition hover:bg-gray-100">
          <FaMoon size={18} />
        </button>

        <button className="relative rounded-full p-3 transition hover:bg-gray-100">
          <FaBell size={18} />
          {unreadCount > 0 && (
            <span className="absolute -right-1 -top-1 min-w-[18px] rounded-full bg-red-500 px-1 text-center text-[10px] font-semibold text-white">
              {unreadCount > 99 ? "99+" : unreadCount}
            </span>
          )}
        </button>

        {/* Profile */}
        <div className="flex items-center gap-3">
          <FaUserCircle
            size={40}
            className="text-[#C9A227]"
          />

          <div>
            <h3 className="font-semibold">{admin?.full_name || "Admin"}</h3>
            <p className="text-sm text-gray-500">
              {admin?.roles?.[0]?.name || "Super Admin"}
            </p>
          </div>
        </div>

        {/* Logout */}
        <button
          onClick={handleLogout}
          className="rounded-lg bg-red-500 px-4 py-2 text-white transition hover:bg-red-600"
        >
          <FaSignOutAlt />
        </button>

      </div>
    </header>
  );
}

export default Topbar;