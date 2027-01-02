import axios from "axios";

const publicClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL,
});

export const listPublicAccommodations = async (params = {}) => {
  const { signal, ...query } = params;
  const response = await publicClient.get("/accommodation/public/people", {
    params: query,
    signal,
  });
  return response.data;
};

export const listPublicAccommodationLocations = async () => {
  const response = await publicClient.get("/accommodation/public/locations");
  return response.data;
};

export const getPublicAccommodationSummary = async () => {
  const response = await publicClient.get("/accommodation/public/summary");
  return response.data;
};

export const searchPublicAccommodationPeople = async (params = {}) => {
  const { signal, ...query } = params;
  const response = await publicClient.get("/accommodation/public/search", {
    params: query,
    signal,
  });
  return response.data;
};

export const listPublicAccommodationVisitors = async (params = {}) => {
  const { signal, ...query } = params;
  const response = await publicClient.get("/accommodation/public/visitors", {
    params: query,
    signal,
  });
  return response.data;
};

export const listPublicAccommodationKarykartas = async (params = {}) => {
  const { signal, ...query } = params;
  const response = await publicClient.get("/accommodation/public/karykartas", {
    params: query,
    signal,
  });
  return response.data;
};

export const listPublicAccommodationTeams = async (params = {}) => {
  const { signal, ...query } = params;
  const response = await publicClient.get("/accommodation/public/teams", {
    params: query,
    signal,
  });
  return response.data;
};

export const getPublicAccommodationTeam = async (teamId) => {
  const response = await publicClient.get(
    `/accommodation/public/teams/${teamId}`,
  );
  return response.data;
};
