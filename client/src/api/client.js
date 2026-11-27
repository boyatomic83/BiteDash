import axios from "axios";

export const TOKEN_KEY = "bitedash_token";

// sessionStorage (not localStorage) so each tab can be logged in as a different role.
export const getToken = () => sessionStorage.getItem(TOKEN_KEY);

const api = axios.create({ baseURL: "/api" });

api.interceptors.request.use((config) => {
  const token = getToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

export const errMsg = (err) => err?.response?.data?.message || err?.message || "Something went wrong";

export default api;
