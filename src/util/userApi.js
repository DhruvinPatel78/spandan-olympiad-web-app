import axios from "./useAxios";

export const listUsers = async (params = {}) => {
  const response = await axios.get("/user/list", { params });
  return response.data;
};

export const addUser = async (payload) => {
  const response = await axios.post("/user/add", payload);
  return response.data;
};

export const updateUser = async (id, payload) => {
  const response = await axios.patch(`/user/update/${id}`, payload);
  return response.data;
};

export const deleteUsers = async (ids) => {
  const response = await axios.delete("/user/delete", { data: { ids } });
  return response.data;
};
