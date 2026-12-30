// src/context/AuthContext.jsx
import { createContext, useContext, useState, useEffect } from "react";
import api from "../api/client";

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [token, setToken] = useState(localStorage.getItem("accessToken"));
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // Load user profile if token exists
  useEffect(() => {
    let retry;

    const loadUser = async () => {
      if (!token) return setLoading(false);

      try {
        const res = await api.get("auth/me/"); // correct endpoint
        setUser(res.data);
      } catch (err) {
        if (err.response?.status === 401) {
          localStorage.clear();
          setToken(null);
          setUser(null);
        } else {
          retry = setTimeout(loadUser, 3000); // no connection, or the server is restarting
        }
      } finally {
        setLoading(false);
      }
    };

    loadUser();
    return () => clearTimeout(retry);
  }, [token]);

  const login = (access, refresh) => {
    localStorage.setItem("accessToken", access);
    localStorage.setItem("refreshToken", refresh);
    setToken(access);
  };

  const logout = () => {
    localStorage.clear();
    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ token, user, login, logout, loading }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
