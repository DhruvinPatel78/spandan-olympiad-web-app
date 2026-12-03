import axios from "./useAxios";

export const listAccommodations = async (params = {}) => {
  const response = await axios.get("/accommodation/list", { params });
  return response.data;
};

export const getAllAccommodations = async () => {
  const response = await axios.get("/accommodation/get-all-list");
  return response.data;
};

export const addAccommodation = async (payload) => {
  const response = await axios.post("/accommodation/add", payload);
  return response.data;
};

export const updateAccommodation = async (id, payload) => {
  const response = await axios.patch(`/accommodation/update/${id}`, payload);
  return response.data;
};

export const deleteAccommodations = async (ids) => {
  const response = await axios.delete("/accommodation/delete", {
    data: { ids },
  });
  return response.data;
};
