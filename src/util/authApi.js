import axios from "./useAxios";

export const signIn = async (payload) => {
  const response = await axios.post("/user/signIn", payload);
  return response.data;
};

export const getCurrentUser = async () => {
  const response = await axios.get("/user/me");
  return response.data;
};

export const updateProfile = async (payload) => {
  const response = await axios.patch("/user/me", payload);
  return response.data;
};

export const sendPasswordOtp = async (payload) => {
  const response = await axios.post("/user/me/password/send-otp", payload);
  return response.data;
};

export const verifyPasswordOtp = async (payload) => {
  const response = await axios.post("/user/me/password/verify-otp", payload);
  return response.data;
};

export const resetPasswordWithOtp = async (payload) => {
  const response = await axios.post("/user/me/password/reset", payload);
  return response.data;
};

export const sendForgotPasswordOtp = async (payload) => {
  const response = await axios.post("/user/forgot-password/send-otp", payload);
  return response.data;
};

export const verifyForgotPasswordOtp = async (payload) => {
  const response = await axios.post(
    "/user/forgot-password/verify-otp",
    payload,
  );
  return response.data;
};

export const resetForgotPassword = async (payload) => {
  const response = await axios.post("/user/forgot-password/reset", payload);
  return response.data;
};
