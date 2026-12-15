import { useEffect, useState } from "react";

const origin = (import.meta.env.VITE_API_URL || "https://course-platform-backend-k3j8.onrender.com/api").replace(/\/api\/?$/, "");

export const mediaSource = (value) => {
  if (!value) return value;
  if (value.startsWith("/uploads/")) return origin + value;
  // Older records may contain URLs saved while the app was running locally.
  return value.replace(/^https?:\/\/(localhost|127\.0\.0\.1)(:\\d+)?/i, origin);
};

export default function Avatar({ src, size = 40, style, ...props }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);
  return <img {...props} alt={props.alt || ""} src={!src || failed ? "/default-avatar.svg" : mediaSource(src)} onError={() => setFailed(true)} style={{width:size,height:size,borderRadius:"50%",objectFit:"cover",flexShrink:0,...style}} />;
}
