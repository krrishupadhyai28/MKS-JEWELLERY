import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import settingService from "../../../services/settingService";

const initialProfile = {
  fullName: "",
  email: "",
  phone: "",
  role: "Administrator",
};

function ProfileSettings() {
  const [profile, setProfile] = useState(initialProfile);
  const [initialData, setInitialData] = useState(initialProfile);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const isDirty = useMemo(
    () =>
      profile.fullName !== initialData.fullName ||
      profile.email !== initialData.email ||
      profile.phone !== initialData.phone,
    [initialData, profile]
  );

  useEffect(() => {
    const loadProfile = async () => {
      try {
        setLoading(true);
        const data = await settingService.getAdminProfile();
        const merged = {
          fullName: data.fullName || "",
          email: data.email || "",
          phone: data.phone || "",
          role: data.role || "Administrator",
        };
        setProfile(merged);
        setInitialData(merged);
      } catch (error) {
        toast.error(error.response?.data?.error || "Failed to load profile.");
      } finally {
        setLoading(false);
      }
    };

    loadProfile();
  }, []);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setProfile((prev) => ({ ...prev, [name]: value }));
  };

  const validate = () => {
    if (!profile.fullName.trim()) return "Full name is required.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(profile.email.trim())) return "Please enter a valid email.";
    if (profile.phone.trim() && !/^[6-9]\d{9}$/.test(profile.phone.trim())) {
      return "Phone number must be a valid 10-digit Indian mobile number.";
    }
    return "";
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const validationError = validate();
    if (validationError) {
      toast.error(validationError);
      return;
    }

    try {
      setSaving(true);
      const response = await settingService.updateAdminProfile({
        fullName: profile.fullName,
        email: profile.email,
        phone: profile.phone,
      });
      const updated = { ...profile };
      setInitialData(updated);
      toast.success(response.message || "Profile updated successfully.");
    } catch (error) {
      toast.error(error.response?.data?.error || "Failed to update profile.");
    } finally {
      setSaving(false);
    }
  };

  const resetChanges = () => setProfile(initialData);

  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-8 shadow-sm">
      <div className="mb-8">
        <h2 className="text-2xl font-bold text-gray-900">Profile Settings</h2>
        <p className="mt-2 text-gray-500">Update your administrator profile information.</p>
      </div>

      {loading ? (
        <div className="py-8 text-center text-gray-500">Loading profile settings...</div>
      ) : (
        <form onSubmit={handleSubmit} className="grid gap-6 md:grid-cols-2" noValidate>
          <div>
            <label htmlFor="fullName" className="mb-2 block font-medium">
              Full Name
            </label>
            <input
              id="fullName"
              type="text"
              name="fullName"
              value={profile.fullName}
              onChange={handleChange}
              className="w-full rounded-xl border border-gray-300 px-4 py-3 outline-none focus:border-[#C9A227]"
              required
            />
          </div>

          <div>
            <label htmlFor="adminEmail" className="mb-2 block font-medium">
              Email
            </label>
            <input
              id="adminEmail"
              type="email"
              name="email"
              value={profile.email}
              onChange={handleChange}
              className="w-full rounded-xl border border-gray-300 px-4 py-3 outline-none focus:border-[#C9A227]"
              required
            />
          </div>

          <div>
            <label htmlFor="adminPhone" className="mb-2 block font-medium">
              Phone Number
            </label>
            <input
              id="adminPhone"
              type="tel"
              name="phone"
              value={profile.phone}
              onChange={handleChange}
              className="w-full rounded-xl border border-gray-300 px-4 py-3 outline-none focus:border-[#C9A227]"
            />
          </div>

          <div>
            <label htmlFor="adminRole" className="mb-2 block font-medium">
              Role
            </label>
            <input
              id="adminRole"
              type="text"
              value={profile.role}
              disabled
              className="w-full cursor-not-allowed rounded-xl border border-gray-200 bg-gray-100 px-4 py-3"
            />
          </div>

          <div className="md:col-span-2 flex flex-wrap justify-end gap-3">
            <button
              type="button"
              onClick={resetChanges}
              disabled={!isDirty || saving}
              className="rounded-xl border border-gray-300 px-6 py-3 font-semibold transition hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Reset
            </button>
            <button
              type="submit"
              disabled={!isDirty || saving}
              className="rounded-xl bg-[#C9A227] px-8 py-3 font-semibold text-white transition hover:bg-[#b08d1f] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving ? "Saving..." : "Update Profile"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

export default ProfileSettings;
