import CouponRow from "../CouponRow/CouponRow";

function CouponTable({
  coupons = [],
  loading = false,
  onView,
  onEdit,
  onDelete,
  onToggleStatus,
  emptyTitle = "No coupons found",
  emptyDescription = "Create a coupon to get started.",
}) {
  if (loading) {
    return (
      <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full">
            <thead className="bg-[#F8F6F2]">
              <tr>
                <th className="px-6 py-4 text-left text-sm font-semibold">Coupon Code</th>
                <th className="px-6 py-4 text-center text-sm font-semibold">Type</th>
                <th className="px-6 py-4 text-center text-sm font-semibold">Discount</th>
                <th className="px-6 py-4 text-center text-sm font-semibold">Minimum Order</th>
                <th className="px-6 py-4 text-center text-sm font-semibold">Expiry Date</th>
                <th className="px-6 py-4 text-center text-sm font-semibold">Usage</th>
                <th className="px-6 py-4 text-center text-sm font-semibold">Status</th>
                <th className="px-6 py-4 text-center text-sm font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: 6 }).map((_, index) => (
                <tr key={index} className="border-b">
                  <td className="px-6 py-4">
                    <div className="h-4 w-24 animate-pulse rounded bg-gray-200" />
                  </td>
                  <td className="px-6 py-4 text-center">
                    <div className="mx-auto h-4 w-16 animate-pulse rounded bg-gray-200" />
                  </td>
                  <td className="px-6 py-4 text-center">
                    <div className="mx-auto h-4 w-16 animate-pulse rounded bg-gray-200" />
                  </td>
                  <td className="px-6 py-4 text-center">
                    <div className="mx-auto h-4 w-16 animate-pulse rounded bg-gray-200" />
                  </td>
                  <td className="px-6 py-4 text-center">
                    <div className="mx-auto h-4 w-20 animate-pulse rounded bg-gray-200" />
                  </td>
                  <td className="px-6 py-4 text-center">
                    <div className="mx-auto h-4 w-16 animate-pulse rounded bg-gray-200" />
                  </td>
                  <td className="px-6 py-4 text-center">
                    <div className="mx-auto h-6 w-20 animate-pulse rounded-full bg-gray-200" />
                  </td>
                  <td className="px-6 py-4 text-center">
                    <div className="mx-auto h-8 w-24 animate-pulse rounded bg-gray-200" />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  if (!coupons || coupons.length === 0) {
    return (
      <div className="rounded-2xl border border-gray-200 bg-white p-8 text-center shadow-sm">
        <p className="text-lg font-semibold text-gray-900">{emptyTitle}</p>
        <p className="mt-2 text-sm text-gray-500">{emptyDescription}</p>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
      <div className="overflow-x-auto">
        <table className="min-w-full">
          <thead className="bg-[#F8F6F2]">
            <tr>
              <th className="px-6 py-4 text-left text-sm font-semibold">Coupon Code</th>
              <th className="px-6 py-4 text-center text-sm font-semibold">Type</th>
              <th className="px-6 py-4 text-center text-sm font-semibold">Discount</th>
              <th className="px-6 py-4 text-center text-sm font-semibold">Minimum Order</th>
              <th className="px-6 py-4 text-center text-sm font-semibold">Expiry Date</th>
              <th className="px-6 py-4 text-center text-sm font-semibold">Usage</th>
              <th className="px-6 py-4 text-center text-sm font-semibold">Status</th>
              <th className="px-6 py-4 text-center text-sm font-semibold">Actions</th>
            </tr>
          </thead>
          <tbody>
            {coupons.map((coupon) => (
              <CouponRow
                key={coupon.coupon_id}
                coupon={coupon}
                onView={onView}
                onEdit={onEdit}
                onDelete={onDelete}
                onToggleStatus={onToggleStatus}
              />
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default CouponTable;