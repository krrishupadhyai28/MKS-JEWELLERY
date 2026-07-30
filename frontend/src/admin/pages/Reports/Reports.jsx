import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import {
  FiDollarSign,
  FiShoppingBag,
  FiPackage,
  FiUsers,
  FiDownload,
} from "react-icons/fi";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";

import DashboardCard from "../../components/DashboardCard/DashboardCard";
import reportService from "../../../services/reportService";

const REPORT_TYPES = [
  { value: "sales", label: "Sales" },
  { value: "revenue", label: "Revenue" },
  { value: "orders", label: "Orders" },
  { value: "products", label: "Products" },
  { value: "customers", label: "Customers" },
  { value: "coupons", label: "Coupons" },
];

const getDefaultDateRange = () => {
  const now = new Date();
  const endDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const startDate = new Date(endDate);
  startDate.setUTCDate(startDate.getUTCDate() - 29);

  const format = (date) => date.toISOString().slice(0, 10);

  return {
    startDate: format(startDate),
    endDate: format(endDate),
  };
};

const formatCurrency = (value) => `₹${Number(value || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

const formatDateLabel = (value) => {
  if (!value) {
    return "-";
  }

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
  });
};

function Reports() {
  const [filters, setFilters] = useState(getDefaultDateRange());
  const [reportType, setReportType] = useState("sales");
  const [reports, setReports] = useState({
    sales: null,
    revenue: null,
    orders: null,
    products: null,
    customers: null,
    coupons: null,
  });
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  const fetchReports = async () => {
    try {
      setLoading(true);
      setErrorMessage("");

      const data = await reportService.getAllReports(filters);
      setReports(data);
    } catch (error) {
      const message = error.response?.data?.error || "Failed to load reports";
      setErrorMessage(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReports();
  }, []);

  const handleFilterSubmit = (event) => {
    event.preventDefault();

    if (!filters.startDate || !filters.endDate) {
      toast.error("Please select both start and end date.");
      return;
    }

    if (filters.startDate > filters.endDate) {
      toast.error("Start date cannot be greater than end date.");
      return;
    }

    fetchReports();
  };

  const handleExport = async (format) => {
    const exportKey = `${format}-${reportType}`;

    try {
      setExporting(exportKey);

      const response = await reportService.exportReport(format, reportType, filters);
      const blobUrl = window.URL.createObjectURL(new Blob([response.data]));
      const anchor = document.createElement("a");

      const extension = format === "excel" ? "xls" : format;
      anchor.href = blobUrl;
      anchor.download = `${reportType}-report-${filters.startDate}-to-${filters.endDate}.${extension}`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.URL.revokeObjectURL(blobUrl);

      toast.success(`${format.toUpperCase()} exported successfully`);
    } catch (error) {
      const message = error.response?.data?.error || `Failed to export ${format.toUpperCase()}`;
      toast.error(message);
    } finally {
      setExporting("");
    }
  };

  const revenueChartData = useMemo(
    () =>
      (reports.revenue?.trend || []).map((item) => ({
        ...item,
        label: formatDateLabel(item.date),
      })),
    [reports.revenue]
  );

  const salesChartData = useMemo(
    () =>
      (reports.sales?.trend || []).map((item) => ({
        ...item,
        label: formatDateLabel(item.date),
      })),
    [reports.sales]
  );

  const ordersChartData = useMemo(
    () =>
      (reports.orders?.trend || []).map((item) => ({
        ...item,
        label: formatDateLabel(item.date),
      })),
    [reports.orders]
  );

  const hasData =
    revenueChartData.length > 0 ||
    salesChartData.length > 0 ||
    ordersChartData.length > 0 ||
    (reports.products?.best_selling_products || []).length > 0 ||
    (reports.customers?.top_customers || []).length > 0;

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Reports</h1>
          <p className="mt-2 text-gray-500">
            Analyze sales, revenue, orders, products, customers, and coupon trends.
          </p>
        </div>

        <form onSubmit={handleFilterSubmit} className="grid w-full grid-cols-1 gap-3 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm sm:grid-cols-2 lg:w-auto lg:grid-cols-4">
          <label className="flex flex-col text-sm font-medium text-gray-700">
            Start Date
            <input
              type="date"
              value={filters.startDate}
              onChange={(event) => setFilters((prev) => ({ ...prev, startDate: event.target.value }))}
              className="mt-1 rounded-lg border border-gray-300 px-3 py-2 focus:border-[#C9A227] focus:outline-none"
            />
          </label>

          <label className="flex flex-col text-sm font-medium text-gray-700">
            End Date
            <input
              type="date"
              value={filters.endDate}
              onChange={(event) => setFilters((prev) => ({ ...prev, endDate: event.target.value }))}
              className="mt-1 rounded-lg border border-gray-300 px-3 py-2 focus:border-[#C9A227] focus:outline-none"
            />
          </label>

          <button
            type="submit"
            className="rounded-lg bg-[#C9A227] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#a9851f] disabled:cursor-not-allowed disabled:opacity-70"
            disabled={loading}
          >
            {loading ? "Loading..." : "Apply Filters"}
          </button>

          <button
            type="button"
            onClick={() => {
              const defaults = getDefaultDateRange();
              setFilters(defaults);
            }}
            className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-semibold text-gray-700 transition hover:bg-gray-50"
          >
            Reset
          </button>
        </form>
      </div>

      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-4">
        {loading ? (
          Array.from({ length: 4 }).map((_, index) => (
            <div
              key={`report-card-skeleton-${index}`}
              className="h-36 animate-pulse rounded-2xl border border-gray-200 bg-white"
            />
          ))
        ) : (
          <>
            <DashboardCard
              title="Total Revenue"
              value={formatCurrency(reports.revenue?.summary?.total_revenue)}
              change="+0%"
              icon={FiDollarSign}
              color="#C9A227"
            />
            <DashboardCard
              title="Total Orders"
              value={reports.orders?.summary?.total_orders || 0}
              change="+0%"
              icon={FiShoppingBag}
              color="#2563eb"
            />
            <DashboardCard
              title="Units Sold"
              value={reports.sales?.summary?.units_sold || 0}
              change="+0%"
              icon={FiPackage}
              color="#16a34a"
            />
            <DashboardCard
              title="Customers"
              value={reports.customers?.summary?.total_customers || 0}
              change="+0%"
              icon={FiUsers}
              color="#9333ea"
            />
          </>
        )}
      </div>

      <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
        <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div>
            <h2 className="text-lg font-semibold text-gray-900">Export Reports</h2>
            <p className="text-sm text-gray-500">Download report data in CSV, Excel, or PDF format.</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="sr-only" htmlFor="report-type-select">Report Type</label>
            <select
              id="report-type-select"
              value={reportType}
              onChange={(event) => setReportType(event.target.value)}
              className="rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-[#C9A227] focus:outline-none"
            >
              {REPORT_TYPES.map((type) => (
                <option key={type.value} value={type.value}>
                  {type.label}
                </option>
              ))}
            </select>

            {["csv", "excel", "pdf"].map((format) => {
              const key = `${format}-${reportType}`;
              const isBusy = exporting === key;

              return (
                <button
                  key={format}
                  type="button"
                  onClick={() => handleExport(format)}
                  disabled={Boolean(exporting)}
                  className="inline-flex items-center gap-2 rounded-lg border border-[#C9A227] px-4 py-2 text-sm font-semibold text-[#C9A227] transition hover:bg-[#C9A227] hover:text-white disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <FiDownload />
                  {isBusy ? "Exporting..." : format.toUpperCase()}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {errorMessage ? (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {errorMessage}
        </div>
      ) : null}

      {!loading && !hasData ? (
        <div className="rounded-2xl border border-dashed border-gray-300 bg-white p-10 text-center text-gray-500">
          No report data found for the selected date range.
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
          <h2 className="text-xl font-semibold text-gray-900">Revenue Chart</h2>
          <p className="mt-1 text-sm text-gray-500">Daily revenue trend.</p>
          <div className="mt-4 h-80">
            {loading ? (
              <div className="h-full animate-pulse rounded-xl bg-gray-100" />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={revenueChartData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="label" />
                  <YAxis />
                  <Tooltip formatter={(value) => formatCurrency(value)} />
                  <Line type="monotone" dataKey="revenue" stroke="#C9A227" strokeWidth={3} />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
          <h2 className="text-xl font-semibold text-gray-900">Sales Chart</h2>
          <p className="mt-1 text-sm text-gray-500">Daily units sold trend.</p>
          <div className="mt-4 h-80">
            {loading ? (
              <div className="h-full animate-pulse rounded-xl bg-gray-100" />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={salesChartData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="label" />
                  <YAxis />
                  <Tooltip />
                  <Bar dataKey="units_sold" fill="#16a34a" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
        <h2 className="text-xl font-semibold text-gray-900">Orders Chart</h2>
        <p className="mt-1 text-sm text-gray-500">Daily order volume trend.</p>
        <div className="mt-4 h-80">
          {loading ? (
            <div className="h-full animate-pulse rounded-xl bg-gray-100" />
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={ordersChartData}>
                <defs>
                  <linearGradient id="ordersColor" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2563eb" stopOpacity={0.8} />
                    <stop offset="95%" stopColor="#2563eb" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="label" />
                <YAxis />
                <Tooltip />
                <Area type="monotone" dataKey="total_orders" stroke="#2563eb" fill="url(#ordersColor)" />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
          <h2 className="text-xl font-semibold text-gray-900">Best Selling Products</h2>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-gray-500">
                  <th className="py-3">Product</th>
                  <th className="py-3">Category</th>
                  <th className="py-3">Units Sold</th>
                  <th className="py-3">Revenue</th>
                </tr>
              </thead>
              <tbody>
                {(reports.products?.best_selling_products || []).length === 0 ? (
                  <tr>
                    <td className="py-6 text-center text-gray-500" colSpan="4">
                      {loading ? "Loading products..." : "No product sales data."}
                    </td>
                  </tr>
                ) : (
                  reports.products.best_selling_products.map((product) => (
                    <tr key={product.id} className="border-b last:border-b-0">
                      <td className="py-3 font-medium text-gray-900">{product.title}</td>
                      <td className="py-3 text-gray-600">{product.category || "-"}</td>
                      <td className="py-3">{product.units_sold}</td>
                      <td className="py-3">{formatCurrency(product.revenue)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
          <h2 className="text-xl font-semibold text-gray-900">Top Customers</h2>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-gray-500">
                  <th className="py-3">Customer</th>
                  <th className="py-3">Email</th>
                  <th className="py-3">Orders</th>
                  <th className="py-3">Spent</th>
                </tr>
              </thead>
              <tbody>
                {(reports.customers?.top_customers || []).length === 0 ? (
                  <tr>
                    <td className="py-6 text-center text-gray-500" colSpan="4">
                      {loading ? "Loading customers..." : "No customer data."}
                    </td>
                  </tr>
                ) : (
                  reports.customers.top_customers.map((customer, index) => (
                    <tr key={`${customer.customer_email}-${index}`} className="border-b last:border-b-0">
                      <td className="py-3 font-medium text-gray-900">{customer.customer_name}</td>
                      <td className="py-3 text-gray-600">{customer.customer_email}</td>
                      <td className="py-3">{customer.total_orders}</td>
                      <td className="py-3">{formatCurrency(customer.total_spent)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
        <h2 className="text-xl font-semibold text-gray-900">Coupon Analytics</h2>
        <p className="mt-1 text-sm text-gray-500">
          Active/inactive/expired coupon breakdown with discount type distribution.
        </p>

        <div className="mt-5 grid grid-cols-2 gap-4 md:grid-cols-4">
          <div className="rounded-xl border border-gray-200 p-4">
            <p className="text-xs text-gray-500">Total</p>
            <p className="mt-1 text-xl font-bold text-gray-900">
              {reports.coupons?.summary?.total_coupons || 0}
            </p>
          </div>
          <div className="rounded-xl border border-gray-200 p-4">
            <p className="text-xs text-gray-500">Active</p>
            <p className="mt-1 text-xl font-bold text-green-600">
              {reports.coupons?.summary?.active_coupons || 0}
            </p>
          </div>
          <div className="rounded-xl border border-gray-200 p-4">
            <p className="text-xs text-gray-500">Inactive</p>
            <p className="mt-1 text-xl font-bold text-yellow-600">
              {reports.coupons?.summary?.inactive_coupons || 0}
            </p>
          </div>
          <div className="rounded-xl border border-gray-200 p-4">
            <p className="text-xs text-gray-500">Expired</p>
            <p className="mt-1 text-xl font-bold text-red-600">
              {reports.coupons?.summary?.expired_coupons || 0}
            </p>
          </div>
        </div>

        <div className="mt-5 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-left text-gray-500">
                <th className="py-3">Discount Type</th>
                <th className="py-3">Coupons</th>
              </tr>
            </thead>
            <tbody>
              {(reports.coupons?.distribution || []).length === 0 ? (
                <tr>
                  <td className="py-5 text-center text-gray-500" colSpan="2">
                    {loading ? "Loading coupon analytics..." : "No coupon analytics data."}
                  </td>
                </tr>
              ) : (
                reports.coupons.distribution.map((item) => (
                  <tr key={item.discount_type} className="border-b last:border-b-0">
                    <td className="py-3 capitalize">{item.discount_type}</td>
                    <td className="py-3">{item.total}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export default Reports;