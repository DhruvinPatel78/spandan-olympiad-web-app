import axios from "./useAxios";
import { cachedGet, invalidateCache } from "./apiCache";

const bustUserCaches = () =>
  invalidateCache("user:list", "dashboard:summary", "logs:list");

export const listUsers = async (params = {}) => {
  const { signal, ...query } = params;
  return cachedGet(
    listUsers.cacheScope,
    query,
    async () => {
      const response = await axios.get("/user/list", { params: query });
      return response.data;
    },
    signal,
  );
};
listUsers.cacheScope = "user:list";

export const addUser = async (payload) => {
  bustUserCaches();
  const response = await axios.post("/user/add", payload);
  return response.data;
};

export const updateUser = async (id, payload) => {
  bustUserCaches();
  const response = await axios.patch(`/user/update/${id}`, payload);
  return response.data;
};

export const deleteUsers = async (ids) => {
  bustUserCaches();
  const response = await axios.delete("/user/delete", { data: { ids } });
  return response.data;
};

export const checkUsername = async (userName, excludeId) => {
  const response = await axios.get("/user/check-username", {
    params: { userName, excludeId: excludeId || undefined },
  });
  return response.data;
};
