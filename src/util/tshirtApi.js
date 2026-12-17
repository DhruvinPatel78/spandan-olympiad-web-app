import axios from "./useAxios";
import { cachedGet, invalidateCache } from "./apiCache";

const bustTshirtCaches = () =>
  invalidateCache("tshirt:list", "dashboard:summary", "logs:list");

export const listTshirts = async (params = {}) => {
  const { signal, ...query } = params;
  return cachedGet(
    listTshirts.cacheScope,
    query,
    async () => {
      const response = await axios.get("/tshirt/list", {
        params: query,
      });
      return response.data;
    },
    signal,
  );
};
listTshirts.cacheScope = "tshirt:list";

export const addTshirt = async (payload) => {
  bustTshirtCaches();
  const response = await axios.post("/tshirt/add", payload);
  return response.data;
};

export const updateTshirt = async (id, payload) => {
  bustTshirtCaches();
  const response = await axios.patch(`/tshirt/update/${id}`, payload);
  return response.data;
};

export const deleteTshirts = async (ids) => {
  bustTshirtCaches();
  const response = await axios.delete("/tshirt/delete", {
    data: { ids },
  });
  return response.data;
};
