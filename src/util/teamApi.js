import axios from "./useAxios";

const OPTIONS_TTL_MS = 60_000;
let allTeamsCache = null;
let allTeamsCacheAt = 0;

export const listTeams = async (params = {}) => {
  const response = await axios.get("/team/list", { params });
  return response.data;
};

export const getAllTeams = async () => {
  if (allTeamsCache && Date.now() - allTeamsCacheAt < OPTIONS_TTL_MS) {
    return allTeamsCache;
  }
  const response = await axios.get("/team/get-all-list");
  allTeamsCache = response.data;
  allTeamsCacheAt = Date.now();
  return allTeamsCache;
};

export const invalidateTeamsCache = () => {
  allTeamsCache = null;
  allTeamsCacheAt = 0;
};

export const getTeam = async (id) => {
  const response = await axios.get(`/team/getInfo/${id}`);
  return response.data;
};

export const addTeam = async (payload) => {
  invalidateTeamsCache();
  const response = await axios.post("/team/add", payload);
  return response.data;
};

export const updateTeam = async (id, payload) => {
  invalidateTeamsCache();
  const response = await axios.patch(`/team/update/${id}`, payload);
  return response.data;
};

export const setTeamAccommodation = async (id, payload) => {
  const response = await axios.patch(`/team/accommodation/${id}`, payload);
  return response.data;
};

export const deleteTeams = async (ids) => {
  invalidateTeamsCache();
  const response = await axios.delete("/team/delete", { data: { ids } });
  return response.data;
};
