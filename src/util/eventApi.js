import axios from "./useAxios";

export const listEvents = async (params = {}) => {
  const { signal, ...query } = params;
  const response = await axios.get("/event/list", { params: query, signal });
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

export const startEvent = async (id) => {
  const response = await axios.patch(`/event/start/${id}`);
  return response.data;
};

export const endEvent = async (id, winningTeam) => {
  const response = await axios.patch(`/event/end/${id}`, { winningTeam });
  return response.data;
};

export const deleteEvents = async (ids) => {
  const response = await axios.delete("/event/delete", { data: { ids } });
  return response.data;
};
