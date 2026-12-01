import axios from "./useAxios";

export const listSports = async (params = {}) => {
  const response = await axios.get("/sport/list", { params });
  return response.data;
};

export const getAllSports = async () => {
  const response = await axios.get("/sport/get-all-list");
  return response.data;
};

export const getSport = async (id) => {
  const response = await axios.get(`/sport/getInfo/${id}`);
  return response.data;
};

export const addSport = async (payload) => {
  const response = await axios.post("/sport/add", payload);
  return response.data;
};

export const updateSport = async (id, payload) => {
  const response = await axios.patch(`/sport/update/${id}`, payload);
  return response.data;
};

export const deleteSports = async (ids) => {
  const response = await axios.delete("/sport/delete", {
    data: { ids },
  });
  return response.data;
};
