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
