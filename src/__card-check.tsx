import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import ProfileVideoCard from "./components/library/ProfileVideoCard";
import "./index.css";
function Check() {
  const [saved, setSaved] = useState(false);
  const [played, setPlayed] = useState(false);
  return <main className="mx-auto max-w-6xl p-4"><div className="grid min-w-0 grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">{["Understanding Photosynthesis: Light and Dark Reactions Explained with Classroom Experiments", "AnExtremelyLongUnbrokenVideoTitleWhichMustWrapRatherThanOverflowTheCardAtSmallWidths", "Introduction to Mathematics"].map((title, i) => <ProfileVideoCard key={i} video={{ id: String(i), title, video_url: "", thumbnail_url: i === 2 ? null : "/src/assets/onboarding-1.png", duration_seconds: i === 2 ? null : 765, views_count: 36, created_at: new Date(Date.now() - 3 * 86400000).toISOString() }} creator={{first_name:"Sarah", last_name:"Nakato", avatar_url: i === 2 ? null : "/src/assets/onboarding-2.png", is_verified: true}} onPlay={() => setPlayed(true)} onSave={() => setSaved(!saved)} isSaved={saved} onDelete={() => {}} />)}</div><output>{played ? "Playback requested" : ""}</output></main>;
}
const el = document.getElementById("root");
if (el) createRoot(el).render(<Check />);