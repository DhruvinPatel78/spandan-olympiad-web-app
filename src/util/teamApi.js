import axios from "./useAxios";

export const listTeams = async (params = {}) => {
  const response = await axios.get("/team/list", { params });
  return response.data;
};

export const getAllTeams = async () => {
  const response = await axios.get("/team/get-all-list");
  return response.data;
};

export const getTeam = async (id) => {
  const response = await axios.get(`/team/getInfo/${id}`);
  return response.data;
};

export const addTeam = async (payload) => {
  const response = await axios.post("/team/add", payload);
  return response.data;
};

export const updateTeam = async (id, payload) => {
  const response = await axios.patch(`/team/update/${id}`, payload);
  return response.data;
};

export const setTeamAccommodation = async (id, payload) => {
  const response = await axios.patch(`/team/accommodation/${id}`, payload);
  return response.data;
};

export const deleteTeams = async (ids) => {
  const response = await axios.delete("/team/delete", { data: { ids } });
  return response.data;
};
