import axios from "./useAxios";
import { cachedGet, invalidateCache } from "./apiCache";

export const getActivityLogs = async (params = {}) => {
  const { signal, ...query } = params;
  return cachedGet(
    getActivityLogs.cacheScope,
    query,
    async () => {
      const response = await axios.get("/logs/list", { params: query });
      return response.data;
    },
    signal,
  );
};
getActivityLogs.cacheScope = "logs:list";

export const getActivityLog = async (id) => {
  const response = await axios.get(`/logs/${id}`);
  return response.data;
};

export const clearActivityLogs = async () => {
  invalidateCache("logs:list", "dashboard:summary");
  const response = await axios.delete("/logs/clear");
  return response.data;
};
