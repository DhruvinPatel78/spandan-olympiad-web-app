import axios from "./useAxios";

export const listEvents = async (params = {}) => {
  const response = await axios.get("/event/list", { params });
  return response.data;
};

export const getAllEvents = async () => {
  const response = await axios.get("/event/get-all-list");
  return response.data;
};

export const getEvent = async (id) => {
  const response = await axios.get(`/event/getInfo/${id}`);
  return response.data;
};

export const addEvent = async (payload) => {
  const response = await axios.post("/event/add", payload);
  return response.data;
};

export const updateEvent = async (id, payload) => {
  const response = await axios.patch(`/event/update/${id}`, payload);
  return response.data;
};

export const checkInEventTeams = async (id, payload) => {
  const response = await axios.patch(`/event/check-in/${id}`, payload);
  return response.data;
};

export const deleteEvents = async (ids) => {
  const response = await axios.delete("/event/delete", { data: { ids } });
  return response.data;
};
