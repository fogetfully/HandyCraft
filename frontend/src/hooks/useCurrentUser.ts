import { isAxiosError } from "axios";
import { useQuery } from "@tanstack/react-query";
import { getAccessToken, setAccessToken } from "../api/apiClient";
import { refreshAccessToken } from "../api/auth";
import { getMyProfile } from "../api/users";
import type { Me } from "../api/types";

async function fetchCurrentUser(): Promise<Me | null> {
  if (getAccessToken()) {
    try {
      return await getMyProfile();
    } catch (error) {
      if (!isAxiosError(error)) {
        throw error;
      }
      if (!error.response) {
        setAccessToken(null);
        return null;
      }
      if (error.response.status !== 401) throw error;
      setAccessToken(null);
    }
  }

  try {
    return (await refreshAccessToken()).user;
  } catch (error) {
    if (
      isAxiosError(error) &&
      (!error.response || error.response.status === 401)
    ) {
      setAccessToken(null);
      return null;
    }
    throw error;
  }
}

export function useCurrentUser() {
  return useQuery({
    queryKey: ["current-user"],
    queryFn: fetchCurrentUser,
    staleTime: 5 * 60 * 1000,
    retry: false,
    refetchOnWindowFocus: false,
  });
}
