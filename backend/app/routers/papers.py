import csv
import io
import json
import logging
import re
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Literal

import httpx
from fastapi import APIRouter, BackgroundTasks, Depends, File, HTTPException, Query, UploadFile, status
from fastapi.responses import Response
from sqlalchemy import delete, func, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.config import get_settings
from app.database import get_db, get_literature_db
from app.models import (
    Author,
    Document,
    DocumentPaper,
    Paper,
    PaperAuthor,
    PaperScreeningAssignment,
    PaperScreeningDecision,
    PaperStudyExtraction,
    ProjectCollection,
    ProjectCollectionItem,
    ProjectPaper,
    ResearchProject,
    SavedPaperSearch,
    SearchQuery,
    SearchQueryResult,
    SystematicReviewWorkspace,
    Notification,
    User,
)
from app.schemas import (
    DocumentResponse,
    PaperResponse,
    PaperImportResponse,
    SelectedPaperExportRequest,
    PaperScreeningResponse,
    PaperScreeningBulkResponse,
    PaperScreeningBulkUpdate,
    PaperScreeningCounts,
    PaperScreeningAssignmentResponse,
    PaperScreeningAssignmentsUpdate,
    PaperScreeningDecisionResponse,
    PaperScreeningDecisionUpdate,
    PaperScreeningUpdate,
    PaperPinResponse,
    PaperPinUpdate,
    PaperStudyExtractionResponse,
    PaperStudyExtractionUpdate,
    LibraryMetadataResponse,
    LibraryMetadataUpdate,
    SystematicReviewResponse,
    SystematicReviewUpdate,
    SavedPaperSearchAlertsCheckResponse,
    SavedPaperSearchCreate,
    SavedPaperSearchResponse,
    SavedPaperSearchRunResponse,
    SavedPaperSearchUpdate,
    PaperSearchResponse,
    SearchQueryHistoryResponse,
)
from app.security import get_current_user, require_project_access
from app.services.academic_search import (
    OpenAccessPDFTooLarge,
    download_open_access_pdf,
    open_access_pdf_url,
    search_papers,
    upsert_paper,
)
from app.services.audit import record_activity
from app.services.notification_preferences import add_notification_if_enabled
from app.services.project_collaboration import list_project_collaborators
from app.services.bibliography import (
    Reference,
    format_references,
    parse_bibtex,
    parse_ris,
    save_references_to_project,
)
from app.services.processing import process_saved_document
from app.services.storage import delete_document as delete_stored_document
from app.services.storage import store_document

router = APIRouter(prefix="/api/projects/{project_id}/papers", tags=["academic papers"])
logger = logging.getLogger(__name__)
MAX_REFERENCE_IMPORT_BYTES = 5 * 1024 * 1024


def _paper_response(
    paper: Paper,
    literature_db: Session,
    saved: bool = False,
    screening_status: str = "unread",
    screening_note: str = "",
    screening_exclusion_reason: str | None = None,
    screening_decisions: list[PaperScreeningDecisionResponse] | None = None,
    screening_assignments: list[PaperScreeningAssignmentResponse] | None = None,
    screening_disagreement: bool | None = None,
    is_pinned: bool = False,
    has_imported_full_text: bool = False,
    tags: list[str] | None = None,
    metadata: dict[str, str] | None = None,
    study_extraction: PaperStudyExtractionResponse | None = None,
) -> PaperResponse:
    relationships = literature_db.execute(
        select(Author.author_id, Author.author_name)
        .join(PaperAuthor, PaperAuthor.author_id == Author.author_id)
        .where(PaperAuthor.paper_id == paper.paper_id)
        .order_by(PaperAuthor.author_order)
    ).all()
    screening_decisions = screening_decisions or []
    return PaperResponse(
        paper_id=paper.paper_id,
        external_paper_id=paper.external_paper_id,
        api_provider=paper.api_provider,
        title=paper.title,
        abstract=paper.abstract,
        publication_year=paper.publication_year,
        doi=paper.doi,
        paper_url=paper.paper_url,
        venue=paper.venue,
        citation_count=paper.citation_count,
        authors=[{"author_id": row.author_id, "author_name": row.author_name} for row in relationships],
        saved=saved,
        is_pinned=is_pinned,
        has_imported_full_text=has_imported_full_text,
        screening_status=screening_status,
        screening_note=screening_note,
        screening_exclusion_reason=screening_exclusion_reason,
        screening_decisions=screening_decisions,
        screening_assignments=screening_assignments or [],
        screening_disagreement=(
            _has_screening_disagreement(screening_decisions)
            if screening_disagreement is None
            else screening_disagreement
        ),
        tags=tags or [],
        metadata=metadata or {},
        study_extraction=study_extraction,
    )


@router.get("", response_model=list[PaperResponse])
def list_saved_papers(
    project_id: uuid.UUID,
    db: Session = Depends(get_db),
    literature_db: Session = Depends(get_literature_db),
    user: User = Depends(get_current_user),
):
    require_project_access(db, project_id, user.user_id)
    saved = db.scalars(
        select(ProjectPaper)
        .where(ProjectPaper.project_id == project_id)
        .order_by(ProjectPaper.added_at.desc())
    ).all()
    paper_ids = [item.paper_id for item in saved]
    if not paper_ids:
        return []
    screening = {item.paper_id: item for item in saved}
    papers = literature_db.scalars(select(Paper).where(Paper.paper_id.in_(paper_ids))).all()
    papers_by_id = {paper.paper_id: paper for paper in papers}
    full_text_paper_ids = set(
        db.scalars(
            select(DocumentPaper.paper_id)
            .join(Document, Document.document_id == DocumentPaper.document_id)
            .where(
                Document.project_id == project_id,
                DocumentPaper.paper_id.in_(paper_ids),
                DocumentPaper.relationship_type == "full_text",
            )
        ).all()
    )
    decision_rows = db.execute(
        select(PaperScreeningDecision, User.name)
        .join(User, User.user_id == PaperScreeningDecision.user_id)
        .where(
            PaperScreeningDecision.project_id == project_id,
            PaperScreeningDecision.paper_id.in_(paper_ids),
        )
        .order_by(PaperScreeningDecision.updated_at.desc())
    ).all()
    decisions_by_paper: dict[uuid.UUID, list[PaperScreeningDecisionResponse]] = {}
    for decision, user_name in decision_rows:
        decisions_by_paper.setdefault(decision.paper_id, []).append(
            PaperScreeningDecisionResponse(
                user_id=decision.user_id,
                user_name=user_name,
                screening_status=decision.screening_status,
                exclusion_reason=decision.exclusion_reason,
                screening_note=decision.screening_note,
                created_at=decision.created_at,
                updated_at=decision.updated_at,
            )
        )
    assignment_rows = db.execute(
        select(PaperScreeningAssignment, User.name, User.username)
        .join(User, User.user_id == PaperScreeningAssignment.user_id)
        .where(
            PaperScreeningAssignment.project_id == project_id,
            PaperScreeningAssignment.paper_id.in_(paper_ids),
        )
        .order_by(User.name, PaperScreeningAssignment.assigned_at)
    ).all()
    assignments_by_paper: dict[uuid.UUID, list[PaperScreeningAssignmentResponse]] = {}
    for assignment, user_name, username in assignment_rows:
        assignments_by_paper.setdefault(assignment.paper_id, []).append(
            PaperScreeningAssignmentResponse(
                user_id=assignment.user_id,
                user_name=user_name,
                username=username,
                assigned_at=assignment.assigned_at,
            )
        )
    extraction_rows = db.execute(
        select(PaperStudyExtraction, User.name)
        .outerjoin(User, User.user_id == PaperStudyExtraction.updated_by)
        .where(
            PaperStudyExtraction.project_id == project_id,
            PaperStudyExtraction.paper_id.in_(paper_ids),
        )
    ).all()
    extractions_by_paper = {
        extraction.paper_id: PaperStudyExtractionResponse(
            population=extraction.population,
            methods=extraction.methods,
            sample_size=extraction.sample_size,
            outcomes=extraction.outcomes,
            limitations=extraction.limitations,
            updated_by=extraction.updated_by,
            updated_by_name=user_name,
            updated_at=extraction.updated_at,
        )
        for extraction, user_name in extraction_rows
    }
    return [
        _paper_response(
            papers_by_id[paper_id],
            literature_db,
            saved=True,
            has_imported_full_text=paper_id in full_text_paper_ids,
            screening_status=screening[paper_id].screening_status,
            screening_note=screening[paper_id].screening_note,
            screening_exclusion_reason=screening[paper_id].screening_exclusion_reason,
            is_pinned=screening[paper_id].is_pinned,
            screening_decisions=decisions_by_paper.get(paper_id, []),
            screening_assignments=assignments_by_paper.get(paper_id, []),
            tags=screening[paper_id].tags,
            metadata=screening[paper_id].custom_metadata,
            study_extraction=extractions_by_paper.get(paper_id),
        )
        for paper_id in paper_ids
        if paper_id in papers_by_id
    ]


def _has_screening_disagreement(
    decisions: list[PaperScreeningDecisionResponse],
) -> bool:
    outcomes = {
        (
            decision.screening_status,
            decision.exclusion_reason if decision.screening_status == "exclude" else None,
        )
        for decision in decisions
    }
    return len(outcomes) > 1


@router.post("/import", response_model=PaperImportResponse, status_code=status.HTTP_201_CREATED)
async def import_reference_file(
    project_id: uuid.UUID,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    literature_db: Session = Depends(get_literature_db),
    user: User = Depends(get_current_user),
):
    require_project_access(db, project_id, user.user_id, "edit")
    extension = Path((file.filename or "").replace("\\", "/")).suffix.casefold()
    if extension not in {".ris", ".bib", ".bibtex"}:
        raise HTTPException(status_code=415, detail="Choose a RIS or BibTeX (.bib/.bibtex) file.")
    content = await file.read(MAX_REFERENCE_IMPORT_BYTES + 1)
    if not content:
        raise HTTPException(status_code=400, detail="The bibliography file is empty.")
    if len(content) > MAX_REFERENCE_IMPORT_BYTES:
        raise HTTPException(status_code=413, detail="Bibliography files are limited to 5 MB.")
    try:
        text = content.decode("utf-8-sig")
    except UnicodeDecodeError as exc:
        raise HTTPException(status_code=400, detail="The bibliography file must be UTF-8 encoded.") from exc
    try:
        references = parse_ris(text) if extension == ".ris" else parse_bibtex(text)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    result = save_references_to_project(db, literature_db, project_id, references)
    record_activity(
        db,
        user.user_id,
        "paper.references_imported",
        {
            "format": extension.lstrip("."),
            "added_count": result["added_count"],
            "duplicate_count": result["duplicate_count"],
        },
        project_id=project_id,
    )
    db.commit()
    return result


@router.get("/export")
def export_reference_file(
    project_id: uuid.UUID,
    format: Literal["ris", "bibtex"] = Query(default="ris"),
    db: Session = Depends(get_db),
    literature_db: Session = Depends(get_literature_db),
    user: User = Depends(get_current_user),
):
    papers = list_saved_papers(project_id, db, literature_db, user)
    return _reference_export_response(papers, format, "references")


@router.post("/export-selected")
def export_selected_reference_file(
    project_id: uuid.UUID,
    payload: SelectedPaperExportRequest,
    db: Session = Depends(get_db),
    literature_db: Session = Depends(get_literature_db),
    user: User = Depends(get_current_user),
):
    papers = list_saved_papers(project_id, db, literature_db, user)
    papers_by_id = {paper.paper_id: paper for paper in papers}
    unavailable_ids = [paper_id for paper_id in payload.paper_ids if paper_id not in papers_by_id]
    if unavailable_ids:
        raise HTTPException(
            status_code=404,
            detail="One or more selected papers are not saved in this project.",
        )
    selected_papers = [papers_by_id[paper_id] for paper_id in payload.paper_ids]
    return _reference_export_response(selected_papers, payload.format, "selected-references")


def _reference_export_response(
    papers: list[PaperResponse],
    format: Literal["ris", "bibtex"],
    filename_prefix: str,
) -> Response:
    references = [
        Reference(
            title=paper.title,
            authors=tuple(author.author_name for author in paper.authors),
            year=paper.publication_year,
            doi=paper.doi,
            venue=paper.venue,
            abstract=paper.abstract,
            url=paper.paper_url,
            citation_key=f"ref{paper.paper_id.hex}",
        )
        for paper in papers
    ]
    filename = f"{filename_prefix}.ris" if format == "ris" else f"{filename_prefix}.bib"
    media_type = (
        "application/x-research-info-systems" if format == "ris" else "application/x-bibtex"
    )
    return Response(
        content=format_references(references, format),
        media_type=f"{media_type}; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


def _screening_counts(db: Session, project_id: uuid.UUID) -> PaperScreeningCounts:
    grouped_counts = db.execute(
        select(ProjectPaper.screening_status, func.count())
        .where(ProjectPaper.project_id == project_id)
        .group_by(ProjectPaper.screening_status)
    ).all()
    counts = {status: 0 for status in ("unread", "undecided", "include", "exclude")}
    total = sum(count for _, count in grouped_counts)
    for screening_status, count in grouped_counts:
        if screening_status in counts:
            counts[screening_status] = count
    reviewed = counts["undecided"] + counts["include"] + counts["exclude"]
    return PaperScreeningCounts(
        total=total,
        unread=counts["unread"],
        undecided=counts["undecided"],
        include=counts["include"],
        exclude=counts["exclude"],
        reviewed=reviewed,
    )


def _systematic_review_response(
    db: Session,
    project_id: uuid.UUID,
    workspace: SystematicReviewWorkspace | None,
) -> SystematicReviewResponse:
    return SystematicReviewResponse(
        review_question=workspace.review_question if workspace else "",
        protocol=workspace.protocol if workspace else "",
        updated_at=workspace.updated_at if workspace else None,
        screening_counts=_screening_counts(db, project_id),
    )


@router.get("/review", response_model=SystematicReviewResponse)
def get_systematic_review(
    project_id: uuid.UUID,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    require_project_access(db, project_id, user.user_id)
    workspace = db.get(SystematicReviewWorkspace, project_id)
    return _systematic_review_response(db, project_id, workspace)


@router.put("/review", response_model=SystematicReviewResponse)
def save_systematic_review(
    project_id: uuid.UUID,
    payload: SystematicReviewUpdate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    require_project_access(db, project_id, user.user_id, "edit")
    workspace = db.get(SystematicReviewWorkspace, project_id)
    expected = payload.expected_updated_at
    current = workspace.updated_at if workspace else None
    if expected is not None and expected.tzinfo is None:
        expected = expected.replace(tzinfo=timezone.utc)
    if current is not None and current.tzinfo is None:
        current = current.replace(tzinfo=timezone.utc)
    if expected != current:
        raise HTTPException(
            status_code=409,
            detail="This review protocol changed in another session. Reload the latest version before saving.",
        )

    if workspace is None:
        workspace = SystematicReviewWorkspace(
            project_id=project_id,
            review_question=payload.review_question,
            protocol=payload.protocol,
            updated_by=user.user_id,
        )
        db.add(workspace)
    else:
        result = db.execute(
            update(SystematicReviewWorkspace)
            .where(
                SystematicReviewWorkspace.project_id == project_id,
                SystematicReviewWorkspace.updated_at == workspace.updated_at,
            )
            .values(
                review_question=payload.review_question,
                protocol=payload.protocol,
                updated_by=user.user_id,
                updated_at=datetime.now(timezone.utc),
            )
        )
        if result.rowcount != 1:
            db.rollback()
            raise HTTPException(
                status_code=409,
                detail="This review protocol changed in another session. Reload the latest version before saving.",
            )

    record_activity(db, user.user_id, "systematic_review.saved", project_id=project_id)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="This review protocol changed in another session. Reload the latest version before saving.",
        ) from None
    db.refresh(workspace)
    return _systematic_review_response(db, project_id, workspace)


def _safe_csv_cell(value: str | None) -> str:
    if value is None:
        return ""
    if value.lstrip(" \t\r\n").startswith(("=", "+", "-", "@")):
        return f"'{value}"
    return value


def _safe_study_extraction_cells(paper: PaperResponse) -> list[str]:
    extraction = paper.study_extraction
    if extraction is None:
        return ["", "", "", "", ""]
    return [
        _safe_csv_cell(extraction.population),
        _safe_csv_cell(extraction.methods),
        _safe_csv_cell(extraction.sample_size),
        _safe_csv_cell(extraction.outcomes),
        _safe_csv_cell(extraction.limitations),
    ]


@router.get("/review/export")
def export_systematic_review_csv(
    project_id: uuid.UUID,
    db: Session = Depends(get_db),
    literature_db: Session = Depends(get_literature_db),
    user: User = Depends(get_current_user),
):
    papers = list_saved_papers(project_id, db, literature_db, user)
    workspace = db.get(SystematicReviewWorkspace, project_id)
    counts = _screening_counts(db, project_id)
    output = io.StringIO(newline="")
    writer = csv.writer(output)
    writer.writerow(
        [
            "record_type",
            "review_question",
            "protocol",
            "total_papers",
            "reviewed_papers",
            "unread_count",
            "undecided_count",
            "included_count",
            "excluded_count",
            "paper_id",
            "title",
            "authors",
            "publication_year",
            "doi",
            "url",
            "venue",
            "citation_count",
            "screening_status",
            "screening_note",
            "screening_exclusion_reason",
            "reviewer_disagreement",
            "reviewer_decisions",
            "abstract",
            "population",
            "methods",
            "sample_size",
            "outcomes",
            "limitations",
        ]
    )
    writer.writerow(
        [
            "summary",
            _safe_csv_cell(workspace.review_question if workspace else ""),
            _safe_csv_cell(workspace.protocol if workspace else ""),
            counts.total,
            counts.reviewed,
            counts.unread,
            counts.undecided,
            counts.include,
            counts.exclude,
            "",
            "",
            "",
            "",
            "",
            "",
            "",
            "",
            "",
            "",
            "",
            "",
            "",
            "",
            "",
            "",
            "",
            "",
            "",
        ]
    )
    for paper in papers:
        writer.writerow(
            [
                "paper",
                "",
                "",
                "",
                "",
                "",
                "",
                "",
                "",
                paper.paper_id,
                _safe_csv_cell(paper.title),
                _safe_csv_cell(", ".join(author.author_name for author in paper.authors)),
                paper.publication_year if paper.publication_year is not None else "",
                _safe_csv_cell(paper.doi),
                _safe_csv_cell(paper.paper_url),
                _safe_csv_cell(paper.venue),
                paper.citation_count if paper.citation_count is not None else "",
                paper.screening_status,
                _safe_csv_cell(paper.screening_note),
                paper.screening_exclusion_reason or "",
                "yes" if paper.screening_disagreement else "no",
                _safe_csv_cell(
                    json.dumps(
                        [
                            decision.model_dump(mode="json")
                            for decision in paper.screening_decisions
                        ],
                        ensure_ascii=False,
                        sort_keys=True,
                    )
                ),
                _safe_csv_cell(paper.abstract),
                *_safe_study_extraction_cells(paper),
            ]
        )
    return Response(
        content=output.getvalue(),
        media_type="text/csv; charset=utf-8",
        headers={
            "Content-Disposition": 'attachment; filename="systematic-review-report.csv"'
        },
    )


@router.get("/screening/export")
def export_screening_csv(
    project_id: uuid.UUID,
    db: Session = Depends(get_db),
    literature_db: Session = Depends(get_literature_db),
    user: User = Depends(get_current_user),
):
    papers = list_saved_papers(project_id, db, literature_db, user)
    output = io.StringIO(newline="")
    writer = csv.writer(output)
    writer.writerow(
        [
            "title",
            "authors",
            "publication_year",
            "doi",
            "url",
            "venue",
            "citation_count",
            "screening_status",
            "screening_note",
            "screening_exclusion_reason",
            "reviewer_disagreement",
            "reviewer_decisions",
            "abstract",
            "population",
            "methods",
            "sample_size",
            "outcomes",
            "limitations",
        ]
    )
    for paper in papers:
        writer.writerow(
            [
                _safe_csv_cell(paper.title),
                _safe_csv_cell(", ".join(author.author_name for author in paper.authors)),
                paper.publication_year if paper.publication_year is not None else "",
                _safe_csv_cell(paper.doi),
                _safe_csv_cell(paper.paper_url),
                _safe_csv_cell(paper.venue),
                paper.citation_count if paper.citation_count is not None else "",
                paper.screening_status,
                _safe_csv_cell(paper.screening_note),
                paper.screening_exclusion_reason or "",
                "yes" if paper.screening_disagreement else "no",
                _safe_csv_cell(
                    json.dumps(
                        [
                            decision.model_dump(mode="json")
                            for decision in paper.screening_decisions
                        ],
                        ensure_ascii=False,
                        sort_keys=True,
                    )
                ),
                _safe_csv_cell(paper.abstract),
                *_safe_study_extraction_cells(paper),
            ]
        )
    return Response(
        content=output.getvalue(),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": 'attachment; filename="screening.csv"'},
    )


@router.get("/search", response_model=PaperSearchResponse)
def search(
    project_id: uuid.UUID,
    q: str = Query(min_length=2, max_length=500),
    provider: str = Query(default="openalex", pattern="^(openalex|crossref)$"),
    limit: int = Query(default=10, ge=1, le=25),
    db: Session = Depends(get_db),
    literature_db: Session = Depends(get_literature_db),
    user: User = Depends(get_current_user),
):
    require_project_access(db, project_id, user.user_id)
    try:
        results = search_papers(q.strip(), provider, limit)
    except httpx.HTTPStatusError as exc:
        raise HTTPException(
            status_code=502,
            detail=f"{provider} search failed with HTTP {exc.response.status_code}. Try again later.",
        ) from exc
    except httpx.RequestError as exc:
        raise HTTPException(
            status_code=502, detail=f"Could not reach {provider}; check your network and retry."
        ) from exc

    filters = {"limit": limit}
    query = SearchQuery(
        project_id=project_id,
        query_text=q.strip(),
        api_provider=provider,
        search_filters=filters,
        result_count=len(results),
        searched_at=datetime.now(timezone.utc),
    )
    db.add(query)
    record_activity(
        db,
        user.user_id,
        "paper.searched",
        {"provider": provider, "result_count": len(results)},
    )
    literature_db.begin()
    try:
        papers = [upsert_paper(literature_db, result) for result in results]
        literature_db.commit()
        query.result_count = len(papers)
        db.flush()
        db.add_all(
            [
                SearchQueryResult(query_id=query.query_id, paper_id=paper.paper_id)
                for paper in papers
            ]
        )
        db.commit()
    except Exception:
        literature_db.rollback()
        db.rollback()
        raise
    return PaperSearchResponse(
        query_id=query.query_id,
        provider=provider,
        query=q.strip(),
        searched_at=query.searched_at,
        filters=filters,
        result_count=len(papers),
        results=[_paper_response(paper, literature_db) for paper in papers],
    )


@router.get("/search-history", response_model=list[SearchQueryHistoryResponse])
def list_search_history(
    project_id: uuid.UUID,
    limit: int = Query(default=20, ge=1, le=50),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    require_project_access(db, project_id, user.user_id)
    return db.scalars(
        select(SearchQuery)
        .where(SearchQuery.project_id == project_id)
        .order_by(SearchQuery.searched_at.desc(), SearchQuery.query_id.desc())
        .limit(limit)
    ).all()


def _saved_paper_search(
    db: Session,
    project_id: uuid.UUID,
    saved_search_id: uuid.UUID,
    user_id: uuid.UUID,
) -> SavedPaperSearch:
    saved_search = db.scalar(
        select(SavedPaperSearch).where(
            SavedPaperSearch.saved_search_id == saved_search_id,
            SavedPaperSearch.project_id == project_id,
            SavedPaperSearch.user_id == user_id,
        )
    )
    if saved_search is None:
        raise HTTPException(status_code=404, detail="Saved search not found in this project.")
    return saved_search


@router.get("/saved-searches", response_model=list[SavedPaperSearchResponse])
def list_saved_searches(
    project_id: uuid.UUID,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    require_project_access(db, project_id, user.user_id)
    return db.scalars(
        select(SavedPaperSearch)
        .where(
            SavedPaperSearch.project_id == project_id,
            SavedPaperSearch.user_id == user.user_id,
        )
        .order_by(SavedPaperSearch.created_at.desc())
    ).all()


@router.post(
    "/saved-searches",
    response_model=SavedPaperSearchResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_saved_search(
    project_id: uuid.UUID,
    payload: SavedPaperSearchCreate,
    db: Session = Depends(get_db),
    literature_db: Session = Depends(get_literature_db),
    user: User = Depends(get_current_user),
):
    require_project_access(db, project_id, user.user_id)
    query = db.scalar(
        select(SearchQuery).where(
            SearchQuery.query_id == payload.query_id,
            SearchQuery.project_id == project_id,
        )
    )
    if query is None:
        raise HTTPException(status_code=404, detail="Search history entry not found in this project.")

    existing = db.scalar(
        select(SavedPaperSearch).where(
            SavedPaperSearch.project_id == project_id,
            SavedPaperSearch.user_id == user.user_id,
            SavedPaperSearch.query_text == query.query_text,
            SavedPaperSearch.api_provider == query.api_provider,
        )
    )
    if existing is not None:
        if payload.alert_enabled and not existing.alert_enabled:
            existing.alert_enabled = True
            db.commit()
        return existing

    result_ids = db.scalars(
        select(SearchQueryResult.paper_id).where(SearchQueryResult.query_id == query.query_id)
    ).all()
    papers = literature_db.scalars(select(Paper).where(Paper.paper_id.in_(result_ids))).all()
    saved_search = SavedPaperSearch(
        project_id=project_id,
        user_id=user.user_id,
        query_text=query.query_text,
        api_provider=query.api_provider,
        alert_enabled=payload.alert_enabled,
        seen_external_ids=[paper.external_paper_id for paper in papers],
        last_checked_at=query.searched_at,
    )
    db.add(saved_search)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        existing = db.scalar(
            select(SavedPaperSearch).where(
                SavedPaperSearch.project_id == project_id,
                SavedPaperSearch.user_id == user.user_id,
                SavedPaperSearch.query_text == query.query_text,
                SavedPaperSearch.api_provider == query.api_provider,
            )
        )
        if existing is None:
            raise
        if payload.alert_enabled and not existing.alert_enabled:
            existing.alert_enabled = True
            db.commit()
        return existing
    return saved_search


@router.patch("/saved-searches/{saved_search_id}", response_model=SavedPaperSearchResponse)
def update_saved_search(
    project_id: uuid.UUID,
    saved_search_id: uuid.UUID,
    payload: SavedPaperSearchUpdate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    require_project_access(db, project_id, user.user_id)
    saved_search = _saved_paper_search(db, project_id, saved_search_id, user.user_id)
    saved_search.alert_enabled = payload.alert_enabled
    db.commit()
    return saved_search


@router.delete("/saved-searches/{saved_search_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_saved_search(
    project_id: uuid.UUID,
    saved_search_id: uuid.UUID,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    require_project_access(db, project_id, user.user_id)
    saved_search = _saved_paper_search(db, project_id, saved_search_id, user.user_id)
    db.delete(saved_search)
    db.commit()


def _run_saved_paper_search(
    project_id: uuid.UUID,
    saved_search: SavedPaperSearch,
    db: Session,
    literature_db: Session,
    user: User,
) -> tuple[PaperSearchResponse, int, int]:
    result = search(
        project_id,
        saved_search.query_text,
        saved_search.api_provider,
        10,
        db,
        literature_db,
        user,
    )
    current_ids = {paper.external_paper_id for paper in result.results}
    seen_ids = set(saved_search.seen_external_ids)
    new_result_count = len(current_ids - seen_ids)
    saved_search.last_checked_at = result.searched_at
    saved_search.last_new_result_count = new_result_count
    saved_search.seen_external_ids = sorted(seen_ids | current_ids)
    notifications_created = 0
    if saved_search.alert_enabled and new_result_count:
        if add_notification_if_enabled(
            db,
            Notification(
                recipient_id=user.user_id,
                actor_id=user.user_id,
                kind="saved_search_alert",
                project_id=project_id,
                details={
                    "query": saved_search.query_text,
                    "provider": saved_search.api_provider,
                    "new_result_count": new_result_count,
                },
            ),
        ):
            notifications_created = 1
    db.commit()
    return result, new_result_count, notifications_created


@router.post(
    "/saved-searches/{saved_search_id}/run",
    response_model=SavedPaperSearchRunResponse,
)
def run_saved_search(
    project_id: uuid.UUID,
    saved_search_id: uuid.UUID,
    db: Session = Depends(get_db),
    literature_db: Session = Depends(get_literature_db),
    user: User = Depends(get_current_user),
):
    require_project_access(db, project_id, user.user_id)
    saved_search = _saved_paper_search(db, project_id, saved_search_id, user.user_id)
    result, new_result_count, _ = _run_saved_paper_search(
        project_id, saved_search, db, literature_db, user
    )
    return SavedPaperSearchRunResponse(
        **result.model_dump(),
        new_result_count=new_result_count,
    )


@router.post(
    "/saved-searches/check-alerts",
    response_model=SavedPaperSearchAlertsCheckResponse,
)
def check_saved_search_alerts(
    project_id: uuid.UUID,
    db: Session = Depends(get_db),
    literature_db: Session = Depends(get_literature_db),
    user: User = Depends(get_current_user),
):
    require_project_access(db, project_id, user.user_id)
    cutoff = datetime.now(timezone.utc) - timedelta(hours=6)
    due_searches = db.scalars(
        select(SavedPaperSearch)
        .where(
            SavedPaperSearch.project_id == project_id,
            SavedPaperSearch.user_id == user.user_id,
            SavedPaperSearch.alert_enabled.is_(True),
            (SavedPaperSearch.last_checked_at.is_(None))
            | (SavedPaperSearch.last_checked_at <= cutoff),
        )
        .order_by(SavedPaperSearch.last_checked_at.asc())
        .limit(10)
    ).all()
    notifications_created = 0
    for saved_search in due_searches:
        _, _, new_notifications = _run_saved_paper_search(
            project_id, saved_search, db, literature_db, user
        )
        notifications_created += new_notifications
    return SavedPaperSearchAlertsCheckResponse(
        checked_count=len(due_searches),
        notifications_created=notifications_created,
    )


@router.post("/{paper_id}/save", status_code=status.HTTP_204_NO_CONTENT)
def save_paper(
    project_id: uuid.UUID,
    paper_id: uuid.UUID,
    db: Session = Depends(get_db),
    literature_db: Session = Depends(get_literature_db),
    user: User = Depends(get_current_user),
):
    require_project_access(db, project_id, user.user_id, "edit")
    if literature_db.get(Paper, paper_id) is None:
        raise HTTPException(status_code=404, detail="Academic paper not found.")
    if db.get(ProjectPaper, (project_id, paper_id)) is None:
        db.add(
            ProjectPaper(
                project_id=project_id,
                paper_id=paper_id,
                relationship_type="saved",
            )
        )
        record_activity(db, user.user_id, "paper.saved", project_id=project_id)
        try:
            db.commit()
        except IntegrityError:
            db.rollback()
            if db.get(ProjectPaper, (project_id, paper_id)) is None:
                raise


@router.delete("/{paper_id}/save", status_code=status.HTTP_204_NO_CONTENT)
def unsave_paper(
    project_id: uuid.UUID,
    paper_id: uuid.UUID,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    require_project_access(db, project_id, user.user_id, "edit")
    relation = db.get(ProjectPaper, (project_id, paper_id))
    if relation is not None:
        collection_ids = select(ProjectCollection.collection_id).where(
            ProjectCollection.project_id == project_id
        )
        db.execute(
            delete(ProjectCollectionItem).where(
                ProjectCollectionItem.collection_id.in_(collection_ids),
                ProjectCollectionItem.paper_id == paper_id,
            )
        )
        db.delete(relation)
        record_activity(db, user.user_id, "paper.removed", project_id=project_id)
        db.commit()


@router.patch("/{paper_id}/pin", response_model=PaperPinResponse)
def update_paper_pin(
    project_id: uuid.UUID,
    paper_id: uuid.UUID,
    payload: PaperPinUpdate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    require_project_access(db, project_id, user.user_id, "edit")
    relation = db.get(ProjectPaper, (project_id, paper_id))
    if relation is None:
        raise HTTPException(status_code=404, detail="Saved paper not found in this project.")
    relation.is_pinned = payload.is_pinned
    db.commit()
    return PaperPinResponse(is_pinned=relation.is_pinned)


@router.post(
    "/{paper_id}/full-text",
    response_model=DocumentResponse,
    status_code=status.HTTP_202_ACCEPTED,
)
def import_open_access_full_text(
    project_id: uuid.UUID,
    paper_id: uuid.UUID,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
    literature_db: Session = Depends(get_literature_db),
    user: User = Depends(get_current_user),
):
    require_project_access(db, project_id, user.user_id, "edit")
    if db.get(ProjectPaper, (project_id, paper_id)) is None:
        raise HTTPException(status_code=404, detail="Saved paper not found.")
    paper = literature_db.get(Paper, paper_id)
    if paper is None:
        raise HTTPException(status_code=404, detail="Academic paper not found.")

    existing = db.scalar(
        select(Document)
        .join(DocumentPaper, DocumentPaper.document_id == Document.document_id)
        .where(
            Document.project_id == project_id,
            DocumentPaper.paper_id == paper_id,
            DocumentPaper.relationship_type == "full_text",
        )
        .order_by(Document.uploaded_at.desc())
    )
    if existing is not None:
        retry = existing.processing_status not in {"processing", "ready", "needs_api_key"}
        if existing.processing_status == "needs_api_key":
            openai_key = get_settings().openai_api_key
            retry = bool(openai_key and openai_key.get_secret_value().strip())
        if retry:
            existing.processing_status = "processing"
            existing.processing_error = None
            db.commit()
            background_tasks.add_task(process_saved_document, existing.document_id)
        return existing

    try:
        pdf_url = open_access_pdf_url(paper)
    except (httpx.HTTPError, ValueError) as exc:
        raise HTTPException(
            status_code=502, detail="Could not check OpenAlex for open-access full text."
        ) from exc
    if pdf_url is None:
        raise HTTPException(
            status_code=404,
            detail=(
                "No open-access PDF was found for this paper. You can upload a copy you have "
                "access to from the Documents section."
            ),
        )

    max_bytes = get_settings().max_upload_mb * 1024 * 1024
    try:
        contents = download_open_access_pdf(pdf_url, max_bytes)
    except OpenAccessPDFTooLarge as exc:
        raise HTTPException(status_code=413, detail=str(exc)) from exc
    except (httpx.HTTPError, ValueError) as exc:
        raise HTTPException(
            status_code=502,
            detail="The open-access PDF could not be downloaded or was not a valid PDF.",
        ) from exc

    document_id = uuid.uuid4()
    title = re.sub(r"[^\w.-]+", "_", paper.title, flags=re.UNICODE).strip("._")[:200]
    filename = f"{title or 'open-access-paper'}.pdf"
    try:
        storage_path = store_document(
            project_id,
            document_id,
            ".pdf",
            contents,
            "application/pdf",
        )
    except httpx.HTTPError as exc:
        raise HTTPException(
            status_code=502, detail="Cloud document storage is unavailable; retry the import."
        ) from exc
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc

    document = Document(
        document_id=document_id,
        project_id=project_id,
        filename=filename,
        file_type="pdf",
        storage_path=storage_path,
        file_size=len(contents),
        processing_status="processing",
    )
    db.add(document)
    db.add(
        DocumentPaper(
            document_id=document_id,
            paper_id=paper_id,
            relationship_type="full_text",
        )
    )
    record_activity(db, user.user_id, "paper.full_text.imported", project_id=project_id)
    try:
        db.commit()
    except Exception:
        db.rollback()
        try:
            delete_stored_document(storage_path)
        except (httpx.HTTPError, RuntimeError, ValueError) as cleanup_error:
            logger.exception("Could not remove imported PDF after metadata insert failed")
            raise HTTPException(
                status_code=502,
                detail=(
                    "Full-text metadata could not be saved and cloud file cleanup failed; "
                    "contact support."
                ),
            ) from cleanup_error
        raise
    db.refresh(document)
    background_tasks.add_task(process_saved_document, document_id)
    return document


@router.patch("/{paper_id}/screening", response_model=PaperScreeningResponse)
def update_paper_screening(
    project_id: uuid.UUID,
    paper_id: uuid.UUID,
    payload: PaperScreeningUpdate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    require_project_access(db, project_id, user.user_id, "edit")
    relation = db.get(ProjectPaper, (project_id, paper_id))
    if relation is None:
        raise HTTPException(status_code=404, detail="Saved paper not found in this project.")
    relation.screening_status = payload.screening_status
    relation.screening_note = payload.screening_note
    relation.screening_exclusion_reason = payload.exclusion_reason
    record_activity(
        db,
        user.user_id,
        "paper.screening.updated",
        {"status": payload.screening_status, "exclusion_reason": payload.exclusion_reason},
        project_id=project_id,
    )
    db.commit()
    return PaperScreeningResponse(
        screening_status=relation.screening_status,
        screening_note=relation.screening_note,
        exclusion_reason=relation.screening_exclusion_reason,
    )


@router.put("/{paper_id}/extraction", response_model=PaperStudyExtractionResponse)
def update_paper_study_extraction(
    project_id: uuid.UUID,
    paper_id: uuid.UUID,
    payload: PaperStudyExtractionUpdate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    require_project_access(db, project_id, user.user_id, "edit")
    if db.get(ProjectPaper, (project_id, paper_id)) is None:
        raise HTTPException(status_code=404, detail="Saved paper not found in this project.")

    extraction = db.get(PaperStudyExtraction, (project_id, paper_id))
    expected = payload.expected_updated_at
    current = extraction.updated_at if extraction is not None else None
    if expected is not None and expected.tzinfo is None:
        expected = expected.replace(tzinfo=timezone.utc)
    if current is not None and current.tzinfo is None:
        current = current.replace(tzinfo=timezone.utc)
    if expected != current:
        raise HTTPException(
            status_code=409,
            detail="This study extraction changed in another session. Reload the latest values before saving.",
        )

    values = {
        "population": payload.population,
        "methods": payload.methods,
        "sample_size": payload.sample_size,
        "outcomes": payload.outcomes,
        "limitations": payload.limitations,
        "updated_by": user.user_id,
        "updated_at": datetime.now(timezone.utc),
    }
    if extraction is None:
        extraction = PaperStudyExtraction(
            project_id=project_id,
            paper_id=paper_id,
            **values,
        )
        db.add(extraction)
    else:
        result = db.execute(
            update(PaperStudyExtraction)
            .where(
                PaperStudyExtraction.project_id == project_id,
                PaperStudyExtraction.paper_id == paper_id,
                PaperStudyExtraction.updated_at == extraction.updated_at,
            )
            .values(**values)
        )
        if result.rowcount != 1:
            db.rollback()
            raise HTTPException(
                status_code=409,
                detail="This study extraction could not be updated. Reload the latest values before saving.",
            )

    record_activity(
        db,
        user.user_id,
        "paper.study_extraction.updated",
        {"paper_id": str(paper_id)},
        project_id=project_id,
    )
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="This study extraction changed in another session. Reload the latest values before saving.",
        ) from None
    db.refresh(extraction)
    return PaperStudyExtractionResponse(
        population=extraction.population,
        methods=extraction.methods,
        sample_size=extraction.sample_size,
        outcomes=extraction.outcomes,
        limitations=extraction.limitations,
        updated_by=extraction.updated_by,
        updated_by_name=user.name,
        updated_at=extraction.updated_at,
    )


@router.patch("/{paper_id}/metadata", response_model=LibraryMetadataResponse)
def update_paper_metadata(
    project_id: uuid.UUID,
    paper_id: uuid.UUID,
    payload: LibraryMetadataUpdate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    require_project_access(db, project_id, user.user_id, "edit")
    relation = db.get(ProjectPaper, (project_id, paper_id))
    if relation is None:
        raise HTTPException(status_code=404, detail="Saved paper not found in this project.")
    relation.tags = payload.tags
    relation.custom_metadata = payload.metadata
    record_activity(db, user.user_id, "paper.metadata.updated", project_id=project_id)
    db.commit()
    return LibraryMetadataResponse(tags=relation.tags, metadata=relation.custom_metadata)


@router.patch(
    "/{paper_id}/screening/decision",
    response_model=PaperScreeningDecisionResponse,
)
def update_reviewer_screening_decision(
    project_id: uuid.UUID,
    paper_id: uuid.UUID,
    payload: PaperScreeningDecisionUpdate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    require_project_access(db, project_id, user.user_id, "comment")
    if db.get(ProjectPaper, (project_id, paper_id)) is None:
        raise HTTPException(status_code=404, detail="Saved paper not found in this project.")
    try:
        require_project_access(db, project_id, user.user_id, "edit")
    except HTTPException as access_error:
        if (
            access_error.status_code != 403
            or db.get(PaperScreeningAssignment, (project_id, paper_id, user.user_id)) is None
        ):
            raise

    decision = db.get(PaperScreeningDecision, (project_id, paper_id, user.user_id))
    if decision is None:
        decision = PaperScreeningDecision(
            project_id=project_id,
            paper_id=paper_id,
            user_id=user.user_id,
            screening_status=payload.screening_status,
            exclusion_reason=payload.exclusion_reason,
            screening_note=payload.screening_note,
        )
        db.add(decision)
    else:
        decision.screening_status = payload.screening_status
        decision.exclusion_reason = payload.exclusion_reason
        decision.screening_note = payload.screening_note
    record_activity(
        db,
        user.user_id,
        "paper.screening.decision.updated",
        {"status": payload.screening_status, "exclusion_reason": payload.exclusion_reason},
        project_id=project_id,
    )
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        decision = db.get(PaperScreeningDecision, (project_id, paper_id, user.user_id))
        if decision is None:
            raise
        decision.screening_status = payload.screening_status
        decision.exclusion_reason = payload.exclusion_reason
        decision.screening_note = payload.screening_note
        record_activity(
            db,
            user.user_id,
            "paper.screening.decision.updated",
            {"status": payload.screening_status, "exclusion_reason": payload.exclusion_reason},
            project_id=project_id,
        )
        db.commit()
    db.refresh(decision)
    return PaperScreeningDecisionResponse(
        user_id=user.user_id,
        user_name=user.name,
        screening_status=decision.screening_status,
        exclusion_reason=decision.exclusion_reason,
        screening_note=decision.screening_note,
        created_at=decision.created_at,
        updated_at=decision.updated_at,
    )


@router.put(
    "/{paper_id}/screening/assignments",
    response_model=list[PaperScreeningAssignmentResponse],
)
def update_paper_screening_assignments(
    project_id: uuid.UUID,
    paper_id: uuid.UUID,
    payload: PaperScreeningAssignmentsUpdate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    project = require_project_access(db, project_id, user.user_id, "edit")
    if db.get(ProjectPaper, (project_id, paper_id)) is None:
        raise HTTPException(status_code=404, detail="Saved paper not found in this project.")

    collaborator_roles = {
        collaborator.user_id: role
        for collaborator, role in list_project_collaborators(db, project)
    }
    if any(
        user_id not in collaborator_roles
        or collaborator_roles[user_id] not in {"owner", "comment", "edit"}
        for user_id in payload.user_ids
    ):
        raise HTTPException(
            status_code=422,
            detail="Reviewers must be project collaborators with commenting or editing access.",
        )

    requested_ids = set(payload.user_ids)
    existing_assignments = db.scalars(
        select(PaperScreeningAssignment).where(
            PaperScreeningAssignment.project_id == project_id,
            PaperScreeningAssignment.paper_id == paper_id,
        )
    ).all()
    existing_ids = {assignment.user_id for assignment in existing_assignments}
    for assignment in existing_assignments:
        if assignment.user_id not in requested_ids:
            db.delete(assignment)
    for assignee_id in requested_ids - existing_ids:
        db.add(
            PaperScreeningAssignment(
                project_id=project_id,
                paper_id=paper_id,
                user_id=assignee_id,
            )
        )

    if requested_ids != existing_ids:
        record_activity(
            db,
            user.user_id,
            "paper.screening.assignments.updated",
            {"assignee_count": len(requested_ids)},
            project_id=project_id,
        )
        db.commit()
    assignment_rows = db.execute(
        select(PaperScreeningAssignment, User.name, User.username)
        .join(User, User.user_id == PaperScreeningAssignment.user_id)
        .where(
            PaperScreeningAssignment.project_id == project_id,
            PaperScreeningAssignment.paper_id == paper_id,
        )
        .order_by(User.name, PaperScreeningAssignment.assigned_at)
    ).all()
    return [
        PaperScreeningAssignmentResponse(
            user_id=assignment.user_id,
            user_name=user_name,
            username=username,
            assigned_at=assignment.assigned_at,
        )
        for assignment, user_name, username in assignment_rows
    ]


@router.post("/screening/bulk", response_model=PaperScreeningBulkResponse)
def bulk_update_paper_screening(
    project_id: uuid.UUID,
    payload: PaperScreeningBulkUpdate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    require_project_access(db, project_id, user.user_id, "edit")
    paper_ids = set(payload.paper_ids)
    relations = db.scalars(
        select(ProjectPaper).where(
            ProjectPaper.project_id == project_id,
            ProjectPaper.paper_id.in_(paper_ids),
        )
    ).all()
    if len(relations) != len(paper_ids):
        raise HTTPException(status_code=404, detail="One or more papers are not saved in this project.")

    for relation in relations:
        relation.screening_status = payload.screening_status
        relation.screening_exclusion_reason = payload.exclusion_reason
        if payload.screening_note is not None:
            relation.screening_note = payload.screening_note
    record_activity(
        db,
        user.user_id,
        "paper.screening.bulk_updated",
        {
            "status": payload.screening_status,
            "exclusion_reason": payload.exclusion_reason,
            "count": len(relations),
        },
        project_id=project_id,
    )
    db.commit()
    return PaperScreeningBulkResponse(updated_count=len(relations))

