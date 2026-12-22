import rawAxios from "axios";
import axios from "./useAxios";

const publicClient = rawAxios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL,
});

export const listRegionMediaLinks = async () => {
  const response = await axios.get("/region-media/list");
  return response.data;
};

export const generateRegionMediaLinks = async () => {
  const response = await axios.post("/region-media/generate");
  return response.data;
};

export const setRegionMediaLinkActive = async (region, active) => {
  const response = await axios.patch(`/region-media/${region}/status`, {
    active,
  });
  return response.data;
};

export const getPublicRegionTeams = async (token) => {
  const response = await publicClient.get(`/region-media/public/${token}`);
  return response.data;
};

export const getPublicRegionTeam = async (token, teamId) => {
  const response = await publicClient.get(
    `/region-media/public/${token}/teams/${teamId}`,
  );
  return response.data;
};

export const uploadPublicPlayerPhoto = async (
  token,
  teamId,
  playerId,
  file,
  { onProgress } = {},
) => {
  const formData = new FormData();
  formData.append("image", file);
  const response = await publicClient.post(
    `/region-media/public/${token}/teams/${teamId}/players/${playerId}/photo`,
    formData,
    {
      headers: { "Content-Type": "multipart/form-data" },
      onUploadProgress: (event) => {
        if (typeof onProgress !== "function" || !event.total) return;
        onProgress(
          Math.min(100, Math.max(0, Math.round((event.loaded * 100) / event.total))),
        );
      },
    },
  );
  return response.data;
};

export const deletePublicPlayerPhoto = async (token, teamId, playerId) => {
  const response = await publicClient.delete(
    `/region-media/public/${token}/teams/${teamId}/players/${playerId}/photo`,
  );
  return response.data;
};

export const regionMediaUrl = (token) =>
  `${window.location.origin}/m/${token}`;
