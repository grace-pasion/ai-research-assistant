# Fieldnotes features

## Accounts, navigation, and collaboration

- Register, sign in, sign out, view account email, and manage a username, display name, profile picture, and password.
- Review AI usage and document-processing status; choose which events create inbox notifications.
- Create personal projects and organization workspaces; invite registered members and organize multiple projects.
- Share individual projects with reader, commenter, or editor roles; manage invitations and collaborator access.
- Find colleagues by username, name, or email; use workspace and project channels, private direct messages with sent date and time, and an inbox for invitations, messages, mentions, tasks, and saved-search alerts.
- Browse a responsive workspace sidebar, filter projects, switch project sections, and use guided empty states.
- Remember the last project section and personal saved-paper sort choice in the browser; choose comfortable or compact literature cards.
- See a project overview with recent activity, open tasks, document issues, and recently opened sources.
- See project document and saved-paper counts; remember the last selected project section.
- Pin sources and reopen recent sources across accessible projects using Quick Access.
- Search saved papers and documents across projects with project, source type, author, year, and tag filters.
- Review and rerun private cross-project searches with their saved query and filters.
- Use keyboard shortcuts for global search, notes, uploads, and project-section navigation.
- Keep assistant conversations private to their author while sharing eligible project materials with collaborators.

## Projects and collections

- Create, edit, list, and delete research projects.
- Organize project papers and documents into named shared collections.
- Add, remove, rename, and delete collections; open sources in their original project library.
- Add project-scoped tags and custom metadata to documents and saved papers; filter libraries by these fields.

## Documents and annotations

- Upload PDF, DOCX, TXT, and Markdown files individually or in bulk; preview supported files before upload.
- Review file details and local PDF/text previews before confirming an upload.
- Extract text from PDFs and Word documents, OCR scanned PDFs, and track processing progress and errors.
- Retry failed processing, download original uploads, and delete project documents.
- Search extracted text, view matching excerpts, and read documents with text search, highlights, PDF zoom, and page navigation.
- Add, edit, and delete source-linked notes and highlights on documents and saved-paper abstracts.
- Let readers view annotations, commenters manage their own comments, and project owners moderate all comments.
- Find matching document text and navigate to it; copy selected passages with source references.
- Tag, pin, filter, and search notes; link related project sources and open them from an annotation.
- See a live word count while writing notes or review protocols.
- Mention project collaborators in notes and create, assign, reassign, track, and delete source-linked tasks, optionally linked to a note.
- View processing and LaTeX build activity in the project Work status panel; copy error details for troubleshooting.
- View cached AI summaries for notes, documents, and saved papers; copy a summary into an editable, source-linked note draft or use a note as explicitly untrusted assistant context.

## Academic literature and systematic reviews

- Search OpenAlex and Crossref by topic, title, author, or DOI; rerun searches with the alternate provider.
- Optionally semantically rerank paper results with OpenAI; sort and filter search and saved-paper results.
- Review bibliographic details, expandable abstracts, external links, and missing-metadata warnings.
- Sort search results by relevance, year, or citation count; sort saved papers by save date or title and retain personal display preferences.
- Save, remove, pin, tag, and organize papers; detect possible duplicates and related titles before saving.
- Copy formatted citations, title-plus-citation text, and available DOIs.
- Save and rerun project searches; check for new results and receive in-app alerts.
- Review literature-search history and each saved search's latest successful run and new-result count.
- Import and export RIS and BibTeX references.
- Import OpenAlex-confirmed open-access PDFs for full-text search and assistant retrieval; upload an available copy when no open-access PDF is found.
- Summarize saved papers with imported full text when available and the abstract otherwise; reuse cached summaries within a project.
- Save a shared systematic-review question and protocol for a project.
- Screen papers independently as unread, undecided, included, or excluded; record exclusion reasons and notes.
- Assign multiple reviewers, track screening progress and disagreements, and maintain a separate project adjudication.
- Undo the latest adjudication, extract structured study details, and export screening or review reports as CSV.

## AI research assistant

- Ask research questions, compare sources, explore research directions, and search for papers in assistant conversations.
- Retrieve relevant excerpts from project documents and saved papers; optionally choose the sources for a question. Manual source selection disables external paper discovery for that request.
- Generate source-grounded drafts with citations, evidence excerpts, and PDF page references where available.
- Open citations at their matching passage or PDF page; copy answer passages with their source references.
- Check quoted evidence, omit unsupported claims, identify missing evidence, and abstain when no supported answer is available.
- Review, retry, flag, discard, or approve drafts; retry with the same question and source passages. Approval tokens expire after 15 minutes.
- Request a replacement draft that excludes a flagged source and uses the other selected evidence.
- Keep unapproved drafts in browser storage for the signed-in user, project, and conversation until approval or discard.
- Open, continue, rename, and review saved conversations; see each message's sent date and time, and copy answer passages together with readable source citations.
- Summarize sources and compare papers in a cited evidence matrix covering research question, methods, sampling, findings, and limitations.
- Export approved source comparisons as editable, cited Word research briefs.
- View daily assistant and embedding allowances; assistant requests and embedding usage are rate-limited.

## Writing, analysis, and exports

- Write per-project LaTeX articles with `main.tex` and `references.bib`, autosave, bibliography styles, searchable citation insertion, and excerpts from ready project documents.
- Check citation keys, compile PDFs, navigate source-located errors, and request a reviewable formatting-only suggestion.
- Inspect and restore saved LaTeX and Python file versions; stale concurrent saves are rejected instead of overwriting newer edits.
- Protect unsaved LaTeX and Python edits with save-state feedback and leave-page warnings.
- Create and edit multiple shared Python files in a syntax-highlighted editor.
- Run Python in a browser Web Worker with Pyodide, NumPy, pandas, Matplotlib, and Jinja2; optionally use CSV/TSV inputs and sibling modules.
- Save, inspect, download, and insert generated figures and tables into LaTeX; store run source and input snapshots with outputs.
- Export a project ZIP with project data, references, notes, writing files, outputs, and document inventory; original uploads and the requesting user's conversations are optional.
- Export a selected research packet with papers, notes, approved responses, references, and citation mappings.

## Administration and safeguards

- Use a separate administrator portal gated by the server-side email allowlist.
- Review paginated account summaries and metadata-only activity records; delete eligible accounts and their stored project data.
- Enforce project roles, signed bearer-token authentication, password hashing, and sign-in throttling.
- Keep original uploads in private storage and API credentials on the backend.
- Apply upload, extraction, processing, compilation, AI request, and usage limits with visible status and recovery actions.
- Use document upload, extraction, text search, and academic metadata features without an OpenAI key; embeddings and AI-generated content require backend OpenAI configuration.
