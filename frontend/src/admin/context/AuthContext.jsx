import {
  createContext,
  useContext,
  useEffect,
  useState,
} from "react";

const AuthContext = createContext();

export function AuthProvider({ children }) {
  const [admin, setAdmin] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem("adminToken");
    const adminData = localStorage.getItem("admin");

    if (token && adminData) {
      try {
        const parsed = JSON.parse(adminData);

        if (parsed && typeof parsed === "object") {
          setAdmin(parsed);
        } else {
          // Fallback agar storage mein pure "undefined" / "null" raw string save ho chuki ho
          localStorage.removeItem("admin");
          localStorage.removeItem("adminToken");
        }
      } catch (error) {
        console.error("Invalid admin data in localStorage:", adminData);

        // Corrupt JSON parsing fail hone par reset values
        localStorage.removeItem("admin");
        localStorage.removeItem("adminToken");
      }
    }

    setLoading(false);
  }, []);

  // Login
  const login = (token, adminData) => {
    localStorage.setItem("adminToken", token);
    localStorage.setItem("admin", JSON.stringify(adminData));

    setAdmin(adminData);
  };

  // Logout
  const logout = () => {
    localStorage.removeItem("adminToken");
    localStorage.removeItem("admin");

    setAdmin(null);
  };

  return (
    <AuthContext.Provider
      value={{
        admin,
        loading,
        login,
        logout,
        isAuthenticated: !!admin,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}