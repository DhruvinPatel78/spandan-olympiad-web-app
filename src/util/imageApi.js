import axios from "./useAxios";

export const uploadImage = async (file, { folder, filename } = {}) => {
  const formData = new FormData();
  formData.append("image", file);
  if (folder) formData.append("folder", folder);
  if (filename) formData.append("filename", filename);
  const response = await axios.post("/image/upload", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return response.data;
};

export const deleteImage = async (awsId) => {
  const response = await axios.delete("/image/delete", { data: { awsId } });
  return response.data;
};

export const fetchImageBlob = async (awsId) => {
  const response = await axios.get("/image/fetch", {
    params: { awsId },
    responseType: "blob",
  });
  return response.data;
};
