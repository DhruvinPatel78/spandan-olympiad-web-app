import axios from "./useAxios";

export const listPlayers = async (params = {}) => {
  const { signal, ...query } = params;
  const response = await axios.get("/player/list", { params: query, signal });
  return response.data;
};

export const checkYskNo = async (yskNo, excludeId) => {
  const response = await axios.get("/player/check-ysk", {
    params: { yskNo, excludeId: excludeId || undefined },
  });
  return response.data;
};

export const addPlayer = async (payload) => {
  const response = await axios.post("/player/add", payload);
  return response.data;
};

export const updatePlayer = async (id, payload) => {
  const response = await axios.patch(`/player/update/${id}`, payload);
  return response.data;
};

export const deletePlayers = async (ids) => {
  const response = await axios.delete("/player/delete", { data: { ids } });
  return response.data;
};
