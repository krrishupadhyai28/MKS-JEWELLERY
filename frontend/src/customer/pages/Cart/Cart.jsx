import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  FiMinus,
  FiPlus,
  FiTrash2,
  FiShoppingBag,
  FiTag,
} from "react-icons/fi";

import MainLayout from "../../layouts/MainLayout";
import { useCart } from "../../context/CartContext";

function Cart() {
  const {
    cart,
    cartLoading,
    removeFromCart,
    increaseQuantity,
    decreaseQuantity,
    subtotal,
    totalItems,
    discountAmount,
    finalAmount,
    appliedCoupon,
    couponLoading,
    applyCoupon,
    removeCoupon,
    refreshCart,
  } = useCart();

  const [couponCode, setCouponCode] = useState("");
  const [showCouponForm, setShowCouponForm] = useState(false);

  useEffect(() => {
    setCouponCode(appliedCoupon?.code || "");
    setShowCouponForm(!appliedCoupon);
  }, [appliedCoupon]);

  useEffect(() => {
    refreshCart({
      silent: true,
      silentCoupon: true,
    });
  }, []);

  return (
    <MainLayout>
      <section className="min-h-screen bg-[#FAF7F2] py-20">
        <div className="mx-auto max-w-7xl px-6">
          <div className="mb-12">
            <h1 className="text-5xl font-bold text-[#111111]">Shopping Cart</h1>
            <p className="mt-3 text-lg text-gray-500">
              Review your selected jewellery items before checkout.
            </p>
          </div>

          {cartLoading && cart.length === 0 ? (
            <div className="rounded-3xl bg-white py-24 text-center shadow">
              <p className="text-lg font-medium text-gray-500">Loading cart...</p>
            </div>
          ) : cart.length === 0 ? (
            <div className="rounded-3xl bg-white py-24 text-center shadow">
              <FiShoppingBag size={70} className="mx-auto text-[#C9A227]" />
              <h2 className="mt-8 text-3xl font-bold">Your Cart is Empty</h2>
              <p className="mt-3 text-gray-500">
                Looks like you haven&apos;t added any jewellery yet.
              </p>
              <Link
                to="/shop"
                className="mt-8 inline-block rounded-xl bg-black px-8 py-4 font-semibold text-white transition hover:bg-[#C9A227]"
              >
                Continue Shopping
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-10 lg:grid-cols-3">
              <div className="rounded-3xl bg-white p-8 shadow lg:col-span-2">
                <h2 className="mb-8 text-2xl font-bold">Cart Items</h2>

                {cart.map((product) => (
                  <div
                    key={product.id}
                    className="mb-8 flex flex-col gap-6 border-b pb-8 sm:flex-row"
                  >
                    <img
                      src={product.image || "https://placehold.co/300x400"}
                      alt={product.name}
                      onError={(event) => {
                        event.currentTarget.src = "https://placehold.co/300x400";
                      }}
                      className="h-40 w-32 rounded-2xl object-cover"
                    />

                    <div className="flex-1">
                      <h3 className="text-2xl font-semibold">{product.name}</h3>
                      {product.category ? (
                        <p className="mt-2 text-gray-500">{product.category}</p>
                      ) : null}

                      <p className="mt-6 text-3xl font-bold">
                        ₹{Number(product.price || 0).toLocaleString("en-IN")}
                      </p>
                    </div>

                    <div className="flex flex-col items-end justify-between">
                      <button
                        onClick={() => removeFromCart(product.id)}
                        disabled={cartLoading}
                        className="rounded-xl p-2 text-red-500 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60"
                        aria-label={`Remove ${product.name} from cart`}
                      >
                        <FiTrash2 size={22} />
                      </button>

                      <div className="mt-6 flex items-center gap-4 rounded-xl border px-3 py-2">
                        <button
                          onClick={() => decreaseQuantity(product.id)}
                          disabled={cartLoading}
                          className="rounded-lg p-2 transition hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-60"
                          aria-label={`Decrease quantity for ${product.name}`}
                        >
                          <FiMinus />
                        </button>

                        <span className="w-8 text-center text-lg font-bold">
                          {product.quantity}
                        </span>

                        <button
                          onClick={() => increaseQuantity(product.id)}
                          disabled={cartLoading}
                          className="rounded-lg p-2 transition hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-60"
                          aria-label={`Increase quantity for ${product.name}`}
                        >
                          <FiPlus />
                        </button>
                      </div>

                      <p className="mt-6 text-xl font-bold text-[#C9A227]">
                        ₹{Number(product.subtotal || 0).toLocaleString("en-IN")}
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              <div className="h-fit rounded-3xl bg-white p-8 shadow">
                <h2 className="text-2xl font-bold">Order Summary</h2>

                <div className="mt-8 space-y-5">
                  <div className="flex justify-between">
                    <span className="text-gray-600">Total Items</span>
                    <span className="font-semibold">{totalItems}</span>
                  </div>

                  <div className="flex justify-between">
                    <span className="text-gray-600">Subtotal</span>
                    <span className="font-semibold">₹{subtotal.toLocaleString("en-IN")}</span>
                  </div>

                  <div className="flex justify-between">
                    <span className="text-gray-600">Discount</span>
                    <span className="font-semibold text-green-600">
                      -₹{discountAmount.toLocaleString("en-IN")}
                    </span>
                  </div>

                  <div className="flex justify-between">
                    <span className="text-gray-600">Shipping</span>
                    <span className="font-semibold text-green-600">FREE</span>
                  </div>

                  <div className="flex justify-between">
                    <span className="text-gray-600">GST</span>
                    <span className="text-gray-500">Included</span>
                  </div>

                  {appliedCoupon?.code ? (
                    <div className="flex items-center justify-between rounded-xl bg-green-50 px-4 py-3 text-sm text-green-700">
                      <span className="inline-flex items-center gap-2 font-medium">
                        <FiTag />
                        Coupon Applied
                      </span>
                      <span className="font-bold">{appliedCoupon.code}</span>
                    </div>
                  ) : null}

                  <hr />

                  <div className="flex justify-between text-3xl font-bold">
                    <span>Total</span>
                    <span className="text-[#C9A227]">
                      ₹{finalAmount.toLocaleString("en-IN")}
                    </span>
                  </div>
                </div>

                <div className="mt-10">
                  {appliedCoupon && !showCouponForm ? (
                    <div className="rounded-2xl border border-green-200 bg-green-50 p-4">
                      <p className="text-sm font-medium text-green-700">
                        {appliedCoupon.code} is already applied to your cart and will be reused at checkout.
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

                <Link
                  to="/checkout"
                  className="mt-10 block w-full rounded-xl bg-black py-4 text-center text-lg font-semibold text-white transition hover:bg-[#C9A227]"
                >
                  Proceed To Checkout
                </Link>

                <Link
                  to="/shop"
                  className="mt-4 block w-full rounded-xl border border-[#111111] py-4 text-center font-semibold transition hover:bg-[#111111] hover:text-white"
                >
                  Continue Shopping
                </Link>
              </div>
            </div>
          )}
        </div>
      </section>
    </MainLayout>
  );
}

export default Cart;
