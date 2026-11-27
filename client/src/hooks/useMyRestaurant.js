import { useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import api, { errMsg } from "../api/client";

export function useMyRestaurant() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["myRestaurant"], queryFn: () => api.get("/restaurants/mine").then((r) => r.data) });
  const toggleOpen = async () => {
    try {
      const isOpen = !q.data.restaurant.isOpen;
      await api.patch("/restaurants/mine", { isOpen });
      toast.success(isOpen ? "You're open for orders" : "Restaurant closed");
      qc.invalidateQueries({ queryKey: ["myRestaurant"] });
      qc.invalidateQueries({ queryKey: ["stats"] });
    } catch (err) {
      toast.error(errMsg(err));
    }
  };
  return { ...q, restaurant: q.data?.restaurant, toggleOpen };
}
