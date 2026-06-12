// Simple API config module. Use this from browser modules.
// Adjust API_BASE if your backend runs on a different host/port.

export const API_BASE = window.API_BASE || "http://localhost:5000";

export async function postImage(file, cropType = "Unknown") {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("crop_type", cropType);

  const response = await fetch(`${API_BASE}/predict`, {
    method: "POST",
    body: formData,
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Prediction request failed: ${response.status} ${text}`);
  }

  return response.json();
}
