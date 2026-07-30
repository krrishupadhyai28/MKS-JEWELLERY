import { useCallback, useEffect, useMemo, useState } from "react";
import {
  FaPlus,
  FaSearch,
  FaFilter,
} from "react-icons/fa";
import toast from "react-hot-toast";

import couponService from "../../../services/couponService";
import CouponTable from "../../components/CouponTable/CouponTable";
import CouponModal from "../../components/CouponModal/CouponModal";
import ViewCouponModal from "../../components/ViewCouponModal/ViewCouponModal";
import DeleteCouponModal from "../../components/DeleteCouponModal/DeleteCouponModal";

// Helper: Safely converts date to timestamp, defaults to 0 if invalid
const getTimestamp = (value) => {
  if (!value) return 0;
  const time = new Date(value).getTime();
  return Number.isNaN(time) ? 0 : time;
};

const isCouponExpired = (coupon) => {
  if (!coupon.expiry_date) return false;

  const expiryTime = getTimestamp(coupon.expiry_date);
  if (expiryTime === 0) return false;

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  return expiryTime < today.getTime();
};

// Helper: Robust check for usage limit edge cases
const isCouponExhausted = (coupon) => {
  const limit = Number(coupon.usage_limit);

  if (!Number.isFinite(limit) || limit <= 0) {
    return false;
  }

  return Number(coupon.used_count || 0) >= limit;
};

function Coupons() {
  const [coupons, setCoupons] = useState([]);
  const [stats, setStats] = useState({ 
    total_coupons: 0, 
    active_coupons: 0, 
    inactive_coupons: 0, 
    expired_coupons: 0,
    exhausted_coupons: 0
  });
  const [loading, setLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [selectedCoupon, setSelectedCoupon] = useState(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [viewOpen, setViewOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [sortBy, setSortBy] = useState("newest");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const loadCoupons = useCallback(async () => {
    setLoading(true);
    try {
      const [couponData, statsData] = await Promise.all([
        couponService.getAllCoupons(),
        couponService.getCouponStats(),
      ]);
      setCoupons(Array.isArray(couponData) ? couponData : []);
      
      setStats({
        total_coupons: 0,
        active_coupons: 0,
        inactive_coupons: 0,
        expired_coupons: 0,
        exhausted_coupons: 0,
        ...statsData,
      });
    } catch (error) {
      console.error("Error fetching coupons:", error);
      toast.error("Failed to load coupons");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timeout = setTimeout(() => {
      setDebouncedSearchQuery(searchQuery.trim());
    }, 300);

    return () => clearTimeout(timeout);
  }, [searchQuery]);

  useEffect(() => {
    loadCoupons();
  }, [loadCoupons]);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearchQuery, statusFilter, sortBy, pageSize]);

  const filteredCoupons = useMemo(() => {
    let filtered = [...coupons];

    // 1. Null-Safe Search Filter
    if (debouncedSearchQuery) {
      filtered = filtered.filter((coupon) =>
        (coupon.code || "")
          .toLowerCase()
          .includes(debouncedSearchQuery.toLowerCase())
      );
    }

    if (statusFilter !== "All") {
      if (statusFilter === "Active") {
        filtered = filtered.filter(
          (coupon) => coupon.is_active && !isCouponExpired(coupon) && !isCouponExhausted(coupon)
        );
      } else if (statusFilter === "Expired") {
        filtered = filtered.filter((coupon) => isCouponExpired(coupon));
      } else if (statusFilter === "Exhausted") {
        filtered = filtered.filter((coupon) => isCouponExhausted(coupon));
      } else if (statusFilter === "Inactive") {
        filtered = filtered.filter((coupon) => !coupon.is_active);
      }
    }

    // 2. Safe Date & Attribute Sorting
    switch (sortBy) {
      case "oldest":
        filtered.sort((a, b) => getTimestamp(a.created_at) - getTimestamp(b.created_at));
        break;
      case "code-asc":
        filtered.sort((a, b) => (a.code || "").localeCompare(b.code || ""));
        break;
      case "code-desc":
        filtered.sort((a, b) => (b.code || "").localeCompare(a.code || ""));
        break;
      case "expiry":
        filtered.sort((a, b) => {
          const firstValue = a.expiry_date ? getTimestamp(a.expiry_date) : 8640000000000000;
          const secondValue = b.expiry_date ? getTimestamp(b.expiry_date) : 8640000000000000;
          return firstValue - secondValue;
        });
        break;
      case "usage":
        filtered.sort(
          (a, b) => Number(b.used_count || 0) - Number(a.used_count || 0)
        );
        break;
      case "newest":
      default:
        filtered.sort((a, b) => getTimestamp(b.created_at) - getTimestamp(a.created_at));
        break;
    }

    return filtered;
  }, [coupons, debouncedSearchQuery, sortBy, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredCoupons.length / pageSize));

  const paginatedCoupons = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filteredCoupons.slice(start, start + pageSize);
  }, [filteredCoupons, page, pageSize]);

  const handleCreate = async (formData) => {
    setIsSaving(true);
    try {
      await couponService.createCoupon(formData);
      toast.success("Coupon created successfully");
      setSelectedCoupon(null);
      await loadCoupons();
      return true;
    } catch (error) {
      console.error("Error creating coupon:", error);
      toast.error(error.response?.data?.error || "Failed to create coupon");
      return false;
    } finally {
      setIsSaving(false);
    }
  };

  const handleUpdate = async (formData) => {
    setIsSaving(true);
    try {
      await couponService.updateCoupon(selectedCoupon.coupon_id, formData);
      toast.success("Coupon updated successfully");
      setSelectedCoupon(null);
      await loadCoupons();
      return true;
    } catch (error) {
      console.error("Error updating coupon:", error);
      toast.error(error.response?.data?.error || "Failed to update coupon");
      return false;
    } finally {
      setIsSaving(false);
    }
  };

  const handleSave = (formData) => {
    if (selectedCoupon) {
      return handleUpdate(formData);
    }

    return handleCreate(formData);
  };

  const handleDelete = async (coupon) => {
    setIsSaving(true);
    try {
      await couponService.deleteCoupon(coupon.coupon_id);
      toast.success("Coupon deleted successfully");
      setDeleteOpen(false);
      setSelectedCoupon(null);
      await loadCoupons();
    } catch (error) {
      console.error("Error deleting coupon:", error);
      toast.error(error.response?.data?.error || "Failed to delete coupon");
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleStatus = async (coupon) => {
    const previousState = coupon.is_active;
    setCoupons((current) =>
      current.map((item) => (item.coupon_id === coupon.coupon_id ? { ...item, is_active: !item.is_active } : item))
    );

    setIsSaving(true);
    try {
      const response = await couponService.toggleCouponStatus(coupon.coupon_id);
      toast.success(response?.coupon?.is_active ? "Coupon activated successfully" : "Coupon deactivated successfully");
      await loadCoupons();
    } catch (error) {
      setCoupons((current) =>
        current.map((item) => (item.coupon_id === coupon.coupon_id ? { ...item, is_active: previousState } : item))
      );
      toast.error(error.response?.data?.error || "Failed to update coupon status");
    } finally {
      setIsSaving(false);
    }
  };

  const statsCards = [
    { title: "Total Coupons", value: stats.total_coupons, accent: "bg-[#F8F6F2] text-[#C9A227]" },
    { title: "Active", value: stats.active_coupons, accent: "bg-green-50 text-green-700" },
    { title: "Inactive", value: stats.inactive_coupons, accent: "bg-gray-100 text-gray-700" },
    { title: "Expired", value: stats.expired_coupons, accent: "bg-red-50 text-red-700" },
  ];

  const emptyStateTitle = debouncedSearchQuery || statusFilter !== "All"
    ? "No coupons match your current filters"
    : "No coupons found";

  const emptyStateDescription = debouncedSearchQuery || statusFilter !== "All"
    ? "Try changing your search or filter criteria."
    : "Create a coupon to get started.";

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Coupons</h1>
          <p className="mt-2 text-gray-500">Create and manage discount coupons for your jewellery store.</p>
        </div>

        <button
          type="button"
          onClick={() => {
            setSelectedCoupon(null);
            setModalOpen(true);
          }}
          className="flex items-center gap-2 rounded-xl bg-[#C9A227] px-6 py-3 font-semibold text-white transition hover:bg-[#b08d1f]"
          disabled={loading || isSaving}
        >
          <FaPlus />
          Add Coupon
        </button>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {loading
          ? Array.from({ length: 4 }).map((_, index) => (
              <div key={index} className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
                <div className="h-4 w-24 animate-pulse rounded bg-gray-200" />
                <div className="mt-4 h-8 w-16 animate-pulse rounded bg-gray-200" />
              </div>
            ))
          : statsCards.map((card) => (
              <div key={card.title} className={`rounded-2xl border border-gray-200 p-5 shadow-sm ${card.accent}`}>
                <p className="text-sm font-medium">{card.title}</p>
                <p className="mt-3 text-3xl font-semibold">{card.value}</p>
              </div>
            ))}
      </div>

      <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-4">
          <div className="relative lg:col-span-2">
            <FaSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              placeholder="Search coupons by code..."
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              className="w-full rounded-xl border border-gray-300 py-3 pl-11 pr-4 outline-none focus:border-[#C9A227]"
              aria-label="Search coupons"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            className="rounded-xl border border-gray-300 px-4 py-3 outline-none focus:border-[#C9A227]"
            aria-label="Filter coupons by status"
          >
            <option value="All">All</option>
            <option value="Active">Active</option>
            <option value="Expired">Expired</option>
            <option value="Exhausted">Exhausted</option>
            <option value="Inactive">Inactive</option>
          </select>

          <select
            value={sortBy}
            onChange={(event) => setSortBy(event.target.value)}
            className="rounded-xl border border-gray-300 px-4 py-3 outline-none focus:border-[#C9A227]"
            aria-label="Sort coupons"
          >
            <option value="newest">Newest</option>
            <option value="oldest">Oldest</option>
            <option value="code-asc">Code A-Z</option>
            <option value="code-desc">Code Z-A</option>
            <option value="expiry">Expiry</option>
            <option value="usage">Most Used</option>
          </select>
        </div>

        <div className="mt-4 flex flex-col gap-3 text-sm text-gray-600 md:flex-row md:items-center md:justify-between">
          <span>Showing {filteredCoupons.length} of {coupons.length} coupons</span>
          <div className="flex items-center gap-2">
            <FaFilter />
            <span>Filter & Sort ready</span>
          </div>
        </div>
      </div>

      <CouponTable
        coupons={paginatedCoupons}
        loading={loading}
        onView={(coupon) => {
          setSelectedCoupon(coupon);
          setViewOpen(true);
        }}
        onEdit={(coupon) => {
          setSelectedCoupon(coupon);
          setModalOpen(true);
        }}
        onDelete={(coupon) => {
          setSelectedCoupon(coupon);
          setDeleteOpen(true);
        }}
        onToggleStatus={handleToggleStatus}
        emptyTitle={emptyStateTitle}
        emptyDescription={emptyStateDescription}
      />

      {!loading && filteredCoupons.length > 0 ? (
        <div className="flex flex-col gap-4 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm md:flex-row md:items-center md:justify-between">
          <div className="text-sm text-gray-600">
            Showing {Math.min((page - 1) * pageSize + 1, filteredCoupons.length)}–{Math.min(page * pageSize, filteredCoupons.length)} of {filteredCoupons.length} results
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <select
              value={pageSize}
              onChange={(event) => setPageSize(Number(event.target.value))}
              className="rounded-xl border border-gray-300 px-3 py-2 outline-none focus:border-[#C9A227]"
              aria-label="Select page size"
            >
              <option value={10}>10 per page</option>
              <option value={25}>25 per page</option>
              <option value={50}>50 per page</option>
              <option value={100}>100 per page</option>
            </select>

            <button type="button" onClick={() => setPage((current) => Math.max(1, current - 1))} disabled={page === 1} className="rounded-xl border border-gray-300 px-4 py-2 disabled:opacity-50">
              Previous
            </button>
            <span className="text-sm text-gray-600">Page {page} of {totalPages}</span>
            <button type="button" onClick={() => setPage((current) => Math.min(totalPages, current + 1))} disabled={page === totalPages} className="rounded-xl border border-gray-300 px-4 py-2 disabled:opacity-50">
              Next
            </button>
          </div>
        </div>
      ) : null}

      <CouponModal
        open={modalOpen}
        coupon={selectedCoupon}
        loading={isSaving}
        onClose={() => {
          setModalOpen(false);
          setSelectedCoupon(null);
        }}
        onSave={handleSave}
      />

      <ViewCouponModal
        open={viewOpen}
        coupon={selectedCoupon}
        onClose={() => {
          setViewOpen(false);
          setSelectedCoupon(null);
        }}
      />

      <DeleteCouponModal
        open={deleteOpen}
        coupon={selectedCoupon}
        loading={isSaving}
        onClose={() => {
          setDeleteOpen(false);
          setSelectedCoupon(null);
        }}
        onDelete={handleDelete}
      />
    </div>
  );
}

export default Coupons;