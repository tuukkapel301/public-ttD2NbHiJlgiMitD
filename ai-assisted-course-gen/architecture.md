# System Overview

```mermaid
flowchart LR
    User[User]

    subgraph K8S[Kubernetes Cluster]

        subgraph FE[React Frontend]
            CHAT[Chat]
            PREVIEWUI[Mkdocs Preview]
        end

        BE[Express Backend]
        AG[LangGraph AI Agent Farm]
        WS[Workspace Git Repo]
    end

    GL[GitLab]
    GP[GitLab Pages Public]

    User --> FE

    CHAT -->|Chat HTTP| BE

    BE --> AG
    BE --> WS

    AG -->|Read Write| WS
    PREVIEWUI -->|Read| WS

    BE -->|Preview HTTP| PREVIEWUI
    WS -->|Commit Push| GL

    GL --> |Build| GP
    User --> GP

```

# Frontend–Backend - Division of responsibility

```mermaid
flowchart LR
    subgraph FE[React Frontend]
        UI[UI]
        CHAT[Chat Window]
        PREVIEW[MkDocs Preview iframe]
    end

    subgraph BE[Express Backend]
        AUTH[Auth Middleware]
        CHATAPI[Chat API]
        AGENTCTRL[Agent Orchestrator]
        FILES[Course Files]
        PROXY[MkDocs Proxy]
        GIT[GitLab Integration]
    end

    UI --> AUTH
    CHAT --> CHATAPI
    PROXY --> PREVIEW

    CHATAPI --> AGENTCTRL
    AGENTCTRL --> FILES

    FILES --> PROXY
    FILES --> GIT
```

# AI Agent Farm – Logical model
```mermaid
flowchart LR
    BE[Backend]
    WS[Workspace]

    subgraph LG[LangGraph Execution Graph]

        DESIGNER[Designer Agent]

        META[Metadata Writer Agent]
        DOCS[Docs Manager Agent]
        MKDOCS[MkDocs Writer Agent]
        REVIEW[Review Agent]
        DELETE[Deleter Agent]
        DESTROY[Destroyer Agent]
        GIT[GitLab Agent]
    end

    BE --> LG
    WS --> BE

    DESIGNER -->|Invoke| META
    DESIGNER -->|Invoke| DOCS
    DESIGNER -->|Invoke| MKDOCS
    DESIGNER -->|Invoke| REVIEW
    DESIGNER -->|Invoke| DELETE
    DESIGNER -->|Invoke| DESTROY
    DESIGNER -->|Invoke| GIT

    META -->|Write metadata| WS
    DOCS -->|Write material| WS
    MKDOCS -->|Write config| WS
    REVIEW -->|Review notes| WS
    DELETE -->|Delete file or folder from docs| WS
    DESTROY -->|Clear docs| WS
    GIT -->|Push to gitlab| BE

```

# Course Lifecycle – Create → Iterate → Publish

```mermaid
sequenceDiagram
    participant User
    participant UI
    participant FE as React Frontend
    participant BE as Express Backend
    participant AG as LangGraph AI Agent Farm
    participant MK as MkDocs
    participant GL as GitLab
    participant GP as GitLab Pages

    User->>UI: Auth
    UI->>FE: Chat: "Create course about X"
    FE->>BE: Send chat message
    BE->>AG: Orchestrate agents
    AG->>BE: Course files

    BE->>MK: Update MkDocs files

    loop Iterate
        User->>FE: Modify / delete / refine
        FE->>BE: Edit request
        BE->>AG: Editing task
        AG->>BE: Updated content
        BE->>MK: Update files
        FE->>BE: Request preview
        BE->>FE: Updated preview
    end

    User->>FE: Chat: "Publish course"
    FE->>BE: Publish request
    BE->>GL: Commit & push
    GL->>GL: CI pipeline
    GL->>GP: Deploy Pages
    GP-->>User: Public course available
```

# Course material generation process

```mermaid
sequenceDiagram
    participant User
    participant DA as Designer Agent
    participant MWA as Metadata Writer Agent
    participant DMA as Docs Manager Agent
    participant RA as Review Agent
    participant DeA as Deleter Agent
    participant DesA as Destroyer Agent
    participant GA as Gitlab Agent
    participant PMD as Preview (MkDocs)

    loop Iterate
        User->>PMD: Mkdocs
        User->>DA: idea / structure in discussion 
        User->>MWA: course_plan.md + course_description.md
        User->>DMA: docs / Markdown files
        User->>DeA: docs changes
        User->>DesA: docs changes
        User->>RA: review.md
        User->>GA: Version Control
    end
```
