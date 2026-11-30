import axios from "./useAxios";

export const getPublishedOlympiads = async () => {
  const response = await axios.get("/olympiad/get-all-list");
  return response.data;
};

export const getOlympiadPublic = async (slugOrId) => {
  const response = await axios.get(`/olympiad/public/${slugOrId}`);
  return response.data;
};

export const getOlympiadList = async (params = {}) => {
  const response = await axios.get("/olympiad/list", { params });
  return response.data;
};

export const getOlympiadById = async (id) => {
  const response = await axios.get(`/olympiad/getInfo/${id}`);
  return response.data;
};

export const addOlympiad = async (payload) => {
  const response = await axios.post("/olympiad/add", payload);
  return response.data;
};

export const updateOlympiad = async (id, payload) => {
  const response = await axios.patch(`/olympiad/update/${id}`, payload);
  return response.data;
};

export const deleteOlympiads = async (ids) => {
  const response = await axios.delete("/olympiad/delete", { data: { ids } });
  return response.data;
};
