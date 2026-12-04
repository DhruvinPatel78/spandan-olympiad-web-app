import axios from "./useAxios";

export const getDashboardSummary = async () => {
  const response = await axios.get("/dashboard/summary");
  return response.data;
};
