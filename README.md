# Fieldnotes — AI Research Assistant

Fieldnotes brings research projects, documents, academic papers, notes, and writing tools into one workspace. Its optional AI assistant answers questions using project sources and shows citations so researchers can check the evidence.

See [PROJECT_OVERVIEW.md](PROJECT_OVERVIEW.md) for the project goals, initial data and system design sketches, and class schedule.

## Demo

[Watch the Fieldnotes demo](https://youtu.be/z5BEkX5rSxs?si=cVu5Nnvsq-wpjzSJ)

## Diagrams

**System architecture**

```mermaid
flowchart LR
    U[Researcher] --> WEB[React web app]
    WEB -->|HTTPS| API[FastAPI]
    API --> DB[(PostgreSQL and pgvector)]
    API --> FILES[Private file storage]
    API --> PAPERS[OpenAlex and Crossref]
    API -. optional AI .-> AI[OpenAI]
```

**AI answer flow**

```mermaid
flowchart LR
    Q[Question] --> R[Retrieve project sources]
    R --> G[Generate answer claims and quotes]
    G --> V[Verify quotes against evidence]
    V --> A[Draft with citations]
    A --> H[Human review and approval]
```

## What I learned

- AI answers are more useful when each claim is tied to evidence and checked before it is shown.
- Shared editing needs conflict checks so an older save cannot silently replace newer work.
- Hosting a full-stack app means coordinating the frontend, API, database, and private file storage.
- In general, sometimes it is easier to just call 3rd party packages instead of trying to make the logic yourself.

## AI integration

Yes. When configured, OpenAI creates embeddings, helps rank paper-search results, and drafts and summarizes source-grounded content. There is also a chatbot that uses RAG. The API checks quoted evidence and builds citations; users review drafts before saving. Without OpenAI, core document and literature features still work.

## How I used AI to build it

I used Copilot to build out all the code, debug, and for documentation.

## Why this project interests me

As a research assistant, it is sometimes hard to manage all my documents, everything my collegues send me, and decisions we made. As a result, research work is often spread across papers, files, notes, and writing tools. I wanted to bring these steps together while keeping sources visible and easy to verify.

## Reliability, security, and scale

- **Failover:** Users can rerun a literature search with the other provider. The browser retries temporary network failures for safe reads. There is no automatic database or file-storage failover, and background processing is not a durable queue.
- **Scaling and performance:** PostgreSQL/pgvector supports source search, and paper metadata and summaries are reused. The hosted app is sized for a demo; API-process background jobs and free-tier hosting limit reliable horizontal scaling.
- **Authentication:** Passwords are hashed; API requests use signed bearer tokens. The API checks project roles and throttles sign-in attempts.
- **Concurrency:** Timestamp checks reject stale LaTeX and Python workspace saves instead of overwriting newer edits. Usage limits are reserved atomically.
