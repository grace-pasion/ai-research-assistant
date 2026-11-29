import { useEffect, useId, useState } from "react";
import { getDocumentPreviewKind, readDocumentTextPreview } from "./documentPreview";

export function PendingDocumentPreview({ file }: { file: File }) {
  const [isOpen, setIsOpen] = useState(false);
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [textPreview, setTextPreview] = useState<{ text: string; truncated: boolean } | null>(null);
  const [loadingText, setLoadingText] = useState(false);
  const [previewError, setPreviewError] = useState("");
  const previewId = useId();
  const previewKind = getDocumentPreviewKind(file);

  useEffect(() => {
    if (!isOpen || previewKind !== "pdf") return;
    let objectUrl: string;
    try {
      objectUrl = URL.createObjectURL(file);
      setPdfUrl(objectUrl);
    } catch (cause) {
      setPreviewError(cause instanceof Error ? cause.message : "Could not open this PDF preview.");
      return;
    }

    return () => {
      URL.revokeObjectURL(objectUrl);
    };
  }, [file, isOpen, previewKind]);

  useEffect(() => {
    if (!isOpen || previewKind !== "text") return;
    let active = true;
    setTextPreview(null);
    setLoadingText(true);
    setPreviewError("");
    void readDocumentTextPreview(file)
      .then((preview) => {
        if (active) setTextPreview(preview);
      })
      .catch((cause: unknown) => {
        if (active) {
          setPreviewError(
            cause instanceof Error ? cause.message : "Could not read this document preview.",
          );
        }
      })
      .finally(() => {
        if (active) setLoadingText(false);
      });

    return () => {
      active = false;
    };
  }, [file, isOpen, previewKind]);

  return (
    <div className="pending-upload-preview">
      <button
        className="text-button pending-upload-preview-toggle"
        type="button"
        aria-expanded={isOpen}
        aria-controls={previewId}
        onClick={() => {
          setPreviewError("");
          if (isOpen) setPdfUrl(null);
          setIsOpen((open) => !open);
        }}
      >
        {isOpen ? "Hide preview" : "Preview"}
      </button>
      {isOpen && (
        <div className="pending-upload-preview-content" id={previewId}>
          {previewError ? (
            <p className="pending-upload-preview-message" role="alert">{previewError}</p>
          ) : previewKind === "pdf" ? (
            pdfUrl ? (
              <>
                <iframe
                  className="pending-upload-preview-frame"
                  src={`${pdfUrl}#page=1&toolbar=0&navpanes=0`}
                  title={`First-page preview of ${file.name}`}
                />
                <small>First page · preview stays on this device until upload.</small>
              </>
            ) : (
              <p className="pending-upload-preview-message" role="status">Preparing PDF preview…</p>
            )
          ) : previewKind === "text" ? (
            loadingText ? (
              <p className="pending-upload-preview-message" role="status">Preparing text preview…</p>
            ) : textPreview ? (
              <>
                <pre className="pending-upload-preview-text">
                  {textPreview.text || "No text found in the preview."}
                </pre>
                <small>
                  {textPreview.truncated ? "Preview truncated · " : ""}
                  Preview stays on this device until upload.
                </small>
              </>
            ) : null
          ) : (
            <p className="pending-upload-preview-message" role="status">
              A content preview is not available for this Word document in the browser. The file
              remains local until you start the upload.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
