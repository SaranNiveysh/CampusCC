import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "CampusCC — Student Academic Command Centre",
    short_name: "CampusCC",
    description:
      "Privacy-first academic command centre for attendance, marks, GPA, timetable, assignments, and study planning.",
    start_url: "/dashboard",
    display: "standalone",
    background_color: "#09090b",
    theme_color: "#10b981",
    icons: [
      {
        src: "/favicon.ico",
        sizes: "48x48",
        type: "image/x-icon",
      },
    ],
  };
}
