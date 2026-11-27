import { useQuery, useQueryClient } from "@tanstack/react-query";
import api from "../api/client";
import { useRoom, useSocketEvent } from "../context/SocketContext";

// Loads an order and keeps it live via the order:<id> socket room.
export function useOrder(id) {
  const qc = useQueryClient();
  const key = ["order", id];
  const query = useQuery({
    queryKey: key,
    queryFn: () => api.get(`/orders/${id}`).then((r) => r.data.order),
    enabled: !!id,
    refetchInterval: 30000, // backup in case a socket event is missed
  });

  useRoom(id ? `order:${id}` : null);

  useSocketEvent("order:updated", (o) => {
    if (o.id !== id) return;
    // Socket payloads never include the OTP; keep the one we fetched.
    qc.setQueryData(key, (prev) => ({ ...o, deliveryOtp: prev?.deliveryOtp, driver: o.driver ? { ...prev?.driver, ...o.driver } : null }));
  });

  useSocketEvent("order:eta", (eta) => {
    if (eta.orderId !== id) return;
    qc.setQueryData(key, (prev) => (prev ? { ...prev, eta: { ...eta, updatedAt: new Date().toISOString() } } : prev));
  });

  useSocketEvent("driver:location", (pos) => {
    qc.setQueryData(key, (prev) => (prev?.driver ? { ...prev, driver: { ...prev.driver, position: pos } } : prev));
  });

  return query;
}
