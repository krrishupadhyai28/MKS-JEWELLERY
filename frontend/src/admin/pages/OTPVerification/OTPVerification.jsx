import { useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { FaArrowLeft, FaShieldAlt } from "react-icons/fa";
import toast from "react-hot-toast";
import authService from "../../../services/authService";

function OTPVerification() {
  const navigate = useNavigate();
  const location = useLocation();
  const email = location.state?.email || "";
  const role = location.state?.role || "admin";

  const [otp, setOtp] = useState(["", "", "", "", "", ""]);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const inputRefs = useRef([]);

  const handleChange = (value, index) => {
    if (!/^[0-9]?$/.test(value)) return;

    const next = [...otp];
    next[index] = value;
    setOtp(next);

    if (value && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (e, index) => {
    if (e.key === "Backspace" && !otp[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handlePaste = (e) => {
    const pasted = e.clipboardData.getData("Text").replace(/\D/g, "").slice(0, 6);
    if (!pasted) return;

    e.preventDefault();
    const next = pasted.split("");
    while (next.length < 6) next.push("");
    setOtp(next);
    const focusIndex = Math.min(pasted.length, 5);
    inputRefs.current[focusIndex]?.focus();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const enteredOTP = otp.join("");
    if (!email) {
      toast.error("Session expired. Please request OTP again.");
      navigate("/admin/forgot-password");
      return;
    }

    if (!/^\d{6}$/.test(enteredOTP)) {
      toast.error("Please enter a valid 6-digit OTP.");
      return;
    }

    try {
      setLoading(true);
      const response = await authService.verifyOtp({
        email,
        otp: enteredOTP,
        role,
      });

      sessionStorage.setItem("adminResetToken", response.resetToken);
      sessionStorage.setItem("adminResetEmail", email);
      toast.success(response.message || "OTP verified successfully.");
      navigate("/admin/reset-password", { state: { email, role } });
    } catch (error) {
      toast.error(error.response?.data?.error || "OTP verification failed.");
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (!email) {
      toast.error("Session expired. Please request OTP again.");
      navigate("/admin/forgot-password");
      return;
    }

    try {
      setResending(true);
      const response = await authService.forgotPassword({ email, role });
      if (response.debugOtp) {
        toast.success(`OTP regenerated (dev): ${response.debugOtp}`);
      } else {
        toast.success(response.message || "OTP resent successfully.");
      }
      setOtp(["", "", "", "", "", ""]);
      inputRefs.current[0]?.focus();
    } catch (error) {
      toast.error(error.response?.data?.error || "Unable to resend OTP.");
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F8F6F2] p-6">
      <div className="w-full max-w-md rounded-3xl border border-gray-200 bg-white p-8 shadow-2xl">
        <div className="flex justify-center">
          <div className="flex h-20 w-20 items-center justify-center rounded-full bg-[#FFF8E6]">
            <FaShieldAlt size={35} className="text-[#C9A227]" />
          </div>
        </div>

        <div className="mt-6 text-center">
          <h1 className="text-3xl font-bold text-gray-900">OTP Verification</h1>
          <p className="mt-2 text-gray-500">Enter the 6-digit code sent to {email || "your email"}.</p>
        </div>

        <form onSubmit={handleSubmit} className="mt-8">
          <div className="flex justify-center gap-3" onPaste={handlePaste}>
            {otp.map((digit, index) => (
              <input
                key={index}
                ref={(el) => {
                  inputRefs.current[index] = el;
                }}
                type="text"
                inputMode="numeric"
                maxLength="1"
                value={digit}
                onChange={(e) => handleChange(e.target.value, index)}
                onKeyDown={(e) => handleKeyDown(e, index)}
                aria-label={`OTP digit ${index + 1}`}
                className="h-14 w-14 rounded-xl border border-gray-300 text-center text-xl font-bold outline-none transition focus:border-[#C9A227]"
              />
            ))}
          </div>

          <button
            type="submit"
            disabled={loading}
            className="mt-8 w-full rounded-xl bg-[#C9A227] py-3 font-semibold text-white transition hover:bg-[#B08D1F] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? "Verifying..." : "Verify OTP"}
          </button>
        </form>

        <div className="mt-6 text-center">
          <button
            type="button"
            onClick={handleResend}
            disabled={resending}
            className="font-medium text-[#C9A227] hover:underline disabled:cursor-not-allowed disabled:opacity-60"
          >
            {resending ? "Resending..." : "Resend OTP"}
          </button>
        </div>

        <div className="mt-6 text-center">
          <Link to="/admin/forgot-password" className="inline-flex items-center gap-2 font-medium text-[#C9A227] hover:underline">
            <FaArrowLeft />
            Back
          </Link>
        </div>
      </div>
    </div>
  );
}

export default OTPVerification;
