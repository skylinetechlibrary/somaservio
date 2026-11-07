import "@/index.css";
import React from "react";
import { createRoot } from "react-dom/client";
import PdfBookViewer from "@/components/library/pdf/PdfBookViewer";
import PdfMobileViewer from "@/components/library/pdf/PdfMobileViewer";
const q = new URLSearchParams(location.search);
const mode = q.get("mode");
createRoot(document.getElementById("root")!).render(mode === "mobile"
  ? <PdfMobileViewer url="/__sample.pdf" page={1} />
  : <PdfBookViewer url="/__sample.pdf" page={1} twoPage={mode === "spread"} zoom={Number(q.get("zoom") || 1)} />);
