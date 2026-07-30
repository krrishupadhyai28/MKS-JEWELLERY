import { Link, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import { FiTag } from "react-icons/fi";
import LoadingButton from "../../components/LoadingButton/LoadingButton";
import MainLayout from "../../layouts/MainLayout";
import { useCart } from "../../context/CartContext";
import { useCustomerAuth } from "../../context/CustomerAuthContext";
import toast from "react-hot-toast";
import api from "../../../services/api";

function Checkout() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [pageLoading, setPageLoading] = useState(true);
  const [addresses, setAddresses] = useState([]);
  const [selectedAddress, setSelectedAddress] = useState(null);
  const [paymentMethod, setPaymentMethod] = useState("cod");
  const [couponCode, setCouponCode] = useState("");
  const [showCouponForm, setShowCouponForm] = useState(false);

  const {
    cart,
    clearCart,
    subtotal,
    discountAmount,
    finalAmount,
    appliedCoupon,
    couponLoading,
    cartLoading,
    applyCoupon,
    removeCoupon,
    refreshCart,
  } = useCart();
  const { isAuthenticated } = useCustomerAuth();

  useEffect(() => {
    setCouponCode(appliedCoupon?.code || "");
    setShowCouponForm(!appliedCoupon);
  }, [appliedCoupon]);

  useEffect(() => {
    if (!isAuthenticated) {
      toast.error("Please login to view checkout.");
      navigate("/login");
      return;
    }

    const fetchCheckoutData = async () => {
      try {
        await refreshCart({
          silent: true,
          silentCoupon: true,
        });

        const res = await api.get("/api/addresses");
        setAddresses(res.data || []);

        const defaultAddress = res.data?.find((address) => address.is_default);
        if (defaultAddress) {
          setSelectedAddress(defaultAddress.address_id);
        } else if (res.data?.length > 0) {
          setSelectedAddress(res.data[0].address_id);
        }
      } catch (err) {
        toast.error(err.response?.data?.error || "Failed to load checkout details.");
      } finally {
        setPageLoading(false);
      }
    };

    fetchCheckoutData();
  }, [isAuthenticated, navigate]);

  const handlePlaceOrder = async () => {
    if (!isAuthenticated) {
      toast.error("Please login to place your order.");
      navigate("/login");
      return;
    }

    if (cart.length === 0) {
      toast.error("Your cart is empty!");
      return;
    }

    if (!selectedAddress) {
      toast.error("Please select a delivery address.");
      return;
    }

    setLoading(true);

    try {
      await refreshCart({
        silent: true,
        silentCoupon: true,
      });

      const latestAppliedCoupon = JSON.parse(
        localStorage.getItem("appliedCoupon") || "null"
      );

      const response = await api.post("/api/orders", {
        address_id: selectedAddress,
        paymentMethod,
        coupon_code: latestAppliedCoupon?.code || null,
        discount: latestAppliedCoupon?.discount_amount || discountAmount,
        discount_amount: latestAppliedCoupon?.discount_amount || discountAmount,
        final_amount: latestAppliedCoupon?.final_amount || finalAmount,
      });

      toast.success(response.data.message || "Order placed successfully!");
      clearCart();

      navigate("/order-success", {
        state: {
          orderId: response.data.orderId,
        },
      });
    } catch (error) {
      toast.error(
        error.response?.data?.error ||
          error.response?.data?.message ||
          "Failed to place order."
      );
    } finally {
      setLoading(false);
    }
  };

  if (pageLoading) {
    return (
      <MainLayout>
        <div className="flex min-h-screen items-center justify-center bg-[#FAF7F2]">
          <p className="text-xl font-medium text-gray-600">Loading checkout details...</p>
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout>
      <section className="min-h-screen bg-[#FAF7F2] py-20">
        <div className="mx-auto max-w-7xl px-6">
          <h1 className="text-5xl font-bold">Checkout</h1>
          <p className="mt-3 text-gray-500">Complete your order securely.</p>

          <div className="mt-12 grid gap-10 lg:grid-cols-3">
            <div className="space-y-8 lg:col-span-2">
              <div className="rounded-3xl bg-white p-8 shadow">
                <div className="mb-6 flex items-center justify-between">
                  <h2 className="text-2xl font-bold">Choose Delivery Address</h2>
                  <Link
                    to="/saved-address"
                    className="text-sm font-semibold text-[#C9A227] hover:underline"
                  >
                    + Add New Address
                  </Link>
                </div>

                {addresses.length === 0 ? (
                  <div className="rounded-2xl border-2 border-dashed border-gray-200 py-8 text-center">
                    <p className="mb-4 text-gray-500">No saved addresses found.</p>
                    <Link
                      to="/saved-address"
                      className="inline-block rounded-xl bg-black px-6 py-3 font-semibold text-white transition hover:bg-[#C9A227]"
                    >
                      Add Address to Continue
                    </Link>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {addresses.map((address) => (
                      <div
                        key={address.address_id}
                        onClick={() => setSelectedAddress(address.address_id)}
                        className={`flex cursor-pointer items-start gap-4 rounded-xl border p-5 transition ${
                          selectedAddress === address.address_id
                            ? "border-[#C9A227] bg-yellow-50/40"
                            : "border-gray-200 hover:border-gray-300"
                        }`}
                      >
                        <input
                          type="radio"
                          name="selectedAddress"
                          checked={selectedAddress === address.address_id}
                          onChange={() => setSelectedAddress(address.address_id)}
                          className="mt-1 accent-[#C9A227]"
                        />
                        <div className="space-y-0.5 text-sm text-gray-600">
                          <p className="mb-1 text-base font-semibold text-gray-900">
                            {address.full_name}
                          </p>
                          <p>{address.address_line1}</p>
                          {address.address_line2 && <p>{address.address_line2}</p>}
                          <p>
                            {address.city}, {address.state} -{" "}
                            <span className="font-medium text-gray-800">{address.pincode}</span>
                          </p>
                          <p className="pt-1 text-xs text-gray-500">Phone: {address.phone}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-3xl bg-white p-8 shadow">
                <h3 className="mb-6 text-2xl font-bold">Payment Method</h3>
                <div className="space-y-4">
                  <label className="flex cursor-pointer items-center gap-3 rounded-xl border p-4 transition hover:bg-gray-50">
                    <input
                      type="radio"
                      name="paymentMethod"
                      value="cod"
                      checked={paymentMethod === "cod"}
                      onChange={(event) => setPaymentMethod(event.target.value)}
                      className="accent-[#C9A227]"
                    />
                    <span className="font-medium text-gray-800">Cash on Delivery</span>
                  </label>
                  <label className="flex cursor-pointer items-center gap-3 rounded-xl border p-4 transition hover:bg-gray-50">
                    <input
                      type="radio"
                      name="paymentMethod"
                      value="upi"
                      checked={paymentMethod === "upi"}
                      onChange={(event) => setPaymentMethod(event.target.value)}
                      className="accent-[#C9A227]"
                    />
                    <span className="font-medium text-gray-800">UPI Payment</span>
                  </label>
                  <label className="flex cursor-pointer items-center gap-3 rounded-xl border p-4 transition hover:bg-gray-50">
                    <input
                      type="radio"
                      name="paymentMethod"
                      value="card"
                      checked={paymentMethod === "card"}
                      onChange={(event) => setPaymentMethod(event.target.value)}
                      className="accent-[#C9A227]"
                    />
                    <span className="font-medium text-gray-800">Credit / Debit Card</span>
                  </label>
                </div>
              </div>
            </div>

            <div className="h-fit rounded-3xl bg-white p-8 shadow">
              <h2 className="text-2xl font-bold">Order Summary</h2>

              <div className="mt-8 space-y-5">
                {cart.map((item) => (
                  <div key={item.id} className="flex items-start justify-between">
                    <div>
                      <p className="font-medium text-gray-800">{item.name}</p>
                      <p className="mt-1 text-xs text-gray-500">Qty: {item.quantity}</p>
                    </div>
                    <span className="font-medium text-gray-800">
                      ₹{Number(item.subtotal || 0).toLocaleString("en-IN")}
                    </span>
                  </div>
                ))}

                <hr className="border-gray-100" />

                <div className="flex justify-between text-sm text-gray-600">
                  <span>Subtotal</span>
                  <span>₹{subtotal.toLocaleString("en-IN")}</span>
                </div>

                <div className="flex justify-between text-sm text-gray-600">
                  <span>Discount</span>
                  <span className="font-medium text-green-600">
                    -₹{discountAmount.toLocaleString("en-IN")}
                  </span>
                </div>

                <div className="flex justify-between text-sm text-gray-600">
                  <span>Shipping</span>
                  <span className="font-medium text-green-600">FREE</span>
                </div>

                <div className="flex justify-between text-sm text-gray-600">
                  <span>GST</span>
                  <span>Included</span>
                </div>

                {appliedCoupon?.code ? (
                  <div className="flex items-center justify-between rounded-xl bg-green-50 px-4 py-3 text-sm text-green-700">
                    <span className="inline-flex items-center gap-2 font-medium">
                      <FiTag />
                      Applied Coupon
                    </span>
                    <span className="font-bold">{appliedCoupon.code}</span>
                  </div>
                ) : null}

                <div className="flex justify-between pt-2 text-2xl font-bold text-gray-900">
                  <span>Total</span>
                  <span>₹{finalAmount.toLocaleString("en-IN")}</span>
                </div>
              </div>

              <div className="mt-8">
                {appliedCoupon && !showCouponForm ? (
                  <div className="rounded-2xl border border-green-200 bg-green-50 p-4">
                    <p className="text-sm font-medium text-green-700">
                      {appliedCoupon.code} is already applied from your cart.
                    </p>

                    <div className="mt-4 flex gap-3">
                      <button
                        type="button"
                        onClick={() => setShowCouponForm(true)}
                        className="rounded-xl border border-[#C9A227] px-4 py-2 text-sm font-semibold text-[#C9A227] transition hover:bg-[#C9A227] hover:text-white"
                      >
                        Change Coupon
                      </button>
                      <button
                        type="button"
                        onClick={() => removeCoupon(true)}
                        className="rounded-xl border border-red-200 px-4 py-2 text-sm font-semibold text-red-600 transition hover:bg-red-50"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <input
                      type="text"
                      value={couponCode}
                      onChange={(event) => setCouponCode(event.target.value.toUpperCase())}
                      placeholder="Coupon Code"
                      className="w-full rounded-xl border p-4 outline-none focus:border-[#C9A227]"
                    />
                    <button
                      type="button"
                      disabled={couponLoading || cartLoading}
                      onClick={async () => {
                        const success = await applyCoupon(couponCode);

                        if (success) {
                          setShowCouponForm(false);
                        }
                      }}
                      className="mt-4 w-full rounded-xl border border-[#C9A227] py-3 font-semibold text-[#C9A227] transition hover:bg-[#C9A227] hover:text-white disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {couponLoading ? "Applying..." : "Apply Coupon"}
                    </button>
                  </>
                )}
              </div>

              <LoadingButton
                loading={loading}
                disabled={addresses.length === 0 || cartLoading}
                onClick={handlePlaceOrder}
                className="mt-8 w-full rounded-xl bg-black py-4 font-semibold text-white transition hover:bg-[#C9A227] disabled:cursor-not-allowed disabled:bg-gray-300"
              >
                Place Order
              </LoadingButton>
            </div>
          </div>
        </div>
      </section>
    </MainLayout>
  );
}

export default Checkout;
