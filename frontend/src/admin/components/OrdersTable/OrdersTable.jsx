import OrderRow from "../OrderRow/OrderRow";

function OrdersTable({
  orders,
  loading,
  onView,
  onStatus,
  onInvoice,
}) {
  return (
    <div className="overflow-hidden rounded-3xl border border-gray-200 bg-white shadow-md">
      <div className="max-h-[700px] overflow-x-auto">
        <table className="min-w-full border-separate border-spacing-0">
          <thead className="sticky top-0 z-10 bg-[#F8F6F2] shadow-sm">
            <tr>
              <th className="px-6 py-5 text-left text-xs font-bold uppercase tracking-wider text-gray-600">
                Order ID
              </th>
              <th className="px-6 py-5 text-left text-xs font-bold uppercase tracking-wider text-gray-600">
                Customer
              </th>
              <th className="px-6 py-5 text-left text-xs font-bold uppercase tracking-wider text-gray-600">
                Amount
              </th>
              <th className="px-6 py-5 text-left text-xs font-bold uppercase tracking-wider text-gray-600">
                Status
              </th>
              <th className="px-6 py-5 text-left text-xs font-bold uppercase tracking-wider text-gray-600">
                Date
              </th>
              <th className="px-6 py-5 text-center text-xs font-bold uppercase tracking-wider text-gray-600">
                Actions
              </th>
            </tr>
          </thead>

          <tbody>
            {loading ? (
              <tr>
                <td colSpan="6" className="py-20 text-center">
                  <div className="flex flex-col items-center gap-3">
                    <div className="h-10 w-10 animate-spin rounded-full border-4 border-[#C9A227] border-t-transparent"></div>
                    <p className="text-sm font-medium text-gray-500">
                      Loading orders...
                    </p>
                  </div>
                </td>
              </tr>
            ) : orders.length === 0 ? (
              <tr>
                <td colSpan="6" className="py-20 text-center">
                  <div className="space-y-2">
                    <h3 className="text-lg font-semibold text-gray-700">
                      No Orders Found
                    </h3>
                    <p className="text-sm text-gray-500">
                      Try changing your search or filter.
                    </p>
                  </div>
                </td>
              </tr>
            ) : (
              orders.map((order) => (
                <OrderRow
                  key={order.order_id}
                  order={order}
                  onView={onView}
                  onStatus={onStatus}
                  onInvoice={onInvoice}
                />
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default OrdersTable;