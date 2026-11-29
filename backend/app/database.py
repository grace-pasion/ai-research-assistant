from collections.abc import Generator

from fastapi import Request
from sqlalchemy import create_engine, inspect, text
from sqlalchemy.orm import Session, sessionmaker


def make_engine(url: str):
    if url.startswith("postgres://"):
        url = f"postgresql+psycopg://{url[len('postgres://') :]}"
    elif url.startswith("postgresql://"):
        url = f"postgresql+psycopg://{url[len('postgresql://') :]}"
    return create_engine(url, pool_pre_ping=True)


def get_db(request: Request) -> Generator[Session, None, None]:
    factory: sessionmaker[Session] = request.app.state.research_session_factory
    with factory() as session:
        yield session


def get_literature_db(request: Request) -> Generator[Session, None, None]:
    factory: sessionmaker[Session] = request.app.state.literature_session_factory
    with factory() as session:
        yield session


def initialize_database(engine, metadata) -> None:
    with engine.begin() as connection:
        connection.execute(text("CREATE EXTENSION IF NOT EXISTS vector"))
    metadata.create_all(engine)


def ensure_user_username_column(engine) -> None:
    columns = {column["name"] for column in inspect(engine).get_columns("users")}
    with engine.begin() as connection:
        if "username" not in columns:
            connection.execute(text("ALTER TABLE users ADD COLUMN username VARCHAR(32)"))
        connection.execute(
            text(
                "UPDATE users SET username = 'researcher_' || "
                "substr(replace(cast(user_id AS VARCHAR), '-', ''), 1, 12) "
                "WHERE username IS NULL"
            )
        )
        connection.execute(
            text("CREATE UNIQUE INDEX IF NOT EXISTS ix_users_username ON users (username)")
        )


def ensure_user_profile_picture_column(engine) -> None:
    columns = {column["name"] for column in inspect(engine).get_columns("users")}
    if "profile_picture" not in columns:
        with engine.begin() as connection:
            connection.execute(text("ALTER TABLE users ADD COLUMN profile_picture TEXT"))


def ensure_project_paper_screening_columns(engine) -> None:
    columns = {column["name"] for column in inspect(engine).get_columns("project_papers")}
    with engine.begin() as connection:
        if "screening_status" not in columns:
            connection.execute(
                text(
                    "ALTER TABLE project_papers ADD COLUMN screening_status "
                    "VARCHAR(16) NOT NULL DEFAULT 'unread'"
                )
            )
        if "screening_note" not in columns:
            connection.execute(
                text(
                    "ALTER TABLE project_papers ADD COLUMN screening_note "
                    "TEXT NOT NULL DEFAULT ''"
                )
            )
        if "screening_exclusion_reason" not in columns:
            connection.execute(
                text("ALTER TABLE project_papers ADD COLUMN screening_exclusion_reason VARCHAR(32)")
            )


def ensure_project_paper_pin_column(engine) -> None:
    columns = {column["name"] for column in inspect(engine).get_columns("project_papers")}
    if "is_pinned" not in columns:
        with engine.begin() as connection:
            connection.execute(
                text("ALTER TABLE project_papers ADD COLUMN is_pinned BOOLEAN NOT NULL DEFAULT FALSE")
            )


def ensure_library_metadata_columns(engine) -> None:
    document_columns = {column["name"] for column in inspect(engine).get_columns("documents")}
    paper_columns = {column["name"] for column in inspect(engine).get_columns("project_papers")}
    with engine.begin() as connection:
        if "tags" not in document_columns:
            connection.execute(
                text("ALTER TABLE documents ADD COLUMN tags JSON NOT NULL DEFAULT '[]'")
            )
        if "metadata" not in document_columns:
            connection.execute(
                text("ALTER TABLE documents ADD COLUMN metadata JSON NOT NULL DEFAULT '{}'")
            )
        if "tags" not in paper_columns:
            connection.execute(
                text("ALTER TABLE project_papers ADD COLUMN tags JSON NOT NULL DEFAULT '[]'")
            )
        if "metadata" not in paper_columns:
            connection.execute(
                text("ALTER TABLE project_papers ADD COLUMN metadata JSON NOT NULL DEFAULT '{}'")
            )


def ensure_notification_details_column(engine) -> None:
    columns = {column["name"] for column in inspect(engine).get_columns("notifications")}
    if "details" not in columns:
        with engine.begin() as connection:
            connection.execute(
                text("ALTER TABLE notifications ADD COLUMN details JSON NOT NULL DEFAULT '{}'")
            )


def ensure_document_chunk_page_column(engine) -> None:
    columns = {column["name"] for column in inspect(engine).get_columns("document_chunks")}
    if "page_number" not in columns:
        with engine.begin() as connection:
            connection.execute(
                text("ALTER TABLE document_chunks ADD COLUMN page_number INTEGER")
            )


def ensure_python_workspace_files_column(engine) -> None:
    columns = {column["name"] for column in inspect(engine).get_columns("python_workspaces")}
    if "files" not in columns:
        with engine.begin() as connection:
            connection.execute(
                text("ALTER TABLE python_workspaces ADD COLUMN files JSON")
            )


def ensure_python_artifact_provenance_columns(engine) -> None:
    columns = {
        column["name"] for column in inspect(engine).get_columns("python_workspace_artifacts")
    }
    with engine.begin() as connection:
        if "script_filename" not in columns:
            connection.execute(
                text("ALTER TABLE python_workspace_artifacts ADD COLUMN script_filename VARCHAR(128)")
            )
        if "input_filenames" not in columns:
            connection.execute(
                text(
                    "ALTER TABLE python_workspace_artifacts ADD COLUMN input_filenames "
                    "JSON NOT NULL DEFAULT '[]'"
                )
            )


def ensure_python_artifact_run_columns(engine) -> None:
    columns = {
        column["name"] for column in inspect(engine).get_columns("python_workspace_artifacts")
    }
    uuid_type = "CHAR(32)" if engine.dialect.name == "sqlite" else "UUID"
    timestamp_type = "DATETIME" if engine.dialect.name == "sqlite" else "TIMESTAMP WITH TIME ZONE"
    with engine.begin() as connection:
        if "run_id" not in columns:
            connection.execute(
                text(
                    "ALTER TABLE python_workspace_artifacts ADD COLUMN run_id "
                    f"{uuid_type} REFERENCES python_analysis_runs(run_id) ON DELETE SET NULL"
                )
            )
        if "run_at" not in columns:
            connection.execute(
                text(f"ALTER TABLE python_workspace_artifacts ADD COLUMN run_at {timestamp_type}")
            )
        connection.execute(
            text(
                "CREATE INDEX IF NOT EXISTS ix_python_workspace_artifacts_run "
                "ON python_workspace_artifacts (run_id)"
            )
        )


def ensure_search_query_reproducibility_columns(engine) -> None:
    columns = {column["name"] for column in inspect(engine).get_columns("search_queries")}
    with engine.begin() as connection:
        if "search_filters" not in columns:
            connection.execute(
                text(
                    "ALTER TABLE search_queries ADD COLUMN search_filters "
                    "JSON NOT NULL DEFAULT '{}'"
                )
            )
        if "result_count" not in columns:
            connection.execute(
                text("ALTER TABLE search_queries ADD COLUMN result_count INTEGER NOT NULL DEFAULT 0")
            )
            connection.execute(
                text(
                    "UPDATE search_queries SET result_count = "
                    "(SELECT COUNT(*) FROM search_query_results "
                    "WHERE search_query_results.query_id = search_queries.query_id)"
                )
            )


def ensure_saved_search_result_count_column(engine) -> None:
    columns = {column["name"] for column in inspect(engine).get_columns("saved_paper_searches")}
    if "last_new_result_count" not in columns:
        with engine.begin() as connection:
            connection.execute(
                text("ALTER TABLE saved_paper_searches ADD COLUMN last_new_result_count INTEGER")
            )


def ensure_project_team_workspace_column(engine) -> None:
    columns = {column["name"] for column in inspect(engine).get_columns("research_projects")}
    if "team_workspace_id" not in columns:
        sql_type = "CHAR(32)" if engine.dialect.name == "sqlite" else "UUID"
        with engine.begin() as connection:
            connection.execute(
                text(
                    "ALTER TABLE research_projects ADD COLUMN team_workspace_id "
                    f"{sql_type} REFERENCES team_workspaces(team_workspace_id) ON DELETE SET NULL"
                )
            )
            connection.execute(
                text(
                    "CREATE INDEX IF NOT EXISTS ix_research_projects_team_workspace_id "
                    "ON research_projects (team_workspace_id)"
                )
            )


def ensure_project_collaboration_columns(engine) -> None:
    invitation_columns = {
        column["name"] for column in inspect(engine).get_columns("project_invitations")
    }
    annotation_columns = {
        column["name"] for column in inspect(engine).get_columns("annotations")
    }
    uuid_type = "CHAR(32)" if engine.dialect.name == "sqlite" else "UUID"
    with engine.begin() as connection:
        if "role" not in invitation_columns:
            connection.execute(
                text(
                    "ALTER TABLE project_invitations ADD COLUMN role "
                    "VARCHAR(16) NOT NULL DEFAULT 'edit'"
                )
            )
        if "created_by" not in annotation_columns:
            connection.execute(
                text(
                    "ALTER TABLE annotations ADD COLUMN created_by "
                    f"{uuid_type} REFERENCES users(user_id) ON DELETE SET NULL"
                )
            )
            connection.execute(
                text(
                    "CREATE INDEX IF NOT EXISTS ix_annotations_created_by "
                    "ON annotations (created_by)"
                )
            )


def ensure_annotation_synthesis_columns(engine) -> None:
    columns = {column["name"] for column in inspect(engine).get_columns("annotations")}
    with engine.begin() as connection:
        if "tags" not in columns:
            connection.execute(
                text("ALTER TABLE annotations ADD COLUMN tags JSON NOT NULL DEFAULT '[]'")
            )
        if "is_pinned" not in columns:
            connection.execute(
                text("ALTER TABLE annotations ADD COLUMN is_pinned BOOLEAN NOT NULL DEFAULT FALSE")
            )
        if "related_sources" not in columns:
            connection.execute(
                text(
                    "ALTER TABLE annotations ADD COLUMN related_sources "
                    "JSON NOT NULL DEFAULT '[]'"
                )
            )
