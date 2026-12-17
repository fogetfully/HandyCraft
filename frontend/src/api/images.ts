import { apiClient, useFrontendMocks } from "./apiClient";
import type { Image } from "./types";

export const mockUploadedImages = new Map<number, Image>();

export async function uploadImage(file: File): Promise<Image> {
  if (useFrontendMocks) {
    const image = {
      id: Date.now(),
      url: URL.createObjectURL(file),
      width: 800,
      height: 800,
    };
    mockUploadedImages.set(image.id, image);
    return image;
  }

  const formData = new FormData();
  formData.append("file", file);

  const { data } = await apiClient.post<Image>("/images", formData);
  return data;
}
