import React, { useEffect, useState } from "react";
import { FileText } from "lucide-react";

interface DocxViewerProps {
  url: string;
  height: string;
  zoom: number;
}

/**
 * In-app DOCX renderer using mammoth.js.
 * Converts DOCX -> sanitized HTML and displays it as a paginated paper-like view.
 */
const DocxViewer: React.FC<DocxViewerProps> = ({ url, height, zoom }) => {
  const [html, setHtml] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const resp = await fetch(url);
        if (!resp.ok) throw new Error("Failed to fetch document");
        const arrayBuffer = await resp.arrayBuffer();
        const mammoth = await import("mammoth");
        const result = await mammoth.convertToHtml({ arrayBuffer });
        if (cancelled) return;
        // Sanitize HTML to prevent stored XSS from malicious DOCX uploads
        const DOMPurify = (await import("dompurify")).default;
        const clean = DOMPurify.sanitize(result.value || "", {
          FORBID_TAGS: ["script", "object", "embed", "iframe", "style"],
          FORBID_ATTR: ["onerror", "onload", "onclick", "onmouseover", "onfocus", "onblur"],
        });
        setHtml(clean || "<p>(Empty document)</p>");
      } catch (e: any) {
        console.error("DOCX render error:", e);
        if (!cancelled) setError(e?.message || "Could not render document");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [url]);

  if (loading) {
    // Skeleton paper instead of spinner — feels instant
    return (
      <div className="overflow-auto" style={{ height }}>
        <div className="flex justify-center py-6 px-4">
          <div
            className="bg-white rounded shadow-md"
            style={{
              width: "min(100%, 820px)",
              height: "70vh",
              boxShadow: "0 6px 20px hsl(0 0% 0% / 0.18)",
              backgroundImage:
                "linear-gradient(180deg, hsl(0 0% 100%) 0%, hsl(40 20% 98%) 100%)",
            }}
          />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center gap-2" style={{ height }}>
        <FileText className="h-10 w-10 text-muted-foreground" />
        <p className="text-sm text-muted-foreground">{error}</p>
      </div>
    );
  }

  return (
    <div className="overflow-auto" style={{ height }}>
      <div className="flex justify-center py-6 px-4">
        <div
          className="docx-paper bg-white text-black rounded shadow-md"
          style={{
            width: "min(100%, 820px)",
            padding: "56px 64px",
            boxShadow: "0 6px 20px hsl(0 0% 0% / 0.18)",
            transform: `scale(${zoom})`,
            transformOrigin: "top center",
            lineHeight: 1.6,
            fontFamily: "Georgia, 'Times New Roman', serif",
            fontSize: "15px",
          }}
          dangerouslySetInnerHTML={{ __html: html }}
        />
      </div>
      <style>{`
        .docx-paper h1, .docx-paper h2, .docx-paper h3 { font-family: inherit; margin: 1em 0 0.5em; line-height: 1.3; }
        .docx-paper h1 { font-size: 1.8em; font-weight: 700; }
        .docx-paper h2 { font-size: 1.4em; font-weight: 700; }
        .docx-paper h3 { font-size: 1.15em; font-weight: 600; }
        .docx-paper p { margin: 0.7em 0; }
        .docx-paper ul, .docx-paper ol { margin: 0.7em 0; padding-left: 1.6em; }
        .docx-paper li { margin: 0.25em 0; }
        .docx-paper table { border-collapse: collapse; margin: 1em 0; width: 100%; }
        .docx-paper td, .docx-paper th { border: 1px solid #ddd; padding: 6px 10px; }
        .docx-paper img { max-width: 100%; height: auto; }
        .docx-paper a { color: #2563eb; text-decoration: underline; }
      `}</style>
    </div>
  );
};

export default DocxViewer;
