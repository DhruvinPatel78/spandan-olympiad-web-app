import axios from "./useAxios";

export const submitRegistration = async (payload) => {
  const response = await axios.post("/registration/add", payload);
  return response.data;
};

export const getMyRegistrations = async () => {
  const response = await axios.get("/registration/my-list");
  return response.data;
};

export const getRegistrationList = async (params = {}) => {
  const response = await axios.get("/registration/list", { params });
  return response.data;
};

export const getRegistrationById = async (id) => {
  const response = await axios.get(`/registration/getInfo/${id}`);
  return response.data;
};

export const updateRegistration = async (id, payload) => {
  const response = await axios.patch(`/registration/update/${id}`, payload);
  return response.data;
};

export const deleteRegistrations = async (ids) => {
  const response = await axios.delete("/registration/delete", { data: { ids } });
  return response.data;
};
