import { useState, useEffect } from "react";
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

function Coupons() {
  const [coupons, setCoupons] = useState([]);
  const [filteredCoupons, setFilteredCoupons] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selectedCoupon, setSelectedCoupon] = useState(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [viewOpen, setViewOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("All Status");

  useEffect(() => {
    fetchCoupons();
  }, []);

  useEffect(() => {
    applyFilters();
  }, [coupons, searchQuery, statusFilter]);

  const fetchCoupons = async () => {
    setLoading(true);
    try {
      const data = await couponService.getAllCoupons();
      setCoupons(data);
      toast.success("Coupons loaded successfully");
    } catch (error) {
      console.error("Error fetching coupons:", error);
      toast.error("Failed to load coupons");
    } finally {
      setLoading(false);
    }
  };

  const applyFilters = () => {
    let filtered = coupons;

    // Search by code
    if (searchQuery) {
      filtered = filtered.filter((coupon) =>
        coupon.code.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }

    // Filter by status
    if (statusFilter !== "All Status") {
      if (statusFilter === "Active") {
        filtered = filtered.filter(
          (coupon) =>
            coupon.is_active &&
            (!coupon.expiry_date ||
              new Date(coupon.expiry_date) > new Date())
        );
      } else if (statusFilter === "Expired") {
        filtered = filtered.filter(
          (coupon) =>
            coupon.expiry_date &&
            new Date(coupon.expiry_date) <= new Date()
        );
      } else if (statusFilter === "Inactive") {
        filtered = filtered.filter((coupon) => !coupon.is_active);
      }
    }

    setFilteredCoupons(filtered);
  };

  const handleCreate = async (formData) => {
    setLoading(true);
    try {
      await couponService.createCoupon(formData);
      toast.success("Coupon created successfully");
      setModalOpen(false);
      setSelectedCoupon(null);
      fetchCoupons();
    } catch (error) {
      console.error("Error creating coupon:", error);
      toast.error(error.response?.data?.error || "Failed to create coupon");
    } finally {
      setLoading(false);
    }
  };

  const handleUpdate = async (formData) => {
    setLoading(true);
    try {
      await couponService.updateCoupon(selectedCoupon.coupon_id, formData);
      toast.success("Coupon updated successfully");
      setModalOpen(false);
      setSelectedCoupon(null);
      fetchCoupons();
    } catch (error) {
      console.error("Error updating coupon:", error);
      toast.error(error.response?.data?.error || "Failed to update coupon");
    } finally {
      setLoading(false);
    }
  };

  const handleSave = (formData) => {
    if (selectedCoupon) {
      handleUpdate(formData);
    } else {
      handleCreate(formData);
    }
  };

  const handleDelete = async (coupon) => {
    setLoading(true);
    try {
      await couponService.deleteCoupon(coupon.coupon_id);
      toast.success("Coupon deleted successfully");
      setDeleteOpen(false);
      setSelectedCoupon(null);
      fetchCoupons();
    } catch (error) {
      console.error("Error deleting coupon:", error);
      toast.error(error.response?.data?.error || "Failed to delete coupon");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-8">

      {/* Header */}

      <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">

        <div>

          <h1 className="text-3xl font-bold text-gray-900">
            Coupons
          </h1>

          <p className="mt-2 text-gray-500">
            Create and manage discount coupons for your jewellery store.
          </p>

        </div>

        <button
          onClick={() => {
            setSelectedCoupon(null);
            setModalOpen(true);
          }}
          className="flex items-center gap-2 rounded-xl bg-[#C9A227] px-6 py-3 font-semibold text-white transition hover:bg-[#b08d1f]"
          disabled={loading}
        >
          <FaPlus />

          Add Coupon

        </button>

      </div>

      {/* Search & Filter */}

      <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-4">

          <div className="relative lg:col-span-2">

            <FaSearch className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />

            <input
              type="text"
              placeholder="Search coupons by code..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-xl border border-gray-300 py-3 pl-11 pr-4 outline-none focus:border-[#C9A227]"
            />

          </div>

          <select 
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-gray-300 px-4 py-3 outline-none focus:border-[#C9A227]"
          >

            <option>All Status</option>
            <option>Active</option>
            <option>Expired</option>
            <option>Inactive</option>

          </select>

          <button className="flex items-center justify-center gap-2 rounded-xl border border-gray-300 hover:bg-gray-50">

            <FaFilter />

            Filter

          </button>

        </div>

        <div className="mt-4 flex items-center justify-between text-sm text-gray-600">
          <span>
            Showing {filteredCoupons.length} of {coupons.length} coupons
          </span>
        </div>

      </div>

      {/* Coupon Table */}

      <CouponTable
        coupons={filteredCoupons}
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
      />

      {/* Add / Edit Coupon */}

      <CouponModal
        open={modalOpen}
        coupon={selectedCoupon}
        loading={loading}
        onClose={() => {
          setModalOpen(false);
          setSelectedCoupon(null);
        }}
        onSave={handleSave}
      />

      {/* View Coupon */}

      <ViewCouponModal
        open={viewOpen}
        coupon={selectedCoupon}
        onClose={() => {
          setViewOpen(false);
          setSelectedCoupon(null);
        }}
      />

      {/* Delete Coupon */}

      <DeleteCouponModal
        open={deleteOpen}
        coupon={selectedCoupon}
        loading={loading}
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