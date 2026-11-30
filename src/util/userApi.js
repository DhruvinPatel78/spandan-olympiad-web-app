import axios from "./useAxios";

export const getUserList = async (params = {}) => {
  const response = await axios.get("/user/list", { params });
  return response.data;
};

export const createUser = async (payload) => {
  const response = await axios.post("/user/create", payload);
  return response.data;
};
