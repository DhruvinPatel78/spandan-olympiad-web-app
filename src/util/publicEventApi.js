import axios from "./useAxios";

export const listPublicEvents = async (params = {}) => {
  const response = await axios.get("/event/public/list", { params });
  return response.data;
};

export const getPublicEvent = async (id) => {
  const response = await axios.get(`/event/public/${id}`);
  return response.data;
};
