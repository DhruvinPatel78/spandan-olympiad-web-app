import axios from "./useAxios";

export const listPlayers = async (params = {}) => {
  const response = await axios.get("/player/list", { params });
  return response.data;
};

export const getAllPlayers = async () => {
  const response = await axios.get("/player/get-all-list");
  return response.data;
};

export const getPlayer = async (id) => {
  const response = await axios.get(`/player/getInfo/${id}`);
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
