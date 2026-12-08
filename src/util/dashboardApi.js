import axios from "./useAxios";
import { cachedGet } from "./apiCache";

export const getDashboardSummary = async () =>
  cachedGet("dashboard:summary", {}, async () => {
    const response = await axios.get("/dashboard/summary");
    return response.data;
  });
