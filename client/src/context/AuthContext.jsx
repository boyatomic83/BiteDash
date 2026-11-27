import { createContext, useCallback, useContext, useEffect, useState } from "react";
import api, { TOKEN_KEY, getToken } from "../api/client";

const AuthContext = createContext(null);
const USER_KEY = "bitedash_user";

export const homeFor = (role) => (role === "restaurant" ? "/restaurant" : role === "driver" ? "/driver" : "/");

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(sessionStorage.getItem(USER_KEY));
    } catch {
      return null;
    }
  });
  const [token, setToken] = useState(getToken);
  const [ready, setReady] = useState(!getToken());

  const save = useCallback((t, u) => {
    sessionStorage.setItem(TOKEN_KEY, t);
    sessionStorage.setItem(USER_KEY, JSON.stringify(u));
    setToken(t);
    setUser(u);
  }, []);

  const logout = useCallback(() => {
    sessionStorage.removeItem(TOKEN_KEY);
    sessionStorage.removeItem(USER_KEY);
    sessionStorage.removeItem("bitedash_cart");
    setToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    if (!getToken()) return;
    api
      .get("/auth/me")
      .then(({ data }) => {
        setUser(data.user);
        sessionStorage.setItem(USER_KEY, JSON.stringify(data.user));
      })
      .catch((err) => {
        if (err?.response?.status === 401) logout();
      })
      .finally(() => setReady(true));
  }, [logout]);

  const login = async (email, password) => {
    const { data } = await api.post("/auth/login", { email, password });
    save(data.token, data.user);
    return data.user;
  };

  const register = async (body) => {
    const { data } = await api.post("/auth/register", body);
    save(data.token, data.user);
    return data.user;
  };

  return (
    <AuthContext.Provider value={{ user, token, ready, login, register, logout }}>{children}</AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
