import { useCallback, useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import settingService from "../../services/settingService";

const useSettingsSection = (section, defaults) => {
  const [formData, setFormData] = useState(defaults);
  const [initialData, setInitialData] = useState(defaults);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const isDirty = useMemo(
    () => JSON.stringify(formData) !== JSON.stringify(initialData),
    [formData, initialData]
  );

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const response = await settingService.getAdminSettingSection(section);
      const merged = { ...defaults, ...(response.settings || {}) };
      setFormData(merged);
      setInitialData(merged);
    } catch (error) {
      toast.error(error.response?.data?.error || "Failed to load settings.");
    } finally {
      setLoading(false);
    }
  }, [defaults, section]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  const handleChange = (event) => {
    const { name, value, type, checked } = event.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  const resetChanges = () => {
    setFormData(initialData);
  };

  const save = async ({ validate, successMessage }) => {
    if (!isDirty) {
      return false;
    }

    if (validate) {
      const validationMessage = validate(formData);
      if (validationMessage) {
        toast.error(validationMessage);
        return false;
      }
    }

    try {
      setSaving(true);
      const response = await settingService.updateAdminSettingSection(section, formData);
      const merged = { ...defaults, ...(response.settings || formData) };
      setFormData(merged);
      setInitialData(merged);
      toast.success(successMessage || response.message || "Settings saved successfully.");
      return true;
    } catch (error) {
      toast.error(error.response?.data?.error || "Failed to save settings.");
      return false;
    } finally {
      setSaving(false);
    }
  };

  return {
    formData,
    setFormData,
    loading,
    saving,
    isDirty,
    handleChange,
    resetChanges,
    save,
    reload: load,
  };
};

export default useSettingsSection;
