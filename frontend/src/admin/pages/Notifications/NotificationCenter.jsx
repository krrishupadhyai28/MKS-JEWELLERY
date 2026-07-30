import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import notificationService from "../../../services/notificationService";

function NotificationCenter() {
  const [loading, setLoading] = useState(true);
  const [notifications, setNotifications] = useState([]);

  const loadNotifications = async () => {
    try {
      setLoading(true);
      const data = await notificationService.getAdminNotifications();
      setNotifications(Array.isArray(data) ? data : []);
    } catch (err) {
      toast.error(err.response?.data?.error || "Failed to load notifications");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadNotifications();
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Notification Center</h1>
        <p className="mt-2 text-gray-500">Order, return, inventory, review and coupon alerts.</p>
      </div>

      <div className="rounded-2xl border border-gray-200 bg-white shadow-sm">
        {loading ? (
          <div className="p-6 text-gray-500">Loading notifications...</div>
        ) : notifications.length === 0 ? (
          <div className="p-6 text-gray-500">No notifications available.</div>
        ) : (
          <ul className="divide-y divide-gray-100">
            {notifications.map((item) => (
              <li key={item.notification_id} className="p-5">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h3 className="font-semibold text-gray-900">{item.title}</h3>
                    <p className="mt-1 text-sm text-gray-600">{item.message}</p>
                    <p className="mt-2 text-xs uppercase tracking-wide text-gray-400">
                      {item.notification_type || "system"}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-semibold ${
                      item.is_read ? "bg-gray-100 text-gray-600" : "bg-green-100 text-green-700"
                    }`}
                  >
                    {item.is_read ? "Read" : "Unread"}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

export default NotificationCenter;
