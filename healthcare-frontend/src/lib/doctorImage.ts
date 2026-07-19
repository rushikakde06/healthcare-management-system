export const API_BASE_URL = "http://localhost:9412";

/**
 * Returns the URL for a doctor's profile image.
 * Accepts either a doctor object (with `profile_image_url`) or an ID.
 * If `profile_image_url` is present, constructs the full URL using the API base URL.
 * Otherwise falls back to local assets or a default placeholder.
 */
export const getDoctorImage = (doctorOrId?: any) => {
  // If a doctor object with profile_image_url is provided
  if (doctorOrId && typeof doctorOrId === "object" && doctorOrId.profile_image_url) {
    return `${API_BASE_URL}${doctorOrId.profile_image_url}`;
  }

  const id = doctorOrId != null ? String(doctorOrId) : "default";
  try {
    return new URL(`../assets/images/${id}.jpg`, import.meta.url).href;
  } catch {
    return new URL(`../assets/images/doctor.png`, import.meta.url).href;
  }
};
