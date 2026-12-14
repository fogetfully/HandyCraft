import { apiClient } from "./apiClient";
import type { Image } from "./types";

export async function uploadImage(file: File): Promise<Image> {
  const formData = new FormData();
  formData.append("file", file);

  const { data } = await apiClient.post<Image>("/images", formData);
  return data;
}
