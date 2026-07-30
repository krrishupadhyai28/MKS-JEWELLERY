import MainLayout from "../../layouts/MainLayout";
import { useNotifications } from "../../context/NotificationContext";

function Notifications() {
  const { notifications, unreadCount, loading, markAsRead, markAllAsRead } = useNotifications();

  return (
    <MainLayout>
      <section className="min-h-screen bg-[#FAF7F2] py-20">
        <div className="mx-auto max-w-6xl px-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-5xl font-bold text-[#111111]">Notifications</h1>
              <p className="mt-3 text-gray-500">
                Stay updated with orders, returns, reviews, coupons and inventory alerts.
              </p>
            </div>

            <div className="flex items-center gap-3">
              <span className="rounded-full bg-black px-4 py-2 text-sm font-semibold text-white">
                Unread: {unreadCount}
              </span>
              <button
                onClick={markAllAsRead}
                className="rounded-xl border border-[#C9A227] px-4 py-2 text-sm font-semibold text-[#C9A227] transition hover:bg-[#C9A227] hover:text-white"
              >
                Mark all as read
              </button>
            </div>
          </div>

          <div className="mt-8 rounded-3xl bg-white p-6 shadow">
            {loading ? (
              <p className="text-gray-500">Loading notifications...</p>
            ) : notifications.length === 0 ? (
              <p className="text-gray-500">No notifications found.</p>
            ) : (
              <ul className="divide-y divide-gray-100">
                {notifications.map((item) => (
                  <li key={item.notification_id} className="py-5">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <h3 className="font-semibold text-gray-900">{item.title}</h3>
                        <p className="mt-1 text-sm text-gray-600">{item.message}</p>
                        <p className="mt-2 text-xs uppercase tracking-wide text-gray-400">
                          {item.notification_type || "system"}
                        </p>
                      </div>

                      <div className="flex flex-col items-end gap-2">
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-semibold ${
                            item.is_read ? "bg-gray-100 text-gray-600" : "bg-green-100 text-green-700"
                          }`}
                        >
                          {item.is_read ? "Read" : "Unread"}
                        </span>

                        {!item.is_read && (
                          <button
                            onClick={() => markAsRead(item.notification_id)}
                            className="rounded-lg border border-gray-300 px-3 py-1 text-xs text-gray-700 transition hover:bg-gray-50"
                          >
                            Mark read
                          </button>
                        )}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>
    </MainLayout>
  );
}

export default Notifications;
