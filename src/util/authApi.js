import axios from "./useAxios";

export const signIn = async (payload) => {
  const response = await axios.post("/user/signIn", payload);
  return response.data;
};

export const signUp = async (payload) => {
  const response = await axios.post("/user/signup", payload);
  return response.data;
};

export const getCurrentUser = async () => {
  const response = await axios.get("/user/me");
  return response.data;
};
