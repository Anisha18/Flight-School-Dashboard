// src/components/lessonMediaPreview.js
import { useEffect, useRef, useState } from "react";
const API_BASE = process.env.REACT_APP_API_BASE;
export default function LessonMediaPreview({ lesson }) {
  const [err, setErr] = useState(null);
  // 👇 Build the stream URL here
  const streamUrl = `${API_BASE}/api/media/lesson/${lesson._id}/stream`;
  if (!lesson?.media) {
    return <div style={{padding:12}}>No media attached to this lesson.</div>;
  }
  if (lesson.media.kind === "pdf") {
    return (
      <iframe
        title="PDF preview"
        src={streamUrl}
        style={{ width: "100%", height: "72vh", border: "none" }}
      />
    );
  }
  if (lesson.media.kind === "video") {
    return (
      <video controls style={{ width: "100%", maxHeight: "72vh" }}>
        <source src={streamUrl} type={lesson.media.mime || "video/mp4"} />
        Your browser does not support the video tag.
      </video>
    );
  }
  // (optional) PPT/PPTX fallback until your slide UI is ready
  if (lesson.media.kind === "ppt" || lesson.media.kind === "pptx" || lesson.media.kind === "slides") {
    return (
      <div style={{padding:12}}>
        <p>Slides uploaded. Download to view for now:</p>
        <a href={streamUrl} className="btn">Download</a>
      </div>
    );
  }
  return <div style={{padding:12}}>Unsupported media type.</div>;
}
