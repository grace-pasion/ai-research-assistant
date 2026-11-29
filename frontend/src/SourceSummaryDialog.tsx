import { BookOpen, LoaderCircle, X } from "lucide-react";
import type { SourceSummaryBasis } from "./types";

type SourceSummaryDialogProps = {
  title: string;
  sourceBasis: SourceSummaryBasis | null;
  summary: string | null;
  cached: boolean;
  loading: boolean;
  error: string;
  canCopyToNotes: boolean;
  onCopyToNotes: () => void;
  onClose: () => void;
};

export function SourceSummaryDialog({
  title,
  sourceBasis,
  summary,
  cached,
  loading,
  error,
  canCopyToNotes,
  onCopyToNotes,
  onClose,
}: SourceSummaryDialogProps) {
  const showCopyToNotes = canCopyToNotes && !loading && !error && Boolean(summary?.trim());
  const sourceBasisLabel = sourceBasis === "paper_abstract"
    ? "Source used: paper abstract"
    : sourceBasis === "paper_full_text"
      ? "Source used: imported full text"
      : sourceBasis === "document_text"
        ? "Source used: extracted document text"
        : null;

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        className="modal-card source-summary-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="source-summary-title"
        aria-busy={loading}
      >
        <div className="modal-heading">
          <div>
            <p className="eyebrow">AI SOURCE SUMMARY</p>
            <h2 id="source-summary-title">{title}</h2>
          </div>
          <button
            type="button"
            className="icon-button"
            onClick={onClose}
            aria-label="Close summary"
          >
            <X size={18} />
          </button>
        </div>
        {loading ? (
          <p className="source-summary-loading" role="status">
            <LoaderCircle size={16} className="spin" /> Summarizing source…
          </p>
        ) : error ? (
          <p className="source-summary-error" role="alert">{error}</p>
        ) : (
          <>
            {sourceBasisLabel && (
              <p className="source-summary-basis" aria-label="Summary source">
                {sourceBasisLabel}
              </p>
            )}
            <div className="source-summary-text">{summary}</div>
            <p className="source-summary-saved">
              {cached
                ? "Saved summary reused."
                : "Summary saved for this source and reused next time."}
            </p>
            {showCopyToNotes && (
              <div className="project-export-actions">
                <button
                  type="button"
                  className="button primary"
                  onClick={onCopyToNotes}
                >
                  <BookOpen size={15} /> Copy to notes
                </button>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
