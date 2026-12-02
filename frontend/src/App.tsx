import {
  AlertCircle,
  ArrowLeft,
  ArrowUpRight,
  BookOpen,
  Bell,
  Bot,
  Check,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileText,
  FileCode2,
  FolderPlus,
  Library,
  LayoutDashboard,
  LoaderCircle,
  LogOut,
  Menu,
  Minus,
  MoreHorizontal,
  MessageSquareText,
  Plus,
  Pencil,
  Pin,
  RotateCcw,
  Search,
  Send,
  Settings,
  Share2,
  ShieldCheck,
  Trash2,
  Upload,
  Users,
  X,
} from "lucide-react";
import { Fragment, type FormEvent, type KeyboardEvent as ReactKeyboardEvent, type ReactNode, type TextareaHTMLAttributes, useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { api, downloadFile, fetchPdfObjectUrl, getToken, jsonBody, setToken } from "./api";
import { allAssistantSources, withoutAssistantSource, type AssistantSourceSelection } from "./assistantSources";
import {
  forgetAssistantDraft,
  readStoredAssistantDraft,
  rememberAssistantDraft,
  type AssistantDraftMode,
  type StoredAssistantDraft,
} from "./assistantDraftMemory";
import {
  confirmUnsavedEditorLeave,
  preventUnloadWithUnsavedChanges,
} from "./unsavedChanges";
import { findAnnotationRange, findCitationRange } from "./citationEvidence";
import {
  resolveGlobalShortcut,
  type ProjectSectionView,
} from "./globalShortcuts";
import { projectRoleLabel } from "./projectRoleLabel";
import { getMentionQuery, insertMention } from "./mentions";
import {
  readRememberedProjectSection as readStoredProjectSection,
  rememberProjectSection,
  resolveProjectSection,
} from "./projectSectionMemory";
import {
  readRememberedPaperListSort as readStoredPaperListSort,
  rememberPaperListSort,
} from "./paperListSortMemory";
import { filterProjectsByName } from "./projectNavigation";
import { confirmDestructiveAction } from "./destructiveConfirmation";
import { ActiveFilterSummary } from "./ActiveFilterSummary";
import { CrossProjectSearch } from "./CrossProjectSearch";
import { ProjectCollections } from "./ProjectCollections";
import { ProjectHome } from "./ProjectHome.tsx";
import { UserAvatar } from "./UserAvatar";
import {
  EMPTY_QUICK_ACCESS,
  mergeQuickAccessSources,
  parseQuickAccessState,
  rememberQuickAccessSource,
  toggleQuickAccessPin,
} from "./quickAccess";
import { WorkStatusPanel } from "./WorkStatusPanel";
import { CopyErrorDetailsButton } from "./CopyErrorDetailsButton";
import { DocumentUploadDropzone } from "./DocumentUploadDropzone";
import { PendingDocumentPreview } from "./PendingDocumentPreview";
import { SourceSummaryDialog } from "./SourceSummaryDialog";
import { WordCount } from "./WordCount";
import { getUploadFileType } from "./documentFileDrop";
import { selectedTextWithin } from "./documentSelection";
import { formatAnswerPassageWithSources } from "./assistantPassageCitation";
import {
  findDocumentTextMatches,
  moveTextMatchIndex,
  segmentDocumentTextForSearch,
} from "./documentTextSearch";
import {
  adjustDocumentTextSize,
  adjustPdfZoom,
  buildDocumentPdfSource,
  DOCUMENT_TEXT_SIZE_DEFAULT,
  DOCUMENT_TEXT_SIZE_MAX,
  DOCUMENT_TEXT_SIZE_MIN,
  normalizePdfPageNumber,
  parsePdfPageNumber,
  PDF_ZOOM_MAX,
  PDF_ZOOM_MIN,
} from "./documentReaderSettings";
import { getDocumentStatusPresentation, type DocumentStatus } from "./documentStatus";
import {
  buildWorkStatusItems,
  type LatexCompileActivity,
  type WorkStatusUpload,
} from "./workStatus";
import { StudyExtractionTable } from "./StudyExtractionTable";
import { addRecentProjectSource, parseRecentProjectSources } from "./projectHome";
import {
  InboxDialog,
  ShareDialog,
  TeamChannelDialog,
  TeamWorkspaceDialog,
} from "./Collaboration";
import { LatexWorkspace } from "./LatexWorkspace";
import { fetchProjectData } from "./projectData";
import {
  filterAndSortScreeningPapers,
  hasScreeningFilters,
  hasScreeningDisagreement,
  matchesProjectAdjudication,
  screeningFilterLabels,
  screeningStatusLabel,
  SCREENING_EXCLUSION_REASONS,
  type ProjectAdjudicationSnapshot,
  type ScreeningSort,
  type ScreeningStatusFilter,
  type ScreeningYearFilter,
} from "./literatureScreening";
import { summarizeScreeningAssignments } from "./screeningAssignments";
import {
  filterProjectAnnotations,
  formatSelectedAnnotations,
  hasProjectAnnotationFilters,
  projectAnnotationFilterLabels,
  type AnnotationSort,
  type AnnotationSourceFilter,
} from "./projectAnnotations";
import {
  filterByLibraryMetadata,
  libraryMetadataFilterLabels,
  type LibraryMetadataFilters,
} from "./libraryMetadata";
import { literatureSearchRequest } from "./searchHistory";
import {
  findPaperSimilarityMatches,
  type PaperSimilarityMatch,
} from "./paperSimilarity";
import {
  copyTextToClipboard,
  formatPaperCitation,
  formatPaperTitleAndCitation,
  getMissingPaperCitationDetails,
  paperDoiForClipboard,
} from "./paperCitation";
import {
  sortLiteratureSearchResults,
  type LiteratureResultSort,
} from "./literatureResultSort";
import { preparePaperAbstract } from "./paperAbstract";
import type { StudyExtractionValues } from "./studyExtraction";
import type {
  AIUsageResponse,
  Annotation,
  AnnotationSourceLink,
  BulkDocumentUploadResponse,
  BulkDocumentReprocessResponse,
  Conversation,
  CrossProjectSearchResult,
  DocumentRecord,
  DocumentSearchResult,
  Draft,
  Message,
  NotificationPreferences,
  PaperImportResponse,
  Paper,
  PaperScreeningAssignment,
  PaperStudyExtraction,
  PaperScreeningDecision,
  ProjectAnnotation,
  Project,
  ProjectCollaborator,
  ProjectTask,
  RecentProjectSource,
  QuickAccessSource,
  QuickAccessState,
  ResearchPacketAssistantOutputOption,
  ScreeningExclusionReason,
  SavedPaperSearch,
  SavedPaperSearchRun,
  SearchQueryHistoryRecord,
  SearchResult,
  Source,
  SourceSummaryBasis,
  SourceSummaryResponse,
  SystematicReview,
  TeamWorkspace,
  User,
} from "./types";

type View = ProjectSectionView | "search";
type AnnotationPassage = Pick<Annotation, "annotation_id" | "quote" | "start_offset" | "end_offset">;
type SourceAnnotationFocus = {
  sourceType: "document" | "paper";
  sourceId: string;
  annotation: AnnotationPassage;
};
type LoginResponse = { access_token: string; user: User };
const PROJECT_SECTION_OPTIONS: {
  view: ProjectSectionView;
  label: string;
  icon: ReactNode;
  shortcut: string;
  ariaKeyShortcuts: string;
}[] = [
  { view: "home", label: "Overview", icon: <LayoutDashboard size={16} />, shortcut: "Ctrl/Cmd+Alt+1", ariaKeyShortcuts: "Control+Alt+1 Meta+Alt+1" },
  { view: "documents", label: "Documents", icon: <FileText size={16} />, shortcut: "Ctrl/Cmd+Alt+2", ariaKeyShortcuts: "Control+Alt+2 Meta+Alt+2" },
  { view: "papers", label: "Literature", icon: <Library size={16} />, shortcut: "Ctrl/Cmd+Alt+3", ariaKeyShortcuts: "Control+Alt+3 Meta+Alt+3" },
  { view: "collections", label: "Collections", icon: <FolderPlus size={16} />, shortcut: "Ctrl/Cmd+Alt+4", ariaKeyShortcuts: "Control+Alt+4 Meta+Alt+4" },
  { view: "notes", label: "Notes", icon: <BookOpen size={16} />, shortcut: "Ctrl/Cmd+Alt+5", ariaKeyShortcuts: "Control+Alt+5 Meta+Alt+5" },
  { view: "latex", label: "Writing & analysis", icon: <FileCode2 size={16} />, shortcut: "Ctrl/Cmd+Alt+6", ariaKeyShortcuts: "Control+Alt+6 Meta+Alt+6" },
  { view: "assistant", label: "AI assistant", icon: <MessageSquareText size={16} />, shortcut: "Ctrl/Cmd+Alt+7", ariaKeyShortcuts: "Control+Alt+7 Meta+Alt+7" },
];
const MAX_BULK_UPLOAD_COUNT = 20;
type UploadQueueItem = {
  key: string;
  projectId: string;
  file: File;
  filename: string;
  status: WorkStatusUpload["status"];
  documentId: string | null;
  error: string | null;
};
type PendingUploadFile = {
  id: string;
  file: File;
};
type PendingDocumentUpload = {
  projectId: string;
  userId: string;
  files: PendingUploadFile[];
};
type ProjectAnnotationUpdate = Partial<
  Pick<Annotation, "note" | "tags" | "is_pinned" | "related_sources">
>;
type PendingPaperSave = {
  projectId: string;
  paper: Paper;
  matches: PaperSimilarityMatch[];
};

function retainProjectSelection(current: Project | null, loaded: Project[]): Project | null {
  if (!current) return loaded[0] ?? null;
  const updated = loaded.find((item) => item.project_id === current.project_id);
  if (!updated) return loaded[0] ?? null;
  if (updated.project_name === current.project_name
    && updated.description === current.description
    && updated.updated_at === current.updated_at) return current;
  return updated;
}

function projectsInWorkspace(
  projects: Project[],
  workspaceId: string | null,
  workspaces: TeamWorkspace[],
): Project[] {
  if (workspaceId) {
    return projects.filter((item) => item.team_workspace_id === workspaceId);
  }
  const memberWorkspaceIds = new Set(workspaces.map((item) => item.team_workspace_id));
  return projects.filter((item) =>
    item.team_workspace_id === null || !memberWorkspaceIds.has(item.team_workspace_id),
  );
}

function App() {
  const [token, setAuthToken] = useState<string | null>(getToken());
  const [user, setUser] = useState<User | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [teamWorkspaces, setTeamWorkspaces] = useState<TeamWorkspace[]>([]);
  const [selectedTeamWorkspaceId, setSelectedTeamWorkspaceId] = useState<string | null>(null);
  const [project, setProject] = useState<Project | null>(null);
  const [view, setViewState] = useState<View>("home");
  const viewRef = useRef<View>("home");
  const editorHasUnsavedChangesRef = useRef(false);
  viewRef.current = view;
  const setView = useCallback((nextView: View): boolean => {
    if (
      viewRef.current === "latex"
      && nextView !== "latex"
      && !confirmUnsavedEditorLeave(editorHasUnsavedChangesRef.current)
    ) return false;
    viewRef.current = nextView;
    setViewState(nextView);
    return true;
  }, []);
  const [projectDataLoadedId, setProjectDataLoadedId] = useState<string | null>(null);
  const [topbarMoreOpen, setTopbarMoreOpen] = useState(false);
  const topbarMoreRef = useRef<HTMLDivElement | null>(null);
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [aiUsage, setAiUsage] = useState<AIUsageResponse | null>(null);
  const [bulkUploads, setBulkUploads] = useState<UploadQueueItem[]>([]);
  const [uploadingFiles, setUploadingFiles] = useState(false);
  const [retryingFailedDocuments, setRetryingFailedDocuments] = useState(false);
  const [pendingDocumentUpload, setPendingDocumentUpload] =
    useState<PendingDocumentUpload | null>(null);
  const [latexCompileActivities, setLatexCompileActivities] = useState<
    Record<string, LatexCompileActivity>
  >({});
  const [annotationDocumentId, setAnnotationDocumentId] = useState<string | null>(null);
  const [citationPage, setCitationPage] = useState<number | null>(null);
  const [citationExcerpt, setCitationExcerpt] = useState<string | null>(null);
  const [sourceAnnotationFocus, setSourceAnnotationFocus] = useState<SourceAnnotationFocus | null>(null);
  const [annotationPaperId, setAnnotationPaperId] = useState<string | null>(null);
  const [showQuickNote, setShowQuickNote] = useState(false);
  const [quickNoteSourceSelection, setQuickNoteSourceSelection] = useState("");
  const [quickNoteText, setQuickNoteText] = useState("");
  const [quickNoteBusy, setQuickNoteBusy] = useState(false);
  const [quickNoteError, setQuickNoteError] = useState("");
  const [projectAnnotations, setProjectAnnotations] = useState<ProjectAnnotation[]>([]);
  const [notesWorkspaceLoadedId, setNotesWorkspaceLoadedId] = useState<string | null>(null);
  const [notesWorkspaceLoadError, setNotesWorkspaceLoadError] = useState("");
  const [notesWorkspaceReloadKey, setNotesWorkspaceReloadKey] = useState(0);
  const [projectCollaborators, setProjectCollaborators] = useState<ProjectCollaborator[]>([]);
  const [projectTasks, setProjectTasks] = useState<ProjectTask[]>([]);
  const [recentSources, setRecentSources] = useState<{
    userId: string;
    projectId: string;
    sources: RecentProjectSource[];
  }>({ userId: "", projectId: "", sources: [] });
  const [recentSourcesError, setRecentSourcesError] = useState<{
    userId: string;
    projectId: string;
    message: string;
  }>({ userId: "", projectId: "", message: "" });
  const [quickAccess, setQuickAccess] = useState<{
    userId: string;
    state: QuickAccessState;
  }>({ userId: "", state: EMPTY_QUICK_ACCESS });
  const [quickAccessError, setQuickAccessError] = useState<{
    userId: string;
    message: string;
  }>({ userId: "", message: "" });
  const [taskSourceSelection, setTaskSourceSelection] = useState("");
  const [taskAnnotationSelection, setTaskAnnotationSelection] = useState("");
  const [taskAssigneeSelection, setTaskAssigneeSelection] = useState("");
  const [taskBusyId, setTaskBusyId] = useState<string | null>(null);
  const [taskSaving, setTaskSaving] = useState(false);
  const [annotationQuery, setAnnotationQuery] = useState("");
  const [annotationSourceFilter, setAnnotationSourceFilter] = useState<AnnotationSourceFilter>("all");
  const [annotationSort, setAnnotationSort] = useState<AnnotationSort>("newest");
  const [pinnedAnnotationsOnly, setPinnedAnnotationsOnly] = useState(false);
  const [selectedAnnotationIds, setSelectedAnnotationIds] = useState<Set<string>>(() => new Set());
  const [annotationBusyIds, setAnnotationBusyIds] = useState<Set<string>>(() => new Set());
  const [documentQuery, setDocumentQuery] = useState("");
  const [documentMatches, setDocumentMatches] = useState<DocumentSearchResult[] | null>(null);
  const [documentMetadataFilters, setDocumentMetadataFilters] = useState<LibraryMetadataFilters>({
    tag: "",
    metadataKey: "",
    metadataValue: "",
  });
  const [paperMetadataFilters, setPaperMetadataFilters] = useState<LibraryMetadataFilters>({
    tag: "",
    metadataKey: "",
    metadataValue: "",
  });
  const [papers, setPapers] = useState<Paper[]>([]);
  const [compactPaperView, setCompactPaperView] = useState(false);
  const [systematicReview, setSystematicReview] = useState<SystematicReview | null>(null);
  const [reviewQuestion, setReviewQuestion] = useState("");
  const [reviewProtocol, setReviewProtocol] = useState("");
  const [reviewSaveBusy, setReviewSaveBusy] = useState(false);
  const [reviewConflict, setReviewConflict] = useState(false);
  const [reviewLoading, setReviewLoading] = useState(false);
  const [reviewLoadError, setReviewLoadError] = useState("");
  const [reviewReloadKey, setReviewReloadKey] = useState(0);
  const [screeningFilter, setScreeningFilter] = useState<ScreeningStatusFilter>("all");
  const [screeningYearFilter, setScreeningYearFilter] = useState<ScreeningYearFilter>("all");
  const [screeningQuery, setScreeningQuery] = useState("");
  const [screeningSort, setScreeningSort] = useState<ScreeningSort>("saved");
  const [selectedPaperIds, setSelectedPaperIds] = useState<Set<string>>(() => new Set());
  const [bulkScreeningStatus, setBulkScreeningStatus] =
    useState<Paper["screening_status"]>("include");
  const [bulkExclusionReason, setBulkExclusionReason] =
    useState<ScreeningExclusionReason | "">("");
  const [bulkScreeningNote, setBulkScreeningNote] = useState("");
  const [screeningBusy, setScreeningBusy] = useState(false);
  const [searchResults, setSearchResults] = useState<SearchResult | null>(null);
  const [literatureResultSort, setLiteratureResultSort] =
    useState<LiteratureResultSort>("relevance");
  const [pendingPaperSave, setPendingPaperSave] = useState<PendingPaperSave | null>(null);
  const [searchHistory, setSearchHistory] = useState<SearchQueryHistoryRecord[]>([]);
  const [savedPaperSearches, setSavedPaperSearches] = useState<SavedPaperSearch[]>([]);
  const [saveSearchAlerts, setSaveSearchAlerts] = useState(false);
  const [savedSearchBusy, setSavedSearchBusy] = useState(false);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [openingConversationId, setOpeningConversationId] = useState<string | null>(null);
  const [renamingConversationId, setRenamingConversationId] = useState<string | null>(null);
  const [conversationTitleDraft, setConversationTitleDraft] = useState("");
  const [conversationRenameBusy, setConversationRenameBusy] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [draftSavedLocally, setDraftSavedLocally] = useState(false);
  const [draftQuestion, setDraftQuestion] = useState("");
  const [draftMode, setDraftMode] = useState<AssistantDraftMode>("question");
  const [assistantSources, setAssistantSources] = useState<AssistantSourceSelection | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [showNewProject, setShowNewProject] = useState(false);
  const [showEditProject, setShowEditProject] = useState(false);
  const [showShareProject, setShowShareProject] = useState(false);
  const [showProjectExport, setShowProjectExport] = useState(false);
  const [includeOriginalDocuments, setIncludeOriginalDocuments] = useState(false);
  const [includeConversations, setIncludeConversations] = useState(false);
  const [projectExportBusy, setProjectExportBusy] = useState(false);
  const [projectExportError, setProjectExportError] = useState("");
  const [showResearchPacket, setShowResearchPacket] = useState(false);
  const [researchPacketLoading, setResearchPacketLoading] = useState(false);
  const [researchPacketBusy, setResearchPacketBusy] = useState(false);
  const [researchPacketError, setResearchPacketError] = useState("");
  const [researchPacketPapers, setResearchPacketPapers] = useState<Paper[]>([]);
  const [researchPacketNotes, setResearchPacketNotes] = useState<ProjectAnnotation[]>([]);
  const [researchPacketOutputs, setResearchPacketOutputs] =
    useState<ResearchPacketAssistantOutputOption[]>([]);
  const [selectedResearchPacketPaperIds, setSelectedResearchPacketPaperIds] =
    useState<Set<string>>(() => new Set());
  const [selectedResearchPacketNoteIds, setSelectedResearchPacketNoteIds] =
    useState<Set<string>>(() => new Set());
  const [selectedResearchPacketOutputIds, setSelectedResearchPacketOutputIds] =
    useState<Set<string>>(() => new Set());
  const [showInbox, setShowInbox] = useState(false);
  const [showTeamWorkspaces, setShowTeamWorkspaces] = useState(false);
  const [showTeamChannels, setShowTeamChannels] = useState(false);
  const [showAccountSettings, setShowAccountSettings] = useState(false);
  const [mobileNavigationOpen, setMobileNavigationOpen] = useState(false);
  const [projectSearch, setProjectSearch] = useState("");
  const [unreadCount, setUnreadCount] = useState(0);
  const [searchText, setSearchText] = useState("");
  const [crossProjectSearchQuery, setCrossProjectSearchQuery] = useState("");
  const [provider, setProvider] = useState("openalex");
  const [referenceBusy, setReferenceBusy] = useState(false);
  const [briefExportingMessageId, setBriefExportingMessageId] = useState<string | null>(null);
  const [question, setQuestion] = useState("");
  const [askMode, setAskMode] = useState<AssistantDraftMode>("question");
  const activeAssistantUserIdRef = useRef<string | null>(null);
  const selectedProjectIdRef = useRef<string | null>(null);
  const activeAssistantConversationIdRef = useRef<string | null>(null);
  const assistantConversationRequestIdRef = useRef(0);
  const sourceSummaryRequestIdRef = useRef(0);
  const uploadInputRef = useRef<HTMLInputElement | null>(null);
  const quickNoteTextRef = useRef<HTMLTextAreaElement | null>(null);
  const reportEditorUnsavedChanges = useCallback((hasUnsavedChanges: boolean) => {
    editorHasUnsavedChangesRef.current = hasUnsavedChanges;
  }, []);
  const [sourceSummary, setSourceSummary] = useState<{
    sourceType: "document" | "paper";
    sourceId: string;
    sourceBasis: SourceSummaryBasis | null;
    title: string;
    summary: string | null;
    cached: boolean;
    loading: boolean;
    error: string;
  } | null>(null);
  const quickNoteLength = [...quickNoteText.trim()].length;
  const canEditProject = project?.access_role === "owner" || project?.access_role === "edit";
  const canCommentOnProject = canEditProject || project?.access_role === "comment";
  const pendingUploadFiles = pendingDocumentUpload
    && pendingDocumentUpload.projectId === project?.project_id
    && pendingDocumentUpload.userId === user?.user_id
    ? pendingDocumentUpload.files
    : [];

  useEffect(() => {
    if (!mobileNavigationOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileNavigationOpen(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [mobileNavigationOpen]);

  useEffect(() => {
    if (!topbarMoreOpen) return;
    const closeOnOutsideClick = (event: PointerEvent) => {
      if (event.target instanceof Node && !topbarMoreRef.current?.contains(event.target)) {
        setTopbarMoreOpen(false);
      }
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setTopbarMoreOpen(false);
    };
    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [topbarMoreOpen]);

  useEffect(() => {
    setSelectedPaperIds(new Set());
    setSelectedAnnotationIds(new Set());
  }, [project?.project_id]);

  const request = useCallback(
    async <T,>(path: string, options?: RequestInit) => api<T>(path, options, token),
    [token],
  );

  useEffect(() => {
    if (!user) {
      setQuickAccess({ userId: "", state: EMPTY_QUICK_ACCESS });
      setQuickAccessError({ userId: "", message: "" });
      return;
    }
    const userId = user.user_id;
    try {
      setQuickAccess({
        userId,
        state: parseQuickAccessState(
          window.localStorage.getItem(`fieldnotes:quick-access:${userId}`),
        ),
      });
      setQuickAccessError({ userId, message: "" });
    } catch {
      setQuickAccess({ userId, state: EMPTY_QUICK_ACCESS });
      setQuickAccessError({
        userId,
        message: "Could not load quick access items from this browser.",
      });
    }
  }, [user?.user_id]);

  useEffect(() => {
    if (!user || !project) {
      setRecentSources({ userId: "", projectId: "", sources: [] });
      setRecentSourcesError({ userId: "", projectId: "", message: "" });
      return;
    }
    const userId = user.user_id;
    const projectId = project.project_id;
    setRecentSourcesError({ userId, projectId, message: "" });
    try {
      const key = `fieldnotes:recent-sources:${userId}:${projectId}`;
      const sources = parseRecentProjectSources(window.localStorage.getItem(key));
      setRecentSources({ userId, projectId, sources });
      setRecentSourcesError({ userId, projectId, message: "" });
      try {
        const quickAccessKey = `fieldnotes:quick-access:${userId}`;
        const currentQuickAccess = parseQuickAccessState(
          window.localStorage.getItem(quickAccessKey),
        );
        const merged = mergeQuickAccessSources(
          currentQuickAccess,
          sources.map((source) => ({
            ...source,
            project_id: projectId,
            project_name: project.project_name,
          })),
        );
        window.localStorage.setItem(quickAccessKey, JSON.stringify(merged));
        setQuickAccess({ userId, state: merged });
        setQuickAccessError({ userId, message: "" });
      } catch {
        setQuickAccessError({
          userId,
          message: "Could not update quick access items in this browser.",
        });
      }
    } catch {
      setRecentSources({ userId, projectId, sources: [] });
      setRecentSourcesError({
        userId,
        projectId,
        message: "Could not load recently opened sources from this browser.",
      });
    }
  }, [project?.project_id, user?.user_id]);

  function rememberRecentProjectSource(
    projectId: string | null | undefined,
    sourceType: "document" | "paper",
    sourceId: string,
    sourceTitle: string,
  ) {
    if (!user || !projectId) return;
    const openedAt = new Date().toISOString();
    try {
      const key = `fieldnotes:recent-sources:${user.user_id}:${projectId}`;
      const current = parseRecentProjectSources(window.localStorage.getItem(key));
      const updated = addRecentProjectSource(current, {
        source_type: sourceType,
        source_id: sourceId,
        source_title: sourceTitle,
        opened_at: openedAt,
      });
      window.localStorage.setItem(key, JSON.stringify(updated));
      setRecentSourcesError({ userId: user.user_id, projectId, message: "" });
      if (projectId === project?.project_id) {
        setRecentSources({ userId: user.user_id, projectId, sources: updated });
      }
    } catch {
      if (projectId === project?.project_id) {
        setRecentSourcesError({
          userId: user.user_id,
          projectId,
          message: "Could not save recently opened sources in this browser.",
        });
      }
    }

    try {
      const quickAccessKey = `fieldnotes:quick-access:${user.user_id}`;
      const currentQuickAccess = parseQuickAccessState(
        window.localStorage.getItem(quickAccessKey),
      );
      const projectName = projects.find((item) => item.project_id === projectId)?.project_name
        ?? (project?.project_id === projectId ? project.project_name : "Project");
      const quickSource: QuickAccessSource = {
        project_id: projectId,
        project_name: projectName,
        source_type: sourceType,
        source_id: sourceId,
        source_title: sourceTitle,
        opened_at: openedAt,
      };
      const updatedQuickAccess = rememberQuickAccessSource(currentQuickAccess, quickSource);
      window.localStorage.setItem(quickAccessKey, JSON.stringify(updatedQuickAccess));
      setQuickAccess({ userId: user.user_id, state: updatedQuickAccess });
      setQuickAccessError({ userId: user.user_id, message: "" });
    } catch {
      setQuickAccessError({
        userId: user.user_id,
        message: "Could not save quick access items in this browser.",
      });
    }
  }

  function toggleQuickAccessSourcePin(source: QuickAccessSource) {
    if (!user) return;
    try {
      const key = `fieldnotes:quick-access:${user.user_id}`;
      const current = parseQuickAccessState(window.localStorage.getItem(key));
      const updated = toggleQuickAccessPin(current, source);
      window.localStorage.setItem(key, JSON.stringify(updated));
      setQuickAccess({ userId: user.user_id, state: updated });
      setQuickAccessError({ userId: user.user_id, message: "" });
    } catch {
      setQuickAccessError({
        userId: user.user_id,
        message: "Could not update pinned items in this browser.",
      });
    }
  }
  const readRememberedProjectSection = useCallback((
    userId: string | null,
    projectId: string,
  ): ProjectSectionView | null => {
    if (!userId) return null;
    try {
      return readStoredProjectSection(window.localStorage, userId, projectId);
    } catch (cause) {
      setError((current) => current || (
        cause instanceof Error
          ? cause.message
          : "Could not read the last project section from this browser."
      ));
      return null;
    }
  }, []);
  const readRememberedPaperListSort = useCallback((
    userId: string | null,
    projectId: string,
  ): ScreeningSort | null => {
    if (!userId) return null;
    try {
      return readStoredPaperListSort(window.localStorage, userId, projectId);
    } catch (cause) {
      setError((current) => current || (
        cause instanceof Error
          ? cause.message
          : "Could not read the paper-list sort from this browser."
      ));
      return null;
    }
  }, []);

  const selectProject = useCallback((
    nextProject: Project | null,
    userId: string | null,
    section?: ProjectSectionView,
    alreadyConfirmedUnsavedChanges = false,
  ): boolean => {
    const projectChanged = nextProject?.project_id !== selectedProjectIdRef.current;
    if (projectChanged) assistantConversationRequestIdRef.current += 1;
    const nextView = nextProject
      ? resolveProjectSection(
        nextProject && !section
          ? readRememberedProjectSection(userId, nextProject.project_id)
          : null,
        section,
      )
      : "home";
    const leavingEditor = viewRef.current === "latex" && nextView !== "latex";
    if (
      (projectChanged || leavingEditor)
      && !alreadyConfirmedUnsavedChanges
      && !confirmUnsavedEditorLeave(editorHasUnsavedChangesRef.current)
    ) return false;
    if (projectChanged) {
      editorHasUnsavedChangesRef.current = false;
      setScreeningSort(nextProject
        ? readRememberedPaperListSort(userId, nextProject.project_id) ?? "saved"
        : "saved");
    }
    setProject(nextProject);
    viewRef.current = nextView;
    setViewState(nextView);
    return true;
  }, [readRememberedPaperListSort, readRememberedProjectSection]);

  useEffect(() => {
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      preventUnloadWithUnsavedChanges(event, editorHasUnsavedChangesRef.current);
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, []);

  const refreshTeamWorkspaces = useCallback(async (selectWorkspaceId?: string) => {
    const loaded = await request<TeamWorkspace[]>("/api/team-workspaces");
    setTeamWorkspaces(loaded);
    if (selectWorkspaceId) {
      const loadedProjects = await request<Project[]>("/api/projects");
      setProjects(loadedProjects);
      const currentProject = loadedProjects.find(
        (item) => item.project_id === selectedProjectIdRef.current,
      ) ?? null;
      const nextProject = retainProjectSelection(
        currentProject,
        loadedProjects.filter((item) => item.team_workspace_id === selectWorkspaceId),
      );
      if (nextProject?.project_id !== selectedProjectIdRef.current) {
        if (!selectProject(nextProject, user?.user_id ?? null)) return;
      } else {
        setProject(nextProject);
      }
      setSelectedTeamWorkspaceId(selectWorkspaceId);
    }
  }, [request, selectProject, user?.user_id]);

  const refreshProjects = useCallback(async () => {
    const loaded = await request<Project[]>("/api/projects");
    setProjects(loaded);
    const currentProject = loaded.find(
      (item) => item.project_id === selectedProjectIdRef.current,
    ) ?? null;
    const nextProject = retainProjectSelection(
      currentProject,
      projectsInWorkspace(loaded, selectedTeamWorkspaceId, teamWorkspaces),
    );
    if (nextProject?.project_id !== selectedProjectIdRef.current) {
      selectProject(nextProject, user?.user_id ?? null);
    } else {
      setProject(nextProject);
    }
  }, [request, selectedTeamWorkspaceId, selectProject, teamWorkspaces, user?.user_id]);

  const refreshUnreadCount = useCallback(async () => {
    const result = await request<{ count: number }>("/api/inbox/unread-count");
    setUnreadCount(result.count);
  }, [request]);

  const refreshUsage = useCallback(async () => {
    try {
      setAiUsage(await request<AIUsageResponse>("/api/usage"));
    } catch (cause) {
      setAiUsage(null);
      setError((current) => current || (
        cause instanceof Error ? cause.message : "Could not load daily AI usage."
      ));
    }
  }, [request]);

  const loadProjectData = useCallback(
    async (selected: Project) => {
      const id = selected.project_id;
      await fetchProjectData(
        id,
        request,
        () => selectedProjectIdRef.current === id,
        ({ documents: docs, papers: savedPapers, conversations: chats }) => {
          setDocuments(docs);
          setPapers(savedPapers);
          setConversations(chats);
          setProjectDataLoadedId(id);
          void refreshUsage();
        },
      );
    },
    [refreshUsage, request],
  );

  useEffect(() => {
    if (!user || !project || view === "search") return;
    try {
      rememberProjectSection(
        window.localStorage,
        user.user_id,
        project.project_id,
        view,
      );
    } catch (cause) {
      setError((current) => current || (
        cause instanceof Error
          ? cause.message
          : "Could not remember the last project section in this browser."
      ));
    }
  }, [project?.project_id, user?.user_id, view]);

  useEffect(() => {
    if (!token) return;
    let active = true;
    Promise.all([
      request<User>("/api/auth/me"),
      request<Project[]>("/api/projects"),
      request<TeamWorkspace[]>("/api/team-workspaces"),
    ])
      .then(([me, loaded, loadedWorkspaces]) => {
        if (!active) return;
        setUser(me);
        setProjects(loaded);
        setTeamWorkspaces(loadedWorkspaces);
        const personalProjects = projectsInWorkspace(loaded, null, loadedWorkspaces);
        const initialWorkspaceId = personalProjects.length
          ? null
          : loadedWorkspaces[0]?.team_workspace_id ?? null;
        setSelectedTeamWorkspaceId(initialWorkspaceId);
        const initialProject = projectsInWorkspace(loaded, initialWorkspaceId, loadedWorkspaces)[0] ?? null;
        selectProject(initialProject, me.user_id);
      })
      .catch((cause: unknown) => {
        if (!active) return;
        setAuthToken(null);
        setToken(null);
        setPendingDocumentUpload(null);
        setCrossProjectSearchQuery("");
        setError(cause instanceof Error ? cause.message : "Could not restore your session.");
      });
    return () => {
      active = false;
    };
  }, [request, selectProject, token]);

  useLayoutEffect(() => {
    selectedProjectIdRef.current = project?.project_id ?? null;
    setProjectDataLoadedId(null);
    sourceSummaryRequestIdRef.current += 1;
    setSourceSummary(null);
    setDocuments([]);
    setPapers([]);
    setSystematicReview(null);
    setReviewQuestion("");
    setReviewProtocol("");
    setReviewSaveBusy(false);
    setReviewConflict(false);
    setReviewLoading(false);
    setReviewLoadError("");
    setShowProjectExport(false);
    setProjectExportBusy(false);
    setProjectExportError("");
    setShowResearchPacket(false);
    setResearchPacketLoading(false);
    setResearchPacketBusy(false);
    setResearchPacketError("");
    setShowQuickNote(false);
    setQuickNoteSourceSelection("");
    setQuickNoteText("");
    setQuickNoteBusy(false);
    setQuickNoteError("");
    setNotesWorkspaceLoadedId(null);
    setNotesWorkspaceLoadError("");
    setResearchPacketPapers([]);
    setResearchPacketNotes([]);
    setResearchPacketOutputs([]);
    setSelectedResearchPacketPaperIds(new Set());
    setSelectedResearchPacketNoteIds(new Set());
    setSelectedResearchPacketOutputIds(new Set());
    setProjectAnnotations([]);
    setProjectCollaborators([]);
    setProjectTasks([]);
    setTaskSourceSelection("");
    setTaskAnnotationSelection("");
    setTaskAssigneeSelection("");
    setSavedPaperSearches([]);
    setSearchHistory([]);
    setSearchResults(null);
    setConversations([]);
    setAiUsage(null);
    setAssistantSources(null);
    setDraft(null);
    setDraftSavedLocally(false);
    setConversation(null);
    setOpeningConversationId(null);
    setRenamingConversationId(null);
    setConversationTitleDraft("");
  }, [project?.project_id, token]);

  useLayoutEffect(() => {
    activeAssistantUserIdRef.current = user?.user_id ?? null;
  }, [user?.user_id]);

  useLayoutEffect(() => {
    activeAssistantConversationIdRef.current = project && conversation
      && conversation.project_id === project.project_id
      ? conversation.conversation_id
      : null;
  }, [conversation?.conversation_id, conversation?.project_id, project?.project_id]);

  useEffect(() => {
    if (!user || !project || view !== "assistant") return;
    const conversationId = conversation?.project_id === project.project_id
      ? conversation.conversation_id
      : null;
    try {
      const stored = readStoredAssistantDraft(
        window.localStorage,
        user.user_id,
        project.project_id,
        conversationId,
      );
      setDraft(stored?.draft ?? null);
      setDraftSavedLocally(Boolean(stored));
      setDraftQuestion(stored?.question ?? "");
      setDraftMode(stored?.mode ?? "question");
      if (stored) setAskMode(stored.mode);
    } catch (cause) {
      setDraft(null);
      setDraftSavedLocally(false);
      setError((current) => current || (
        cause instanceof Error
          ? cause.message
          : "Could not read the saved assistant draft from this browser."
      ));
    }
  }, [
    conversation?.conversation_id,
    conversation?.project_id,
    project?.project_id,
    user?.user_id,
    view,
  ]);

  useEffect(() => {
    if (!project || !token || view !== "notes") return;
    let active = true;
    const loadNotesWorkspace = () => {
      Promise.all([
        request<ProjectAnnotation[]>(`/api/projects/${project.project_id}/annotations`),
        request<ProjectTask[]>(`/api/projects/${project.project_id}/tasks`),
        request<ProjectCollaborator[]>(`/api/projects/${project.project_id}/collaborators`),
      ])
        .then(([loadedAnnotations, loadedTasks, loadedCollaborators]) => {
          if (!active) return;
          setProjectAnnotations(loadedAnnotations);
          setProjectTasks(loadedTasks);
          setProjectCollaborators(loadedCollaborators);
          setNotesWorkspaceLoadedId(project.project_id);
          setNotesWorkspaceLoadError("");
        })
        .catch((cause: unknown) => {
          if (active) {
            const message = cause instanceof Error ? cause.message : "Could not load project notes and tasks.";
            setNotesWorkspaceLoadError(message);
          }
        });
    };
    loadNotesWorkspace();
    const timer = window.setInterval(loadNotesWorkspace, 30_000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [notesWorkspaceReloadKey, project?.project_id, request, token, view]);

  useEffect(() => {
    if (!project || !token) {
      setDocuments([]);
      setPapers([]);
      setSavedPaperSearches([]);
      setSearchHistory([]);
      setConversations([]);
      setAiUsage(null);
      return;
    }
    let active = true;
    loadProjectData(project).catch((cause: unknown) => {
      if (!active || selectedProjectIdRef.current !== project.project_id) return;
      setError(cause instanceof Error ? cause.message : "Could not load the project.");
    });
    return () => {
      active = false;
    };
  }, [loadProjectData, project, token]);

  useEffect(() => {
    if (!project || !token) return;
    const projectId = project.project_id;
    let active = true;
    setReviewLoading(true);
    setReviewLoadError("");
    request<SystematicReview>(`/api/projects/${projectId}/papers/review`)
      .then((loaded) => {
        if (!active || selectedProjectIdRef.current !== projectId) return;
        setSystematicReview(loaded);
        setReviewQuestion(loaded.review_question);
        setReviewProtocol(loaded.protocol);
        setReviewConflict(false);
      })
      .catch((cause: unknown) => {
        if (!active) return;
        setReviewLoadError(cause instanceof Error ? cause.message : "Could not load the review workspace.");
      })
      .finally(() => {
        if (active) setReviewLoading(false);
      });
    return () => {
      active = false;
    };
  }, [project?.project_id, request, reviewReloadKey, token]);

  useEffect(() => {
    if (!project || !token || view !== "papers") return;
    let active = true;
    request<ProjectCollaborator[]>(`/api/projects/${project.project_id}/collaborators`)
      .then((loaded) => {
        if (active) setProjectCollaborators(loaded);
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(cause instanceof Error
            ? cause.message
            : "Could not load reviewers for paper assignments.");
        }
      });
    return () => {
      active = false;
    };
  }, [project?.project_id, request, token, view]);

  useEffect(() => {
    if (!project || !token) return;
    let active = true;
    const path = `/api/projects/${project.project_id}/papers/saved-searches`;
    request<SavedPaperSearch[]>(path)
      .then((saved) => {
        if (active) setSavedPaperSearches(saved);
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : "Could not load saved searches.");
      });
    request<SearchQueryHistoryRecord[]>(
      `/api/projects/${project.project_id}/papers/search-history?limit=20`,
    )
      .then((history) => {
        if (active) setSearchHistory(history);
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : "Could not load search history.");
      });
    const checkAlerts = () => {
      request<{ checked_count: number; notifications_created: number }>(
        `${path}/check-alerts`,
        { method: "POST" },
      )
        .then(async (result) => {
          if (!active) return;
          if (result.checked_count > 0) {
            const latestSavedSearches = await request<SavedPaperSearch[]>(path);
            if (!active) return;
            setSavedPaperSearches(latestSavedSearches);
          }
          if (result.notifications_created) await refreshUnreadCount();
        })
        .catch((cause: unknown) => {
          if (active) setError((current) => current || (
            cause instanceof Error ? cause.message : "Could not check saved search alerts."
          ));
        });
    };
    void checkAlerts();
    const timer = window.setInterval(checkAlerts, 15 * 60 * 1000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [project?.project_id, refreshUnreadCount, request, token]);

  const processing = useMemo(
    () => documents.some((document) => document.processing_status === "processing"),
    [documents],
  );
  const processingStatusCounts = useMemo(() => ({
    processing: documents.filter((document) => document.processing_status === "processing").length,
    failed: documents.filter((document) => document.processing_status === "failed").length,
    quotaExceeded: documents.filter((document) => document.processing_status === "quota_exceeded").length,
    needsApiKey: documents.filter((document) => document.processing_status === "needs_api_key").length,
  }), [documents]);
  const workStatusItems = useMemo(
    () => project
      ? buildWorkStatusItems(
        project.project_id,
        bulkUploads,
        documents,
        latexCompileActivities[project.project_id] ?? null,
        canEditProject,
      )
      : [],
    [bulkUploads, canEditProject, documents, latexCompileActivities, project?.project_id],
  );
  const reportLatexCompileActivity = useCallback((activity: LatexCompileActivity) => {
    if (!project) return;
    setLatexCompileActivities((current) => ({
      ...current,
      [project.project_id]: activity,
    }));
  }, [project]);
  const screeningCounts = useMemo(() => ({
    unread: papers.filter((paper) => paper.screening_status === "unread").length,
    undecided: papers.filter((paper) => paper.screening_status === "undecided").length,
    include: papers.filter((paper) => paper.screening_status === "include").length,
    exclude: papers.filter((paper) => paper.screening_status === "exclude").length,
  }), [papers]);
  const reviewedPaperCount = screeningCounts.undecided + screeningCounts.include + screeningCounts.exclude;
  const reviewerAssessmentCount = papers.reduce(
    (count, paper) => count + paper.screening_decisions.length,
    0,
  );
  const screeningAssignmentProgress = useMemo(
    () => summarizeScreeningAssignments(papers, projectCollaborators),
    [papers, projectCollaborators],
  );
  const unassignedScreeningPaperCount = papers.filter(
    (paper) => paper.screening_assignments.length === 0,
  ).length;
  const screeningDisagreementCount = papers.filter(
    (paper) => paper.screening_disagreement,
  ).length;
  const visibleDocuments = useMemo(
    () => filterByLibraryMetadata(documents, documentMetadataFilters),
    [documents, documentMetadataFilters],
  );
  const reviewDirty = systematicReview !== null && (
    reviewQuestion !== systematicReview.review_question
    || reviewProtocol !== systematicReview.protocol
  );
  const visibleScreeningPapers = useMemo(
    () => filterByLibraryMetadata(
      filterAndSortScreeningPapers(
        papers,
        screeningFilter,
        screeningQuery,
        screeningSort,
        screeningYearFilter,
      ),
      paperMetadataFilters,
    ),
    [papers, screeningFilter, screeningQuery, screeningSort, screeningYearFilter, paperMetadataFilters],
  );
  const sortedLiteratureResults = useMemo(
    () => searchResults
      ? sortLiteratureSearchResults(searchResults.results, literatureResultSort)
      : [],
    [searchResults, literatureResultSort],
  );
  const screeningPublicationYears = useMemo(() => {
    const years = new Set(papers
      .map((paper) => paper.publication_year)
      .filter((year): year is number => year !== null));
    if (typeof screeningYearFilter === "number") years.add(screeningYearFilter);
    return [...years].sort((left, right) => right - left);
  }, [papers, screeningYearFilter]);
  const selectedScreeningCount = papers.filter((paper) => selectedPaperIds.has(paper.paper_id)).length;
  const visibleProjectAnnotations = useMemo(
    () => filterProjectAnnotations(
      projectAnnotations,
      annotationQuery,
      annotationSourceFilter,
      annotationSort,
      pinnedAnnotationsOnly,
    ),
    [annotationQuery, annotationSourceFilter, annotationSort, pinnedAnnotationsOnly, projectAnnotations],
  );
  const projectTaskSources = useMemo(() => [
    ...documents.map((document) => ({
      source_type: "document" as const,
      source_id: document.document_id,
      source_title: document.filename,
    })),
    ...papers.map((paper) => ({
      source_type: "paper" as const,
      source_id: paper.paper_id,
      source_title: paper.title,
    })),
  ], [documents, papers]);
  const resolvedTaskSourceSelection = projectTaskSources.some(
    (source) => `${source.source_type}.${source.source_id}` === taskSourceSelection,
  )
    ? taskSourceSelection
    : projectTaskSources[0]
      ? `${projectTaskSources[0].source_type}.${projectTaskSources[0].source_id}`
      : "";
  const selectedTaskSource = projectTaskSources.find(
    (source) => `${source.source_type}.${source.source_id}` === resolvedTaskSourceSelection,
  );
  const taskAnnotationOptions = selectedTaskSource
    ? projectAnnotations.filter((annotation) =>
      annotation.source_type === selectedTaskSource.source_type
      && (annotation.source_type === "document"
        ? annotation.document_id === selectedTaskSource.source_id
        : annotation.paper_id === selectedTaskSource.source_id),
    )
    : [];
  const resolvedTaskAssigneeSelection = projectCollaborators.some(
    (collaborator) => collaborator.user_id === taskAssigneeSelection,
  )
    ? taskAssigneeSelection
    : projectCollaborators.find((collaborator) => collaborator.user_id === user?.user_id)?.user_id
      ?? projectCollaborators[0]?.user_id
      ?? "";
  const selectedProjectAnnotationCount = projectAnnotations
    .filter((annotation) => selectedAnnotationIds.has(annotation.annotation_id)).length;
  const allVisibleAnnotationsSelected = visibleProjectAnnotations.length > 0
    && visibleProjectAnnotations.every((annotation) => selectedAnnotationIds.has(annotation.annotation_id));
  const allVisibleScreeningPapersSelected = visibleScreeningPapers.length > 0
    && visibleScreeningPapers.every((paper) => selectedPaperIds.has(paper.paper_id));
  const openedDocument = annotationDocumentId
    ? documents.find((document) => document.document_id === annotationDocumentId) ?? null
    : null;

  useEffect(() => {
    if (!token || !user) return;
    const handleGlobalShortcut = (event: KeyboardEvent) => {
      const target = event.target;
      const editingText = target instanceof HTMLElement
        && (target.isContentEditable || target.matches("input, textarea, select, [role='textbox']"));
      const dialogOpen = Boolean(document.querySelector('[role="dialog"], [aria-modal="true"]'));
      const action = resolveGlobalShortcut(event, editingText || dialogOpen);
      if (!action) return;

      event.preventDefault();
      if (action.type === "search") {
        setView("search");
        setMobileNavigationOpen(false);
        return;
      }
      if (action.type === "section") {
        if (!project) return;
        setView(action.view);
        setMobileNavigationOpen(false);
        return;
      }
      if (!project) {
        setError("Select a project before creating a note or uploading documents.");
        return;
      }
      if (action.type === "new-note") {
        if (!canCommentOnProject) {
          setError("Comment access is required to create a note.");
          return;
        }
        openQuickNote();
        return;
      }
      if (!canEditProject) {
        setError("Editor access is required to upload documents.");
        return;
      }
      if (uploadingFiles) {
        setError("Wait for the current upload to finish before starting another.");
        return;
      }
      if (!setView("documents")) return;
      uploadInputRef.current?.click();
    };
    window.addEventListener("keydown", handleGlobalShortcut);
    return () => window.removeEventListener("keydown", handleGlobalShortcut);
  }, [
    canCommentOnProject,
    canEditProject,
    project,
    projectTaskSources,
    token,
    uploadingFiles,
    user,
  ]);

  function openDocumentEvidence(
    documentId: string,
    pageNumber: number | null = null,
    excerpt: string | null = null,
    sourceProjectId: string | null | undefined = project?.project_id,
    sourceTitle?: string,
    focusedAnnotation: AnnotationPassage | null = null,
  ) {
    if (!setView("documents")) return;
    const title = sourceTitle ?? documents.find(
      (document) => document.document_id === documentId,
    )?.filename;
    if (title) {
      rememberRecentProjectSource(sourceProjectId, "document", documentId, title);
    }
    setAnnotationDocumentId(documentId);
    setCitationPage(pageNumber);
    setCitationExcerpt(excerpt);
    setSourceAnnotationFocus(focusedAnnotation
      ? { sourceType: "document", sourceId: documentId, annotation: focusedAnnotation }
      : null);
  }

  function openProjectSource(
    sourceType: "document" | "paper",
    sourceId: string,
    sourceTitle: string,
    focusedAnnotation: AnnotationPassage | null = null,
  ) {
    if (sourceType === "document") {
      if (!documents.some((document) => document.document_id === sourceId)) {
        setError("This linked document is no longer available in the project.");
        return;
      }
      openDocumentEvidence(sourceId, null, null, project?.project_id, sourceTitle, focusedAnnotation);
      return;
    }
    if (!papers.some((paper) => paper.paper_id === sourceId)) {
      setError("This linked paper is no longer saved in the project.");
      return;
    }
    if (!setView("papers")) return;
    rememberRecentProjectSource(project?.project_id, "paper", sourceId, sourceTitle);
    setScreeningQuery(sourceTitle);
    setScreeningFilter("all");
    setAnnotationPaperId(sourceId);
    setSourceAnnotationFocus(focusedAnnotation
      ? { sourceType: "paper", sourceId, annotation: focusedAnnotation }
      : null);
  }

  async function openQuickAccessSource(source: QuickAccessSource) {
    setSourceAnnotationFocus(null);
    const target = projects.find((item) => item.project_id === source.project_id);
    if (!target) {
      setError("This source's project is no longer available.");
      return;
    }
    if (target.project_id === project?.project_id) {
      openProjectSource(source.source_type, source.source_id, source.source_title);
      setMobileNavigationOpen(false);
      return;
    }

    const currentProjectId = project?.project_id ?? null;
    try {
      if (source.source_type === "document") {
        const targetDocuments = await request<DocumentRecord[]>(
          `/api/projects/${target.project_id}/documents`,
        );
        if (selectedProjectIdRef.current !== currentProjectId) return;
        if (!targetDocuments.some((document) => document.document_id === source.source_id)) {
          setError(`This document is no longer available in ${target.project_name}.`);
          return;
        }
      } else {
        const targetPapers = await request<Paper[]>(
          `/api/projects/${target.project_id}/papers`,
        );
        if (selectedProjectIdRef.current !== currentProjectId) return;
        if (!targetPapers.some((paper) => paper.paper_id === source.source_id)) {
          setError(`This paper is no longer saved in ${target.project_name}.`);
          return;
        }
      }
    } catch (cause) {
      if (selectedProjectIdRef.current !== currentProjectId) return;
      setError(cause instanceof Error ? cause.message : "Could not verify this quick access source.");
      return;
    }

    if (!selectProject(
      target,
      user?.user_id ?? null,
      source.source_type === "document" ? "documents" : "papers",
    )) return;
    setSelectedTeamWorkspaceId(target.team_workspace_id);
    setConversation(null);
    setDraft(null);
    setDraftSavedLocally(false);
    setNotice("");
    setError("");
    setMobileNavigationOpen(false);
    if (source.source_type === "document") {
      setAnnotationPaperId(null);
      openDocumentEvidence(
        source.source_id,
        null,
        null,
        target.project_id,
        source.source_title,
      );
      return;
    }
    rememberRecentProjectSource(
      target.project_id,
      "paper",
      source.source_id,
      source.source_title,
    );
    setScreeningQuery(source.source_title);
    setScreeningFilter("all");
    setPaperMetadataFilters({ tag: "", metadataKey: "", metadataValue: "" });
    setAnnotationPaperId(source.source_id);
    setAnnotationDocumentId(null);
    setView("papers");
  }

  function openCrossProjectSearchResult(result: CrossProjectSearchResult) {
    setSourceAnnotationFocus(null);
    const target = projects.find((item) => item.project_id === result.project_id);
    if (!target) {
      setError("This project is no longer available.");
      return;
    }
    if (!selectProject(
      target,
      user?.user_id ?? null,
      result.source_type === "document" ? "documents" : "papers",
    )) return;
    setSelectedTeamWorkspaceId(target.team_workspace_id);
    setNotice("");
    setMobileNavigationOpen(false);
    if (result.source_type === "document") {
      openDocumentEvidence(
        result.source_id,
        null,
        result.excerpt,
        result.project_id,
        result.title,
      );
      setAnnotationPaperId(null);
      return;
    }
    rememberRecentProjectSource(result.project_id, "paper", result.source_id, result.title);
    setScreeningQuery(result.title);
    setScreeningFilter("all");
    setPaperMetadataFilters({ tag: "", metadataKey: "", metadataValue: "" });
    setAnnotationPaperId(result.source_id);
    setAnnotationDocumentId(null);
    setView("papers");
  }

  function openProjectAnnotation(annotation: ProjectAnnotation) {
    openProjectSource(annotation.source_type, annotation.source_type === "document"
      ? annotation.document_id ?? ""
      : annotation.paper_id ?? "", annotation.source_title, annotation);
  }

  function openProjectFromInbox(projectId: string, section: ProjectSectionView) {
    const target = projects.find((item) => item.project_id === projectId);
    if (!target) {
      setError("This project is no longer available.");
      return;
    }
    if (!selectProject(target, user?.user_id ?? null, section)) return;
    setSelectedTeamWorkspaceId(target.team_workspace_id);
    setShowInbox(false);
  }

  function openQuickNoteForSource(sourceSelection: string, initialText: string) {
    setQuickNoteSourceSelection(sourceSelection);
    setQuickNoteText(initialText);
    setQuickNoteError("");
    setError("");
    setNotice("");
    setMobileNavigationOpen(false);
    setShowQuickNote(true);
    window.setTimeout(() => quickNoteTextRef.current?.focus(), 0);
  }

  function openQuickNote() {
    if (!project || !canCommentOnProject) return;
    const firstSource = projectTaskSources[0];
    if (!firstSource) {
      if (!setView("notes")) return;
      setError("Add a project document or save a paper before creating a note.");
      return;
    }
    if (!setView("notes")) return;
    openQuickNoteForSource(`${firstSource.source_type}.${firstSource.source_id}`, "");
  }

  async function createQuickNote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!project || !canCommentOnProject || quickNoteBusy) return;
    const selectedSource = projectTaskSources.find(
      (source) => `${source.source_type}.${source.source_id}` === quickNoteSourceSelection,
    );
    if (!selectedSource) {
      setQuickNoteError("Choose a project paper or document for this note.");
      return;
    }
    const note = quickNoteText.trim();
    if (!note) {
      setQuickNoteError("Write a note before saving.");
      return;
    }
    if ([...note].length > 5000) {
      setQuickNoteError("Notes are limited to 5,000 characters. Shorten this note before saving.");
      return;
    }

    const projectId = project.project_id;
    setQuickNoteBusy(true);
    setQuickNoteError("");
    try {
      const sourceCollection = selectedSource.source_type === "document" ? "documents" : "papers";
      await request<Annotation>(
        `/api/projects/${projectId}/${sourceCollection}/${selectedSource.source_id}/annotations`,
        { method: "POST", body: jsonBody({ note }) },
      );
      if (selectedProjectIdRef.current !== projectId) return;
      setShowQuickNote(false);
      setQuickNoteText("");
      setNotice("Note saved.");
      try {
        const refreshedAnnotations = await request<ProjectAnnotation[]>(
          `/api/projects/${projectId}/annotations`,
        );
        if (selectedProjectIdRef.current === projectId) {
          setProjectAnnotations(refreshedAnnotations);
        }
      } catch (cause) {
        if (selectedProjectIdRef.current === projectId) {
          setError(
            cause instanceof Error
              ? `Note was saved, but project notes could not refresh: ${cause.message}`
              : "Note was saved, but project notes could not refresh.",
          );
        }
      }
    } catch (cause) {
      if (selectedProjectIdRef.current !== projectId) return;
      setQuickNoteError(cause instanceof Error ? cause.message : "Could not save this note.");
    } finally {
      if (selectedProjectIdRef.current === projectId) setQuickNoteBusy(false);
    }
  }

  async function updateProjectAnnotation(
    annotation: ProjectAnnotation,
    update: ProjectAnnotationUpdate,
  ): Promise<Annotation | null> {
    setAnnotationBusyIds((current) => new Set(current).add(annotation.annotation_id));
    setError("");
    try {
      const sourceId = annotation.source_type === "document"
        ? annotation.document_id
        : annotation.paper_id;
      if (!sourceId) throw new Error("The note's source is no longer available.");
      const updated = await api<Annotation>(
        `/api/projects/${annotation.project_id}/${annotation.source_type === "document" ? "documents" : "papers"}/${sourceId}/annotations/${annotation.annotation_id}`,
        { method: "PATCH", body: jsonBody(update) },
      );
      setProjectAnnotations((current) =>
        current.map((item) => item.annotation_id === updated.annotation_id ? { ...item, ...updated } : item),
      );
      return updated;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not update this note.");
      return null;
    } finally {
      setAnnotationBusyIds((current) => {
        const next = new Set(current);
        next.delete(annotation.annotation_id);
        return next;
      });
    }
  }

  async function createProjectTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!project || !selectedTaskSource || taskSaving) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    setTaskSaving(true);
    setError("");
    try {
      const created = await request<ProjectTask>(`/api/projects/${project.project_id}/tasks`, {
        method: "POST",
        body: jsonBody({
          source_type: selectedTaskSource.source_type,
          source_id: selectedTaskSource.source_id,
          annotation_id: data.get("annotation_id") || null,
          title: data.get("title"),
          assignee_id: data.get("assignee_id"),
        }),
      });
      setProjectTasks((current) => [created, ...current]);
      setTaskAnnotationSelection("");
      form.reset();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not create the task.");
    } finally {
      setTaskSaving(false);
    }
  }

  async function updateProjectTask(
    task: ProjectTask,
    update: { status?: ProjectTask["status"]; assignee_id?: string | null },
  ) {
    if (!project) return;
    setTaskBusyId(task.task_id);
    setError("");
    try {
      const updated = await request<ProjectTask>(
        `/api/projects/${project.project_id}/tasks/${task.task_id}`,
        { method: "PATCH", body: jsonBody(update) },
      );
      setProjectTasks((current) => current.map((item) =>
        item.task_id === updated.task_id ? updated : item,
      ));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not update the task.");
    } finally {
      setTaskBusyId(null);
    }
  }

  async function deleteProjectTask(task: ProjectTask) {
    if (
      !project
      || !confirmDestructiveAction(
        "Delete",
        `${task.title} (source: ${task.source_title})`,
        "This removes the task from this project.",
      )
    ) return;
    setTaskBusyId(task.task_id);
    setError("");
    try {
      await request<void>(`/api/projects/${project.project_id}/tasks/${task.task_id}`, {
        method: "DELETE",
      });
      setProjectTasks((current) => current.filter((item) => item.task_id !== task.task_id));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not delete the task.");
    } finally {
      setTaskBusyId(null);
    }
  }

  function toggleAnnotationSelection(annotationId: string, selected: boolean) {
    setSelectedAnnotationIds((current) => {
      const next = new Set(current);
      if (selected) next.add(annotationId);
      else next.delete(annotationId);
      return next;
    });
  }

  function useSelectedAnnotationsInAssistant() {
    const baseQuestion = question.trim() || "Compare the selected notes with my project sources.";
    const remainingChars = Math.max(0, 5000 - baseQuestion.length - 2);
    const formatted = formatSelectedAnnotations(
      projectAnnotations,
      selectedAnnotationIds,
      remainingChars,
    );
    if (!formatted.includedCount) {
      setError("The selected notes do not fit in the assistant prompt. Shorten the prompt or select fewer notes.");
      return;
    }
    if (!setView("assistant")) return;
    setError("");
    setNotice(formatted.omittedCount
      ? `${formatted.includedCount} selected notes added; ${formatted.omittedCount} did not fit.`
      : `${formatted.includedCount} selected ${formatted.includedCount === 1 ? "note" : "notes"} added to the comparison prompt.`);
    setAskMode("compare");
    setQuestion(`${baseQuestion}\n\n${formatted.text}`);
    setSelectedAnnotationIds(new Set());
  }

  function openSource(source: Source, cardId: string) {
    if (source.kind === "document" && source.document_id) {
      if (!documents.some((document) => document.document_id === source.document_id)) {
        setError("This cited document is no longer available in the project.");
        return;
      }
      openDocumentEvidence(source.document_id, source.page_number, source.excerpt);
    } else {
      const card = document.getElementById(cardId);
      card?.scrollIntoView({ block: "center", behavior: "smooth" });
      card?.focus({ preventScroll: true });
    }
  }

  function reviseWithoutSource(source: Source, originalQuestion: string) {
    if (!originalQuestion) {
      setError("The original question is unavailable; enter a new question to revise this answer.");
      return;
    }
    setError("");
    setAssistantSources(withoutAssistantSource(allAssistantSources(documents, papers), source));
    setQuestion(originalQuestion);
    discardCurrentAssistantDraft();
    setNotice("The cited source was excluded. Select different evidence and generate a new draft.");
  }

  function togglePaperSelection(paperId: string, selected: boolean) {
    setSelectedPaperIds((current) => {
      const next = new Set(current);
      if (selected) next.add(paperId);
      else next.delete(paperId);
      return next;
    });
  }

  function toggleVisiblePaperSelection() {
    setSelectedPaperIds((current) => {
      const next = new Set(current);
      for (const paper of visibleScreeningPapers) {
        if (allVisibleScreeningPapersSelected) next.delete(paper.paper_id);
        else next.add(paper.paper_id);
      }
      return next;
    });
  }

  async function bulkUpdatePaperScreening() {
    if (!project || screeningBusy) return;
    const paperIds = papers
      .filter((paper) => selectedPaperIds.has(paper.paper_id))
      .map((paper) => paper.paper_id);
    if (!paperIds.length) return;
    const exclusionReason: ScreeningExclusionReason | null =
      bulkScreeningStatus === "exclude" && bulkExclusionReason
        ? bulkExclusionReason
        : null;
    if (bulkScreeningStatus === "exclude" && !exclusionReason) {
      setError("Choose a structured exclusion reason before applying the decision.");
      return;
    }
    if (exclusionReason === "other" && !bulkScreeningNote.trim()) {
      setError("Add a note when the exclusion reason is Other.");
      return;
    }
    setScreeningBusy(true);
    setError("");
    try {
      const result = await request<{ updated_count: number }>(
        `/api/projects/${project.project_id}/papers/screening/bulk`,
        {
          method: "POST",
          body: jsonBody({
            paper_ids: paperIds,
            screening_status: bulkScreeningStatus,
            exclusion_reason: exclusionReason,
            ...(bulkScreeningStatus === "exclude" && bulkScreeningNote.trim()
              ? { screening_note: bulkScreeningNote.trim() }
              : {}),
          }),
        },
      );
      const updatedPaperIds = new Set(paperIds);
      setPapers((current) => current.map((paper) =>
        updatedPaperIds.has(paper.paper_id)
          ? {
            ...paper,
            screening_status: bulkScreeningStatus,
            screening_exclusion_reason: exclusionReason,
            ...(bulkScreeningStatus === "exclude" && bulkScreeningNote.trim()
              ? { screening_note: bulkScreeningNote.trim() }
              : {}),
          }
          : paper,
      ));
      setSelectedPaperIds(new Set());
      setNotice(`Updated ${result.updated_count} screening decision${result.updated_count === 1 ? "" : "s"}.`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not apply bulk screening decisions.");
    } finally {
      setScreeningBusy(false);
    }
  }

  async function exportScreeningCsv() {
    if (!project || !papers.length || referenceBusy) return;
    setReferenceBusy(true);
    setError("");
    try {
      await downloadFile(
        `/api/projects/${project.project_id}/papers/screening/export`,
        "screening.csv",
      );
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not export screening decisions.");
    } finally {
      setReferenceBusy(false);
    }
  }

  async function saveSystematicReview() {
    if (!project || !systematicReview || !canEditProject || reviewSaveBusy || !reviewDirty) return;
    const projectId = project.project_id;
    setReviewSaveBusy(true);
    setReviewConflict(false);
    setError("");
    setNotice("");
    try {
      const saved = await request<SystematicReview>(
        `/api/projects/${projectId}/papers/review`,
        {
          method: "PUT",
          body: jsonBody({
            review_question: reviewQuestion,
            protocol: reviewProtocol,
            expected_updated_at: systematicReview.updated_at,
          }),
        },
      );
      if (selectedProjectIdRef.current !== projectId) return;
      setSystematicReview(saved);
      setReviewQuestion(saved.review_question);
      setReviewProtocol(saved.protocol);
      setNotice("Review question and protocol saved for this project.");
    } catch (cause) {
      if (selectedProjectIdRef.current !== projectId) return;
      const message = cause instanceof Error ? cause.message : "Could not save the review protocol.";
      setReviewConflict(message.includes("changed in another session"));
      setError(message);
    } finally {
      if (selectedProjectIdRef.current === projectId) setReviewSaveBusy(false);
    }
  }

  async function exportSystematicReview() {
    if (!project || !systematicReview || reviewDirty || referenceBusy) return;
    setReferenceBusy(true);
    setError("");
    try {
      await downloadFile(
        `/api/projects/${project.project_id}/papers/review/export`,
        "systematic-review-report.csv",
      );
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not export the systematic review report.");
    } finally {
      setReferenceBusy(false);
    }
  }

  function openProjectExport() {
    setError("");
    setNotice("");
    setProjectExportError("");
    setIncludeOriginalDocuments(false);
    setIncludeConversations(false);
    setShowProjectExport(true);
  }

  async function exportProjectBundle() {
    if (!project || projectExportBusy) return;
    const projectId = project.project_id;
    setProjectExportBusy(true);
    setProjectExportError("");
    setError("");
    setNotice("");
    const params = new URLSearchParams({
      include_original_documents: String(includeOriginalDocuments),
      include_conversations: String(includeConversations),
    });
    try {
      await downloadFile(
        `/api/projects/${projectId}/export?${params.toString()}`,
        "project-backup.zip",
      );
      if (selectedProjectIdRef.current !== projectId) return;
      setShowProjectExport(false);
      setNotice("Project backup downloaded.");
    } catch (cause) {
      if (selectedProjectIdRef.current !== projectId) return;
      setProjectExportError(cause instanceof Error ? cause.message : "Could not export this project.");
    } finally {
      if (selectedProjectIdRef.current === projectId) setProjectExportBusy(false);
    }
  }

  async function openResearchPacket() {
    if (!project || researchPacketLoading) return;
    const projectId = project.project_id;
    setShowResearchPacket(true);
    setResearchPacketLoading(true);
    setResearchPacketError("");
    setError("");
    setNotice("");
    try {
      const [loadedPapers, loadedNotes, loadedOutputs] = await Promise.all([
        request<Paper[]>(`/api/projects/${projectId}/papers`),
        request<ProjectAnnotation[]>(`/api/projects/${projectId}/annotations`),
        request<ResearchPacketAssistantOutputOption[]>(
          `/api/projects/${projectId}/research-packet/assistant-outputs`,
        ),
      ]);
      if (selectedProjectIdRef.current !== projectId) return;
      setResearchPacketPapers(loadedPapers);
      setResearchPacketNotes(loadedNotes);
      setResearchPacketOutputs(loadedOutputs);
      setSelectedResearchPacketPaperIds(new Set(loadedPapers.map((paper) => paper.paper_id)));
      setSelectedResearchPacketNoteIds(
        new Set(loadedNotes.map((annotation) => annotation.annotation_id)),
      );
      setSelectedResearchPacketOutputIds(
        new Set(loadedOutputs.map((output) => output.message_id)),
      );
    } catch (cause) {
      if (selectedProjectIdRef.current !== projectId) return;
      setResearchPacketError(
        cause instanceof Error ? cause.message : "Could not load research packet options.",
      );
    } finally {
      if (selectedProjectIdRef.current === projectId) setResearchPacketLoading(false);
    }
  }

  async function exportResearchPacket() {
    if (!project || researchPacketBusy) return;
    const projectId = project.project_id;
    const body = {
      paper_ids: [...selectedResearchPacketPaperIds],
      annotation_ids: [...selectedResearchPacketNoteIds],
      assistant_message_ids: [...selectedResearchPacketOutputIds],
    };
    if (
      body.paper_ids.length > 100
      || body.annotation_ids.length > 500
      || body.assistant_message_ids.length > 100
    ) {
      setResearchPacketError(
        "A packet can contain up to 100 papers, 500 notes, and 100 approved responses.",
      );
      return;
    }
    if (!body.paper_ids.length && !body.annotation_ids.length && !body.assistant_message_ids.length) {
      setResearchPacketError("Select at least one paper, note, or approved assistant output.");
      return;
    }
    setResearchPacketBusy(true);
    setResearchPacketError("");
    setError("");
    setNotice("");
    try {
      await downloadFile(
        `/api/projects/${projectId}/research-packet`,
        "research-packet.zip",
        { method: "POST", body: jsonBody(body) },
      );
      if (selectedProjectIdRef.current !== projectId) return;
      setShowResearchPacket(false);
      setNotice("Research packet downloaded.");
    } catch (cause) {
      if (selectedProjectIdRef.current !== projectId) return;
      setResearchPacketError(
        cause instanceof Error ? cause.message : "Could not export this research packet.",
      );
    } finally {
      if (selectedProjectIdRef.current === projectId) setResearchPacketBusy(false);
    }
  }

  function closeSourceSummary() {
    sourceSummaryRequestIdRef.current += 1;
    setSourceSummary(null);
  }

  function copySourceSummaryToNotes() {
    const summary = sourceSummary;
    if (
      !project
      || !canCommentOnProject
      || !summary
      || summary.loading
      || summary.error
      || !summary.summary?.trim()
    ) return;
    const sourceSelection = `${summary.sourceType}.${summary.sourceId}`;
    if (!projectTaskSources.some(
      (source) => `${source.source_type}.${source.source_id}` === sourceSelection,
    )) return;
    if (!setView("notes")) return;
    closeSourceSummary();
    openQuickNoteForSource(sourceSelection, summary.summary);
  }

  async function summarizeProjectSource(
    sourceType: "document" | "paper",
    sourceId: string,
    title: string,
  ) {
    if (!project) return;
    const projectId = project.project_id;
    const requestId = ++sourceSummaryRequestIdRef.current;
    setSourceSummary({
      sourceType,
      sourceId,
      sourceBasis: null,
      title,
      summary: null,
      cached: false,
      loading: true,
      error: "",
    });
    try {
      const result = await request<SourceSummaryResponse>(
        `/api/projects/${projectId}/source-summaries`,
        {
          method: "POST",
          body: jsonBody({ source_type: sourceType, source_id: sourceId }),
        },
      );
      if (sourceSummaryRequestIdRef.current !== requestId
        || selectedProjectIdRef.current !== projectId) return;
      setSourceSummary({
        sourceType,
        sourceId,
        sourceBasis: result.source_basis,
        title: result.title,
        summary: result.summary,
        cached: result.cached,
        loading: false,
        error: "",
      });
    } catch (cause) {
      if (sourceSummaryRequestIdRef.current !== requestId
        || selectedProjectIdRef.current !== projectId) return;
      setSourceSummary({
        sourceType,
        sourceId,
        sourceBasis: null,
        title,
        summary: null,
        cached: false,
        loading: false,
        error: cause instanceof Error ? cause.message : "Could not summarize this source.",
      });
    }
  }

  useEffect(() => {
    if (!processing || !project) return;
    const timer = window.setInterval(() => {
      request<DocumentRecord[]>(`/api/projects/${project.project_id}/documents`)
        .then((loaded) => {
          if (selectedProjectIdRef.current !== project.project_id) return;
          setDocuments(loaded);
          void refreshUsage();
        })
        .catch((cause: unknown) =>
          setError(cause instanceof Error ? cause.message : "Could not refresh document status."),
        );
    }, 2500);
    return () => window.clearInterval(timer);
  }, [processing, project, refreshUsage, request]);

  useEffect(() => {
    if (!token) {
      setUnreadCount(0);
      return;
    }
    const refresh = () => refreshUnreadCount().catch((cause: unknown) =>
      setError((current) => current || (
        cause instanceof Error ? cause.message : "Could not refresh inbox notifications."
      )),
    );
    void refresh();
    const timer = window.setInterval(refresh, 5000);
    return () => window.clearInterval(timer);
  }, [refreshUnreadCount, token]);

  useEffect(() => {
    if (!project || !token) return;
    let active = true;
    const refreshSharedProject = async () => {
      try {
        const [loadedProjects, docs, savedPapers, chats] = await Promise.all([
          request<Project[]>("/api/projects"),
          request<DocumentRecord[]>(`/api/projects/${project.project_id}/documents`),
          request<Paper[]>(`/api/projects/${project.project_id}/papers`),
          request<Conversation[]>(`/api/projects/${project.project_id}/assistant/conversations`),
        ]);
        if (!active || selectedProjectIdRef.current !== project.project_id) return;
        setProjects(loadedProjects);
        const currentProject = loadedProjects.find(
          (item) => item.project_id === project.project_id,
        ) ?? null;
        const nextProject = retainProjectSelection(currentProject, loadedProjects);
        if (nextProject?.project_id !== project.project_id) {
          selectProject(nextProject, user?.user_id ?? null);
        } else {
          setProject(nextProject);
        }
        setDocuments(docs);
        setPapers(savedPapers);
        setConversations(chats);
      } catch (cause) {
        if (!active) return;
        setError((current) => current || (
          cause instanceof Error ? cause.message : "Could not refresh shared project updates."
        ));
      }
    };
    const timer = window.setInterval(() => void refreshSharedProject(), 5000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [project, request, selectProject, token, user?.user_id]);

  useEffect(() => {
    if (!aiUsage) return;
    const delay = Date.parse(aiUsage.resets_at) - Date.now();
    if (delay <= 0) {
      void refreshUsage();
      return;
    }
    const timer = window.setTimeout(() => void refreshUsage(), delay + 1000);
    return () => window.clearTimeout(timer);
  }, [aiUsage?.resets_at, refreshUsage]);

  useEffect(() => {
    if (!documents.length) return;
    setBulkUploads((current) => {
      let changed = false;
      const updated = current.map((item) => {
        if (!item.documentId) return item;
        const document = documents.find((candidate) => candidate.document_id === item.documentId);
        if (!document || (item.status === document.processing_status
          && item.error === document.processing_error)) return item;
        changed = true;
        return {
          ...item,
          status: document.processing_status,
          error: document.processing_error,
        };
      });
      return changed ? updated : current;
    });
  }, [documents]);

  async function handleAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const form = new FormData(event.currentTarget);
    const body: Record<string, string> = {
      email: String(form.get("email") ?? ""),
      password: String(form.get("password") ?? ""),
    };
    if (authMode === "register") {
      body.name = String(form.get("name") ?? "");
      body.username = String(form.get("username") ?? "");
    }
    try {
      const result = await api<LoginResponse>(
        `/api/auth/${authMode === "register" ? "register" : "login"}`,
        { method: "POST", body: jsonBody(body) },
        null,
      );
      setToken(result.access_token);
      setAuthToken(result.access_token);
      setUser(result.user);
      const [loaded, loadedWorkspaces] = await Promise.all([
        api<Project[]>("/api/projects", {}, result.access_token),
        api<TeamWorkspace[]>("/api/team-workspaces", {}, result.access_token),
      ]);
      setProjects(loaded);
      setTeamWorkspaces(loadedWorkspaces);
      const personalProjects = projectsInWorkspace(loaded, null, loadedWorkspaces);
      const initialWorkspaceId = personalProjects.length
        ? null
        : loadedWorkspaces[0]?.team_workspace_id ?? null;
      setSelectedTeamWorkspaceId(initialWorkspaceId);
      const initialProject = projectsInWorkspace(loaded, initialWorkspaceId, loadedWorkspaces)[0] ?? null;
      selectProject(initialProject, result.user.user_id);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Authentication failed.");
    } finally {
      setBusy(false);
    }
  }

  async function createProject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    setBusy(true);
    setError("");
    const form = new FormData(formElement);
    try {
      const created = await request<Project>("/api/projects", {
        method: "POST",
        body: jsonBody({
          project_name: form.get("project_name"),
          description: form.get("description"),
          team_workspace_id: selectedTeamWorkspaceId,
        }),
      });
      setProjects((current) => [created, ...current]);
      selectProject(created, user?.user_id ?? null, "home");
      setShowNewProject(false);
      setNotice("Research project created.");
      formElement.reset();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not create the project.");
    } finally {
      setBusy(false);
    }
  }

  async function updateProject(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!project) return;
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    setBusy(true);
    setError("");
    try {
      const updated = await request<Project>(`/api/projects/${project.project_id}`, {
        method: "PATCH",
        body: jsonBody({
          project_name: form.get("project_name"),
          description: form.get("description"),
        }),
      });
      setProjects((current) => current.map((item) => item.project_id === updated.project_id ? updated : item));
      setProject(updated);
      setShowEditProject(false);
      setNotice("Project details updated.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not update the project.");
    } finally {
      setBusy(false);
    }
  }

  function stageDocumentsForUpload(files: File[]) {
    if (!project || !user || !files.length || uploadingFiles) return;
    const currentFiles = pendingDocumentUpload?.projectId === project.project_id
      && pendingDocumentUpload.userId === user.user_id
      ? pendingDocumentUpload.files
      : [];
    if (currentFiles.length + files.length > MAX_BULK_UPLOAD_COUNT) {
      setError(`Choose no more than ${MAX_BULK_UPLOAD_COUNT} files at once.`);
      return;
    }
    setPendingDocumentUpload({
      projectId: project.project_id,
      userId: user.user_id,
      files: [
        ...currentFiles,
        ...files.map((file) => ({ id: crypto.randomUUID(), file })),
      ],
    });
    setError("");
    setNotice("");
  }

  async function uploadDocuments(files: File[]) {
    if (!project || !files.length || uploadingFiles) return;
    if (files.length > MAX_BULK_UPLOAD_COUNT) {
      setError(`Choose no more than ${MAX_BULK_UPLOAD_COUNT} files at once.`);
      return;
    }
    const queued: UploadQueueItem[] = files.map((file) => ({
      key: crypto.randomUUID(),
      projectId: project.project_id,
      file,
      filename: file.name,
      status: "uploading" as const,
      documentId: null,
      error: null,
    }));
    setBulkUploads((current) => [...current, ...queued].slice(-40));
    setUploadingFiles(true);
    setError("");
    try {
      const form = new FormData();
      files.forEach((file) => form.append("files", file));
      const response = await request<BulkDocumentUploadResponse>(
        `/api/projects/${project.project_id}/documents/bulk`,
        {
          method: "POST",
          body: form,
        },
      );
      const results = queued.map((item, index) => {
        const result = response.results[index];
        return {
          ...item,
          status: result?.document?.processing_status ?? "failed",
          documentId: result?.document?.document_id ?? null,
          error: result?.error ?? result?.document?.processing_error
            ?? (result ? null : "The server did not return an upload result."),
        };
      });
      setBulkUploads((current) => current.map((item) =>
        results.find((result) => result.key === item.key) ?? item));
      const accepted = response.results.filter((result) => result.document).length;
      setNotice(
        `${accepted} of ${files.length} file${files.length === 1 ? "" : "s"} accepted. `
        + "Processing continues on the server after the upload finishes.",
      );
      try {
        await loadProjectData(project);
      } catch (cause) {
        setError(cause instanceof Error
          ? `Files were accepted, but their status could not be refreshed: ${cause.message}`
          : "Files were accepted, but their status could not be refreshed.");
      }
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "Upload failed.";
      setBulkUploads((current) => current.map((item) =>
        queued.some((queuedItem) => queuedItem.key === item.key)
          ? { ...item, status: "failed", error: message }
          : item));
    } finally {
      setUploadingFiles(false);
    }
  }

  function uploadSelectedDocuments() {
    if (
      !project
      || !user
      || !pendingDocumentUpload
      || pendingDocumentUpload.projectId !== project.project_id
      || pendingDocumentUpload.userId !== user.user_id
      || !pendingUploadFiles.length
      || uploadingFiles
    ) return;
    const files = pendingUploadFiles.map((item) => item.file);
    setPendingDocumentUpload(null);
    void uploadDocuments(files);
  }

  function removePendingUploadFile(fileId: string) {
    setPendingDocumentUpload((current) => {
      if (!current) return current;
      const files = current.files.filter((item) => item.id !== fileId);
      return files.length ? { ...current, files } : null;
    });
  }

  async function retryBulkUpload(item: UploadQueueItem) {
    if (!project || item.projectId !== project.project_id || uploadingFiles) return;
    setUploadingFiles(true);
    setBulkUploads((current) => current.map((queued) =>
      queued.key === item.key ? { ...queued, status: "uploading", error: null } : queued));
    try {
      let document: DocumentRecord | null = null;
      let uploadError: string | null = null;
      if (item.documentId) {
        document = await request<DocumentRecord>(
          `/api/documents/${item.documentId}/reprocess`,
          { method: "POST" },
        );
      } else {
        const form = new FormData();
        form.append("files", item.file);
        const response = await request<BulkDocumentUploadResponse>(
          `/api/projects/${project.project_id}/documents/bulk`,
          { method: "POST", body: form },
        );
        document = response.results[0]?.document ?? null;
        uploadError = response.results[0]?.error ?? null;
      }
      if (!document) throw new Error(uploadError ?? "The server did not accept this file.");
      setBulkUploads((current) => current.map((queued) =>
        queued.key === item.key
          ? {
            ...queued,
            status: document?.processing_status ?? "processing",
            documentId: document?.document_id ?? null,
            error: document?.processing_error ?? null,
          }
          : queued));
      try {
        await loadProjectData(project);
      } catch (cause) {
        setError(cause instanceof Error
          ? `Retry was accepted, but status could not be refreshed: ${cause.message}`
          : "Retry was accepted, but status could not be refreshed.");
      }
    } catch (cause) {
      setBulkUploads((current) => current.map((queued) =>
        queued.key === item.key
          ? {
            ...queued,
            status: "failed",
            error: cause instanceof Error ? cause.message : "Retry failed.",
          }
          : queued));
    } finally {
      setUploadingFiles(false);
    }
  }

  async function deleteDocument(document: DocumentRecord) {
    if (
      !project
      || !confirmDestructiveAction(
        "Delete",
        document.filename,
        "This deletes the uploaded file, its extracted text, and its attached notes and highlights from the project.",
      )
    ) return;
    setBusy(true);
    setError("");
    try {
      await request<void>(`/api/documents/${document.document_id}`, { method: "DELETE" });
      await loadProjectData(project);
      setNotice("Document deleted.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not delete the document.");
    } finally {
      setBusy(false);
    }
  }

  async function updateDocumentMetadata(
    documentId: string,
    tags: string[],
    metadata: Record<string, string>,
  ) {
    if (!project) return;
    setError("");
    try {
      const updated = await request<DocumentRecord>(
        `/api/documents/${documentId}/metadata`,
        { method: "PATCH", body: jsonBody({ tags, metadata }) },
      );
      setDocuments((current) => current.map((document) =>
        document.document_id === documentId ? updated : document,
      ));
      setNotice("Document tags and metadata saved.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save document metadata.");
      throw cause;
    }
  }

  async function downloadDocument(document: DocumentRecord) {
    setError("");
    try {
      await downloadFile(`/api/documents/${document.document_id}/download`, document.filename);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not download the document.");
    }
  }

  async function searchDocuments(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!project || documentQuery.trim().length < 2) return;
    setError("");
    try {
      const results = await request<DocumentSearchResult[]>(
        `/api/projects/${project.project_id}/documents/search?q=${encodeURIComponent(documentQuery.trim())}`,
      );
      setDocumentMatches(results);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Document search failed.");
    }
  }

  async function reprocess(documentId: string) {
    setError("");
    try {
      await request<DocumentRecord>(`/api/documents/${documentId}/reprocess`, { method: "POST" });
      if (project) await loadProjectData(project);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not reprocess this document.");
    }
  }

  async function retryAllFailedDocuments() {
    if (!project || retryingFailedDocuments || processingStatusCounts.failed === 0) return;
    setRetryingFailedDocuments(true);
    setError("");
    setNotice("");
    try {
      const result = await request<BulkDocumentReprocessResponse>(
        `/api/projects/${project.project_id}/documents/reprocess-failed`,
        { method: "POST" },
      );
      try {
        await loadProjectData(project);
      } catch (cause) {
        const detail = cause instanceof Error
          ? cause.message
          : "The document statuses could not be refreshed.";
        setError(result.queued_count
          ? `Retry was accepted for ${result.queued_count} failed document${result.queued_count === 1 ? "" : "s"}, but status could not be refreshed: ${detail}`
          : detail);
        return;
      }
      setNotice(result.queued_count
        ? `Retry started for ${result.queued_count} failed document${result.queued_count === 1 ? "" : "s"}.`
        : "No failed documents were waiting for retry.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not retry failed documents.");
    } finally {
      setRetryingFailedDocuments(false);
    }
  }

  function changeScreeningSort(sort: ScreeningSort) {
    setScreeningSort(sort);
    if (!user || !project) return;
    try {
      rememberPaperListSort(
        window.localStorage,
        user.user_id,
        project.project_id,
        sort,
      );
    } catch (cause) {
      setError((current) => current || (
        cause instanceof Error
          ? cause.message
          : "Could not save the paper-list sort in this browser."
      ));
    }
  }

  async function runPaperSearch(queryText: string, searchProvider: string, limit = 10) {
    if (!project || queryText.trim().length < 2 || busy) return;
    setBusy(true);
    setError("");
    try {
      const result = await request<SearchResult>(
        `/api/projects/${project.project_id}/papers/search?q=${encodeURIComponent(queryText.trim())}&provider=${searchProvider}&limit=${limit}`,
      );
      setSearchResults(result);
      setSearchHistory((current) => [
        {
          query_id: result.query_id,
          query_text: result.query,
          api_provider: result.provider,
          searched_at: result.searched_at,
          search_filters: result.filters,
          result_count: result.result_count,
        },
        ...current.filter((record) => record.query_id !== result.query_id),
      ].slice(0, 20));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Academic search failed.");
    } finally {
      setBusy(false);
    }
  }

  async function searchPapers(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await runPaperSearch(searchText, provider);
  }

  async function rerunSearchHistory(record: SearchQueryHistoryRecord) {
    if (busy) return;
    const search = literatureSearchRequest(record);
    setSearchText(search.query);
    setProvider(search.provider);
    await runPaperSearch(search.query, search.provider, search.limit);
  }

  async function savePaperSearch(result: SearchResult) {
    if (!project || savedSearchBusy) return;
    setSavedSearchBusy(true);
    setError("");
    try {
      const saved = await request<SavedPaperSearch>(
        `/api/projects/${project.project_id}/papers/saved-searches`,
        {
          method: "POST",
          body: jsonBody({ query_id: result.query_id, alert_enabled: saveSearchAlerts }),
        },
      );
      setSavedPaperSearches((current) => [
        saved,
        ...current.filter((item) => item.saved_search_id !== saved.saved_search_id),
      ]);
      setNotice("Search saved for this project.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save this search.");
    } finally {
      setSavedSearchBusy(false);
    }
  }

  async function rerunSavedPaperSearch(saved: SavedPaperSearch) {
    if (!project || busy) return;
    setSearchText(saved.query_text);
    setProvider(saved.api_provider);
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await request<SavedPaperSearchRun>(
        `/api/projects/${project.project_id}/papers/saved-searches/${saved.saved_search_id}/run`,
        { method: "POST" },
      );
      setSearchResults(result);
      setSearchHistory((current) => [
        {
          query_id: result.query_id,
          query_text: result.query,
          api_provider: result.provider,
          searched_at: result.searched_at,
          search_filters: result.filters,
          result_count: result.result_count,
        },
        ...current.filter((record) => record.query_id !== result.query_id),
      ].slice(0, 20));
      if (result.new_result_count > 0) {
        setNotice(`Found ${result.new_result_count} new result${result.new_result_count === 1 ? "" : "s"}.`);
      } else {
        setNotice("Search rerun; no new results were found.");
      }
      setSavedPaperSearches((current) => current.map((item) =>
        item.saved_search_id === saved.saved_search_id
          ? {
            ...item,
            last_checked_at: result.searched_at,
            last_new_result_count: result.new_result_count,
          }
          : item,
      ));
      if (result.new_result_count > 0 && saved.alert_enabled) {
        try {
          await refreshUnreadCount();
        } catch (cause) {
          setError(cause instanceof Error
            ? cause.message
            : "Could not refresh the inbox count.");
        }
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not rerun this saved search.");
    } finally {
      setBusy(false);
    }
  }

  async function setSavedSearchAlerts(saved: SavedPaperSearch, alertEnabled: boolean) {
    if (!project || savedSearchBusy) return;
    setSavedSearchBusy(true);
    setError("");
    try {
      const updated = await request<SavedPaperSearch>(
        `/api/projects/${project.project_id}/papers/saved-searches/${saved.saved_search_id}`,
        { method: "PATCH", body: jsonBody({ alert_enabled: alertEnabled }) },
      );
      setSavedPaperSearches((current) => current.map((item) =>
        item.saved_search_id === updated.saved_search_id ? updated : item,
      ));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not update saved search alerts.");
    } finally {
      setSavedSearchBusy(false);
    }
  }

  async function removeSavedPaperSearch(saved: SavedPaperSearch) {
    if (
      !project
      || savedSearchBusy
      || !confirmDestructiveAction(
        "Remove",
        saved.query_text,
        "This removes the saved search and its alert from this project.",
      )
    ) return;
    setSavedSearchBusy(true);
    setError("");
    try {
      await request<void>(
        `/api/projects/${project.project_id}/papers/saved-searches/${saved.saved_search_id}`,
        { method: "DELETE" },
      );
      setSavedPaperSearches((current) =>
        current.filter((item) => item.saved_search_id !== saved.saved_search_id),
      );
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not remove this saved search.");
    } finally {
      setSavedSearchBusy(false);
    }
  }

  async function importReferences(file: File) {
    if (!project || referenceBusy) return;
    setReferenceBusy(true);
    setError("");
    setNotice("");
    try {
      const form = new FormData();
      form.append("file", file);
      const result = await request<PaperImportResponse>(
        `/api/projects/${project.project_id}/papers/import`,
        { method: "POST", body: form },
      );
      setNotice(
        `Added ${result.added_count} reference${result.added_count === 1 ? "" : "s"}; `
        + `skipped ${result.duplicate_count} DOI duplicate${result.duplicate_count === 1 ? "" : "s"}.`,
      );
      try {
        await loadProjectData(project);
      } catch (cause) {
        setError(cause instanceof Error
          ? `References were imported, but the project list could not be refreshed: ${cause.message}`
          : "References were imported, but the project list could not be refreshed.");
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not import references.");
    } finally {
      setReferenceBusy(false);
    }
  }

  async function exportReferences(format: "ris" | "bibtex") {
    if (!project || !papers.length || referenceBusy) return;
    setReferenceBusy(true);
    setError("");
    try {
      await downloadFile(
        `/api/projects/${project.project_id}/papers/export?format=${format}`,
        format === "ris" ? "references.ris" : "references.bib",
      );
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not export references.");
    } finally {
      setReferenceBusy(false);
    }
  }

  async function exportSelectedReferences(format: "ris" | "bibtex") {
    const selectedPapers = papers.filter((paper) => selectedPaperIds.has(paper.paper_id));
    if (!project || projectDataLoadedId !== project.project_id || !selectedPapers.length || referenceBusy) {
      return;
    }
    setReferenceBusy(true);
    setError("");
    try {
      await downloadFile(
        `/api/projects/${project.project_id}/papers/export-selected`,
        format === "ris" ? "selected-references.ris" : "selected-references.bib",
        {
          method: "POST",
          body: jsonBody({
            paper_ids: selectedPapers.map((paper) => paper.paper_id),
            format,
          }),
        },
      );
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not export selected references.");
    } finally {
      setReferenceBusy(false);
    }
  }

  async function exportResearchBrief(message: Message) {
    if (!project || !conversation || briefExportingMessageId) return;
    setBriefExportingMessageId(message.message_id);
    setError("");
    setNotice("");
    try {
      await downloadFile(
        `/api/projects/${project.project_id}/assistant/conversations/${conversation.conversation_id}/brief?message_id=${encodeURIComponent(message.message_id)}`,
        "research-brief.docx",
      );
      setNotice("Cited research brief downloaded as a Word document.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not export the research brief.");
    } finally {
      setBriefExportingMessageId(null);
    }
  }

  async function savePaper(paper: Paper) {
    if (!project) return;
    setError("");
    try {
      await request<void>(`/api/projects/${project.project_id}/papers/${paper.paper_id}/save`, {
        method: "POST",
      });
      await loadProjectData(project);
      setSearchResults((current) =>
        current
          ? {
              ...current,
              results: current.results.map((result) =>
                result.paper_id === paper.paper_id ? { ...result, saved: true } : result,
              ),
            }
          : current,
      );
      setNotice("Paper saved to this project.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save this paper.");
    }
  }

  function reviewPaperBeforeSave(paper: Paper) {
    if (!project || !canEditProject) return;
    const matches = findPaperSimilarityMatches(paper, papers);
    if (matches.length) {
      setPendingPaperSave({ projectId: project.project_id, paper, matches });
      return;
    }
    void savePaper(paper);
  }

  function confirmPaperSave() {
    const pending = pendingPaperSave;
    setPendingPaperSave(null);
    if (!pending || project?.project_id !== pending.projectId) return;
    void savePaper(pending.paper);
  }

  async function unsavePaper(paper: Paper) {
    if (
      !project
      || !confirmDestructiveAction(
        "Remove",
        paper.title,
        "This removes the paper from this project and any collections that include it.",
      )
    ) return;
    setError("");
    try {
      await request<void>(`/api/projects/${project.project_id}/papers/${paper.paper_id}/save`, {
        method: "DELETE",
      });
      await loadProjectData(project);
      setNotice("Paper removed from this project.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not remove this paper.");
    }
  }

  async function importPaperFullText(paper: Paper) {
    if (!project) return;
    setError("");
    setNotice("");
    setBusy(true);
    try {
      const document = await request<DocumentRecord>(
        `/api/projects/${project.project_id}/papers/${paper.paper_id}/full-text`,
        { method: "POST" },
      );
      await loadProjectData(project);
      openDocumentEvidence(document.document_id);
      if (document.processing_status === "needs_api_key") {
        setNotice("Full text was extracted. Add an OpenAI API key to make it available to AI queries.");
      } else if (document.processing_status === "ready") {
        setNotice("Full text is ready to read and query.");
      } else {
        setNotice("Open-access PDF added. Text extraction is running; it will be available to query when processing finishes.");
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not import the paper's full text.");
    } finally {
      setBusy(false);
    }
  }

  async function updatePaperScreening(
    paper: Paper,
    screeningStatus: Paper["screening_status"],
    screeningNote: string,
    exclusionReason: ScreeningExclusionReason | null,
    action: "save" | "undo" = "save",
  ): Promise<boolean> {
    if (!project) return false;
    setError("");
    try {
      const updated = await request<{
        screening_status: Paper["screening_status"];
        screening_note: string;
        exclusion_reason: ScreeningExclusionReason | null;
      }>(
        `/api/projects/${project.project_id}/papers/${paper.paper_id}/screening`,
        {
          method: "PATCH",
          body: jsonBody({
            screening_status: screeningStatus,
            screening_note: screeningNote,
            exclusion_reason: exclusionReason,
          }),
        },
      );
      setPapers((current) => current.map((item) =>
        item.paper_id === paper.paper_id
          ? {
            ...item,
            screening_status: updated.screening_status,
            screening_note: updated.screening_note,
            screening_exclusion_reason: updated.exclusion_reason,
          }
          : item,
      ));
      setNotice(action === "undo" ? "Previous screening decision restored." : "Screening decision saved.");
      return true;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save this screening decision.");
      return false;
    }
  }

  async function updateReviewerScreeningDecision(
    paper: Paper,
    screeningStatus: PaperScreeningDecision["screening_status"],
    exclusionReason: ScreeningExclusionReason | null,
    screeningNote: string,
  ): Promise<PaperScreeningDecision> {
    if (!project || !user) throw new Error("Sign in to save a reviewer decision.");
    setError("");
    try {
      const updated = await request<PaperScreeningDecision>(
        `/api/projects/${project.project_id}/papers/${paper.paper_id}/screening/decision`,
        {
          method: "PATCH",
          body: jsonBody({
            screening_status: screeningStatus,
            exclusion_reason: exclusionReason,
            screening_note: screeningNote,
          }),
        },
      );
      setPapers((current) => current.map((item) => {
        if (item.paper_id !== paper.paper_id) return item;
        const decisions = [
          ...item.screening_decisions.filter((decision) => decision.user_id !== updated.user_id),
          updated,
        ].sort((left, right) => right.updated_at.localeCompare(left.updated_at));
        return {
          ...item,
          screening_decisions: decisions,
          screening_disagreement: hasScreeningDisagreement(decisions),
        };
      }));
      setNotice("Your reviewer decision was saved.");
      return updated;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save your reviewer decision.");
      throw cause;
    }
  }

  async function updatePaperScreeningAssignments(
    paper: Paper,
    userIds: string[],
  ): Promise<PaperScreeningAssignment[]> {
    if (!project) throw new Error("Select a project to assign reviewers.");
    setError("");
    try {
      const updated = await request<PaperScreeningAssignment[]>(
        `/api/projects/${project.project_id}/papers/${paper.paper_id}/screening/assignments`,
        {
          method: "PUT",
          body: jsonBody({ user_ids: userIds }),
        },
      );
      setPapers((current) => current.map((item) =>
        item.paper_id === paper.paper_id
          ? { ...item, screening_assignments: updated }
          : item,
      ));
      setNotice("Review assignments saved.");
      return updated;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save review assignments.");
      throw cause;
    }
  }

  async function updatePaperMetadata(
    paper: Paper,
    tags: string[],
    metadata: Record<string, string>,
  ) {
    if (!project) return;
    setError("");
    try {
      const updated = await request<Pick<Paper, "tags" | "metadata">>(
        `/api/projects/${project.project_id}/papers/${paper.paper_id}/metadata`,
        { method: "PATCH", body: jsonBody({ tags, metadata }) },
      );
      setPapers((current) => current.map((item) =>
        item.paper_id === paper.paper_id ? { ...item, ...updated } : item,
      ));
      setNotice("Paper tags and metadata saved.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save paper metadata.");
      throw cause;
    }
  }

  async function updatePaperPin(paper: Paper, isPinned: boolean): Promise<void> {
    if (!project || !canEditProject) {
      throw new Error("Editor access is required to pin project papers.");
    }
    const projectId = project.project_id;
    const updated = await request<Pick<Paper, "is_pinned">>(
      `/api/projects/${projectId}/papers/${paper.paper_id}/pin`,
      { method: "PATCH", body: jsonBody({ is_pinned: isPinned }) },
    );
    if (selectedProjectIdRef.current !== projectId) return;
    setPapers((current) => current.map((item) =>
      item.paper_id === paper.paper_id ? { ...item, ...updated } : item,
    ));
    setNotice(updated.is_pinned ? "Paper pinned to the top of this project." : "Paper unpinned.");
  }

  async function savePaperStudyExtraction(
    paperId: string,
    values: StudyExtractionValues,
    expectedUpdatedAt: string | null,
  ): Promise<PaperStudyExtraction> {
    if (!project || !canEditProject) {
      throw new Error("Editor access is required to save study extractions.");
    }
    const projectId = project.project_id;
    const saved = await request<PaperStudyExtraction>(
      `/api/projects/${projectId}/papers/${paperId}/extraction`,
      {
        method: "PUT",
        body: jsonBody({ ...values, expected_updated_at: expectedUpdatedAt }),
      },
    );
    if (selectedProjectIdRef.current === projectId) {
      setPapers((current) => current.map((paper) =>
        paper.paper_id === paperId ? { ...paper, study_extraction: saved } : paper,
      ));
      setNotice("Study extraction saved.");
    }
    return saved;
  }

  async function openConversation(item: Conversation) {
    if (!project) return;
    const projectId = project.project_id;
    const requestId = ++assistantConversationRequestIdRef.current;
    setError("");
    setRenamingConversationId(null);
    setOpeningConversationId(item.conversation_id);
    if (conversation?.conversation_id !== item.conversation_id) {
      setConversation(item);
      setDraft(null);
      setDraftSavedLocally(false);
    }
    try {
      const loaded = await request<Conversation>(
        `/api/projects/${projectId}/assistant/conversations/${item.conversation_id}`,
      );
      if (
        requestId !== assistantConversationRequestIdRef.current
        || selectedProjectIdRef.current !== projectId
      ) return;
      setConversation(loaded);
    } catch (cause) {
      if (
        requestId === assistantConversationRequestIdRef.current
        && selectedProjectIdRef.current === projectId
      ) {
        setError(cause instanceof Error ? cause.message : "Could not open this conversation.");
      }
    } finally {
      if (requestId === assistantConversationRequestIdRef.current) {
        setOpeningConversationId(null);
      }
    }
  }

  function beginRenameConversation(item: Conversation) {
    setRenamingConversationId(item.conversation_id);
    setConversationTitleDraft(item.title);
    setError("");
    setNotice("");
  }

  function cancelRenameConversation() {
    setRenamingConversationId(null);
    setConversationTitleDraft("");
  }

  async function renameConversation(event: FormEvent<HTMLFormElement>, item: Conversation) {
    event.preventDefault();
    if (!project || conversationRenameBusy) return;
    const projectId = project.project_id;
    const title = conversationTitleDraft.trim();
    if (!title) {
      setError("Enter a conversation title.");
      return;
    }
    if (Array.from(title).length > 200) {
      setError("Conversation titles must be 200 characters or fewer.");
      return;
    }

    setConversationRenameBusy(true);
    setError("");
    setNotice("");
    try {
      const saved = await request<Conversation>(
        `/api/projects/${projectId}/assistant/conversations/${item.conversation_id}`,
        { method: "PATCH", body: jsonBody({ title }) },
      );
      if (selectedProjectIdRef.current !== projectId) return;
      setConversations((current) => current
        .map((candidate) => candidate.conversation_id === saved.conversation_id
          ? { ...candidate, title: saved.title, updated_at: saved.updated_at }
          : candidate)
        .sort((left, right) => Date.parse(right.updated_at) - Date.parse(left.updated_at)));
      setConversation((current) => current?.conversation_id === saved.conversation_id
        ? { ...current, title: saved.title, updated_at: saved.updated_at }
        : current);
      cancelRenameConversation();
      setNotice("Conversation renamed.");
    } catch (cause) {
      if (selectedProjectIdRef.current === projectId) {
        setError(cause instanceof Error ? cause.message : "Could not rename this conversation.");
      }
    } finally {
      setConversationRenameBusy(false);
    }
  }

  function storeAssistantDraft(
    userId: string,
    projectId: string,
    conversationId: string | null,
    stored: StoredAssistantDraft,
  ): boolean {
    try {
      rememberAssistantDraft(
        window.localStorage,
        userId,
        projectId,
        conversationId,
        stored,
      );
      return true;
    } catch (cause) {
      let cleanupWarning = "";
      try {
        forgetAssistantDraft(window.localStorage, userId, projectId, conversationId);
      } catch (cleanupCause) {
        cleanupWarning = cleanupCause instanceof Error
          ? ` An older saved draft could not be removed: ${cleanupCause.message}`
          : " An older saved draft may reappear.";
      }
      const detail = cause instanceof Error ? ` ${cause.message}` : "";
      setError(
        `Could not save this assistant draft in this browser. It will be lost if you leave this page.${cleanupWarning}${detail}`,
      );
      return false;
    }
  }

  function clearStoredAssistantDraft(
    userId: string,
    projectId: string,
    conversationId: string | null,
  ): boolean {
    try {
      forgetAssistantDraft(window.localStorage, userId, projectId, conversationId);
      return true;
    } catch (cause) {
      setError((current) => current || (
        cause instanceof Error
          ? `Could not remove the saved assistant draft from this browser. It may reappear when you return. ${cause.message}`
          : "Could not remove the saved assistant draft from this browser. It may reappear when you return."
      ));
      return false;
    }
  }

  function discardCurrentAssistantDraft() {
    if (user && project) {
      clearStoredAssistantDraft(
        user.user_id,
        project.project_id,
        conversation?.conversation_id ?? null,
      );
    }
    setDraft(null);
    setDraftSavedLocally(false);
  }

  function isActiveAssistantContext(
    userId: string,
    projectId: string,
    conversationId: string | null,
  ): boolean {
    return activeAssistantUserIdRef.current === userId
      && selectedProjectIdRef.current === projectId
      && activeAssistantConversationIdRef.current === conversationId;
  }

  async function askQuestion(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!project || !user || question.trim().length < 3 || aiUsage?.assistant_prompts_remaining === 0) return;
    if (assistantSources && !assistantSources.document_ids.length && !assistantSources.paper_ids.length) {
      setError("Select at least one source for this question.");
      return;
    }
    const projectId = project.project_id;
    const conversationId = conversation?.conversation_id ?? null;
    const userId = user.user_id;
    const mode = askMode;
    const submittedQuestion = question.trim();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const generated = await request<Draft>(`/api/projects/${projectId}/assistant/draft`, {
        method: "POST",
        body: jsonBody({
          question: submittedQuestion,
          mode,
          conversation_id: conversationId,
          source_selection: assistantSources,
        }),
      });
      const savedLocally = storeAssistantDraft(
        userId,
        projectId,
        conversationId,
        { draft: generated, question: submittedQuestion, mode },
      );
      if (!isActiveAssistantContext(userId, projectId, conversationId)) return;
      setDraft(generated);
      setDraftSavedLocally(savedLocally);
      setDraftQuestion(submittedQuestion);
      setDraftMode(mode);
    } catch (cause) {
      if (isActiveAssistantContext(userId, projectId, conversationId)) {
        setError(cause instanceof Error ? cause.message : "Could not generate an answer.");
      }
    } finally {
      setBusy(false);
      void refreshUsage();
    }
  }

  async function retryDraft() {
    if (!project || !draft || busy) return;
    const projectId = project.project_id;
    const conversationId = conversation?.conversation_id ?? null;
    const userId = user?.user_id;
    const previousDraft = draft;
    const previousQuestion = draftQuestion;
    const previousMode = draftMode;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const retried = await request<Draft>(
        `/api/projects/${projectId}/assistant/draft/retry`,
        { method: "POST", body: jsonBody({ approval_token: previousDraft.approval_token }) },
      );
      const savedLocally = userId
        ? storeAssistantDraft(
          userId,
          projectId,
          conversationId,
          { draft: retried, question: previousQuestion, mode: previousMode },
        )
        : false;
      if (!userId || !isActiveAssistantContext(userId, projectId, conversationId)) return;
      setDraft(retried);
      setDraftSavedLocally(savedLocally);
      setDraftQuestion(previousQuestion);
      setDraftMode(previousMode);
      setQuestion(previousQuestion);
      setAskMode(previousMode);
      setNotice("Another answer was generated using the same sources. Review it before saving.");
    } catch (cause) {
      if (userId && isActiveAssistantContext(userId, projectId, conversationId)) {
        setError(cause instanceof Error ? cause.message : "Could not retry this answer.");
      }
    } finally {
      setBusy(false);
      void refreshUsage();
    }
  }

  async function approveDraft() {
    if (!project || !user || !draft) return;
    const projectId = project.project_id;
    const conversationId = conversation?.conversation_id ?? null;
    const userId = user.user_id;
    const approvalToken = draft.approval_token;
    setBusy(true);
    setError("");
    try {
      const saved = await request<Conversation>(
        `/api/projects/${projectId}/assistant/approve`,
        { method: "POST", body: jsonBody({ approval_token: approvalToken }) },
      );
      const localDraftRemoved = clearStoredAssistantDraft(userId, projectId, conversationId);
      if (isActiveAssistantContext(userId, projectId, conversationId)) {
        setConversation(saved);
        setDraft(null);
        setDraftSavedLocally(false);
        setQuestion("");
      }
      await loadProjectData(project);
      setNotice(localDraftRemoved
        ? "Answer and conversation saved after your approval."
        : "Answer saved, but its local draft could not be removed from this browser.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not approve this answer.");
    } finally {
      setBusy(false);
    }
  }

  async function deleteProject() {
    if (
      !project
      || !confirmDestructiveAction(
        "Delete",
        project.project_name,
        "This permanently deletes all data in the project.",
      )
    ) return;
    if (!confirmUnsavedEditorLeave(editorHasUnsavedChangesRef.current)) return;
    setBusy(true);
    setError("");
    try {
      await request<void>(`/api/projects/${project.project_id}`, { method: "DELETE" });
      const remaining = projects.filter((item) => item.project_id !== project.project_id);
      setProjects(remaining);
      selectProject(
        projectsInWorkspace(remaining, selectedTeamWorkspaceId, teamWorkspaces)[0] ?? null,
        user?.user_id ?? null,
        undefined,
        true,
      );
      setConversation(null);
      setDraft(null);
      setDraftSavedLocally(false);
      setNotice("Project deleted.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not delete the project.");
    } finally {
      setBusy(false);
    }
  }

  function signOut() {
    if (!selectProject(null, null)) return;
    setToken(null);
    setAuthToken(null);
    setUser(null);
    setPendingDocumentUpload(null);
    setCrossProjectSearchQuery("");
    setProjects([]);
    setTeamWorkspaces([]);
    setSelectedTeamWorkspaceId(null);
    setConversation(null);
    setDraft(null);
    setDraftSavedLocally(false);
    setError("");
  }

  function switchTeamWorkspace(workspaceId: string | null) {
    const nextProject = retainProjectSelection(
      project,
      projectsInWorkspace(projects, workspaceId, teamWorkspaces),
    );
    if (!selectProject(nextProject, user?.user_id ?? null)) return;
    setSelectedTeamWorkspaceId(workspaceId);
    setProjectSearch("");
    if (nextProject?.project_id !== project?.project_id || conversation) {
      assistantConversationRequestIdRef.current += 1;
      setDraft(null);
      setDraftSavedLocally(false);
    }
    setConversation(null);
  }

  const visibleProjects = useMemo(
    () => projectsInWorkspace(projects, selectedTeamWorkspaceId, teamWorkspaces),
    [projects, selectedTeamWorkspaceId, teamWorkspaces],
  );
  const filteredProjects = useMemo(
    () => filterProjectsByName(visibleProjects, projectSearch),
    [visibleProjects, projectSearch],
  );
  const quickAccessState = quickAccess.userId === user?.user_id
    ? quickAccess.state
    : EMPTY_QUICK_ACCESS;
  const accessibleProjectIds = new Set(projects.map((item) => item.project_id));
  const pinnedQuickAccessSources = quickAccessState.pinned.filter(
    (source) => accessibleProjectIds.has(source.project_id),
  );
  const pinnedQuickAccessKeys = new Set(pinnedQuickAccessSources.map(
    (source) => `${source.project_id}:${source.source_type}:${source.source_id}`,
  ));
  const recentQuickAccessSources = quickAccessState.recent.filter(
    (source) => accessibleProjectIds.has(source.project_id)
      && !pinnedQuickAccessKeys.has(
        `${source.project_id}:${source.source_type}:${source.source_id}`,
      ),
  );
  const quickAccessErrorText = quickAccessError.userId === user?.user_id
    ? quickAccessError.message
    : "";
  const channelWorkspaceId = selectedTeamWorkspaceId ?? project?.team_workspace_id ?? null;
  const channelWorkspace = teamWorkspaces.find(
    (item) => item.team_workspace_id === channelWorkspaceId,
  );
  const canCreateTeamChannel = Boolean(channelWorkspace);

  if (!token || !user) {
    return (
      <main className="auth-page">
        <section className="auth-card">
          <div className="brand-mark"><BookOpen size={22} /></div>
          <p className="eyebrow">YOUR RESEARCH, IN ONE PLACE</p>
          <h1>{authMode === "login" ? "Welcome back." : "Start a research space."}</h1>
          <p className="muted">
            Organize documents, discover literature, and ask questions grounded in your sources.
          </p>
          {error && <Notice kind="error" text={error} />}
          <form onSubmit={handleAuth} className="stack-form">
            {authMode === "register" && (
              <>
                <label>
                  Name
                  <input name="name" autoComplete="name" required maxLength={120} />
                </label>
                <label>
                  Username <span className="field-note">3–32 letters, numbers, dots, underscores, or hyphens</span>
                  <input name="username" autoComplete="username" required minLength={3} maxLength={32} pattern="([A-Za-z0-9._]|-)+" />
                </label>
              </>
            )}
            <label>
              Email
              <input name="email" type="email" autoComplete="email" required />
            </label>
            <label>
              Password <span className="field-note">{authMode === "register" && "12+ characters; avoid common passwords"}</span>
              <input
                name="password"
                type="password"
                autoComplete={authMode === "login" ? "current-password" : "new-password"}
                minLength={authMode === "register" ? 12 : 1}
                required
              />
            </label>
            <button className="button primary wide" disabled={busy}>
              {busy ? <LoaderCircle className="spin" size={17} /> : null}
              {authMode === "login" ? "Sign in" : "Create account"}
            </button>
          </form>
          <button
            className="text-button centered"
            onClick={() => {
              setAuthMode(authMode === "login" ? "register" : "login");
              setError("");
            }}
          >
            {authMode === "login" ? "New here? Create an account" : "Already have an account? Sign in"}
          </button>
          <a className="text-button centered" href={`${window.location.pathname}?portal=admin`}>
            Administrator sign in
          </a>
          <p className="tiny-note">Your research workspace is private to your account.</p>
        </section>
      </main>
    );
  }

  return (
    <div className="app-shell">
      {project && canEditProject && (
        <input
          ref={uploadInputRef}
          hidden
          name="files"
          type="file"
          accept=".pdf,.docx,.txt,.md"
          multiple
          disabled={uploadingFiles}
          aria-label="Upload project documents"
          onChange={(event) => {
            const files = Array.from(event.currentTarget.files ?? []);
            if (files.length) stageDocumentsForUpload(files);
            event.currentTarget.value = "";
          }}
        />
      )}
      <aside id="app-navigation" className={`sidebar ${mobileNavigationOpen ? "mobile-open" : ""}`}>
        <button
          type="button"
          className="icon-button mobile-nav-close"
          aria-label="Close navigation"
          onClick={() => setMobileNavigationOpen(false)}
        >
          <X size={18} />
        </button>
        <div className="sidebar-scroll">
        <a className="brand" href="#" aria-label="Fieldnotes home">
          <span className="brand-mark"><BookOpen size={19} /></span>
          <span>fieldnotes<span className="brand-dot">.</span></span>
        </a>
        <div className="sidebar-label">WORKSPACE</div>
        <button className="new-project-button" onClick={() => {
          setShowNewProject(true);
          setMobileNavigationOpen(false);
        }}>
          <FolderPlus size={16} /> New {selectedTeamWorkspaceId ? "team project" : "project"} <Plus size={15} className="push-right" />
        </button>
        <div className="sidebar-team-heading">
          <span className="sidebar-label">WORKSPACES</span>
          <button
            className="workspace-manage-button"
            title="Manage workspaces"
            onClick={() => {
              setShowTeamWorkspaces(true);
              setMobileNavigationOpen(false);
            }}
          >
            <Settings size={13} /> Manage
          </button>
        </div>
        <nav className="team-workspace-list" aria-label="Team workspaces">
          <button
            className={`team-workspace-link ${selectedTeamWorkspaceId === null ? "selected" : ""}`}
            aria-current={selectedTeamWorkspaceId === null ? "page" : undefined}
            onClick={() => {
              switchTeamWorkspace(null);
              setMobileNavigationOpen(false);
            }}
            type="button"
          >
            <Users size={14} /><span>Personal &amp; shared</span>
          </button>
          {teamWorkspaces.map((workspace) => (
            <button
              className={`team-workspace-link ${selectedTeamWorkspaceId === workspace.team_workspace_id ? "selected" : ""}`}
              key={workspace.team_workspace_id}
              aria-current={selectedTeamWorkspaceId === workspace.team_workspace_id ? "page" : undefined}
              onClick={() => {
                switchTeamWorkspace(workspace.team_workspace_id);
                setMobileNavigationOpen(false);
              }}
              type="button"
            >
              <Users size={14} /><span>{workspace.name}</span>
            </button>
          ))}
        </nav>
        <button
          className={`project-link global-search-link${view === "search" ? " selected" : ""}`}
          type="button"
          aria-current={view === "search" ? "page" : undefined}
          aria-keyshortcuts="Control+K Meta+K"
          title="Search all projects (Ctrl/Cmd+K)"
          onClick={() => {
            setView("search");
            setMobileNavigationOpen(false);
          }}
        >
          <Search size={15} /><span className="project-link-name">Search all projects</span>
        </button>
        <div className="sidebar-project-heading">
          <span className="sidebar-label">PROJECTS</span>
          <span className="project-count">{filteredProjects.length}</span>
        </div>
        <div className="project-search">
          <Search size={15} aria-hidden="true" />
          <input
            type="search"
            aria-label="Search projects"
            aria-controls="research-project-list"
            placeholder="Find a project..."
            value={projectSearch}
            onChange={(event) => setProjectSearch(event.currentTarget.value)}
          />
          {projectSearch && (
            <button
              type="button"
              className="project-search-clear"
              aria-label="Clear project search"
              onClick={() => setProjectSearch("")}
            >
              <X size={14} />
            </button>
          )}
        </div>
        <nav id="research-project-list" className="project-list" aria-label="Research projects">
          {filteredProjects.map((item) => (
            <button
              className={`project-link ${project?.project_id === item.project_id ? "selected" : ""}`}
              key={item.project_id}
              aria-current={project?.project_id === item.project_id ? "page" : undefined}
              onClick={() => {
                const memberWorkspace = teamWorkspaces.find(
                  (workspace) => workspace.team_workspace_id === item.team_workspace_id,
                );
                if (!selectProject(item, user?.user_id ?? null)) return;
                setSelectedTeamWorkspaceId(memberWorkspace ? memberWorkspace.team_workspace_id : null);
                if (item.project_id !== project?.project_id || conversation) {
                  assistantConversationRequestIdRef.current += 1;
                  setDraft(null);
                  setDraftSavedLocally(false);
                }
                setConversation(null);
                setNotice("");
                setProjectSearch("");
                setMobileNavigationOpen(false);
              }}
            >
              <span className="project-bullet" />
              <span className="project-link-name">{item.project_name}</span>
            </button>
          ))}
          {!visibleProjects.length && <p className="sidebar-empty">No projects here yet.</p>}
          {visibleProjects.length > 0 && filteredProjects.length === 0 && (
            <div className="project-search-empty">
              <p>No projects match “{projectSearch.trim()}”.</p>
              <button type="button" onClick={() => setProjectSearch("")}>Clear search</button>
            </div>
          )}
        </nav>
        <section className="sidebar-quick-access" aria-label="Quick access">
          <div className="sidebar-project-heading">
            <span className="sidebar-label">QUICK ACCESS</span>
          </div>
          {quickAccessErrorText && (
            <p className="sidebar-quick-access-error" role="alert">{quickAccessErrorText}</p>
          )}
          {pinnedQuickAccessSources.length > 0 && (
            <>
              <p className="quick-access-group-label">PINNED</p>
              <QuickAccessSourceList
                label="Pinned sources"
                sources={pinnedQuickAccessSources}
                pinned
                projects={projects}
                onOpen={openQuickAccessSource}
                onTogglePin={toggleQuickAccessSourcePin}
              />
            </>
          )}
          {recentQuickAccessSources.length > 0 && (
            <>
              <p className="quick-access-group-label">RECENT</p>
              <QuickAccessSourceList
                label="Recently viewed sources"
                sources={recentQuickAccessSources}
                pinned={false}
                projects={projects}
                onOpen={openQuickAccessSource}
                onTogglePin={toggleQuickAccessSourcePin}
              />
            </>
          )}
          {!quickAccessErrorText
            && pinnedQuickAccessSources.length === 0
            && recentQuickAccessSources.length === 0
            && <p className="sidebar-empty quick-access-empty">Viewed sources appear here.</p>}
        </section>
        </div>
        <div className="account-card">
          <button
            className="account-open"
            aria-label="Open account settings"
            title="Account settings"
            onClick={() => {
              setShowAccountSettings(true);
              void refreshUsage();
              setMobileNavigationOpen(false);
            }}
          >
            <span className="avatar">
              {user.profile_picture
                ? <img src={user.profile_picture} alt="" />
                : user.name.slice(0, 1).toUpperCase()}
            </span>
            <span className="account-name">
              <strong>{user.name}</strong>
              <small>@{user.username}</small>
            </span>
            <Settings size={15} aria-hidden="true" />
          </button>
          <button className="icon-button logout" title="Sign out" aria-label="Sign out" onClick={signOut}>
            <LogOut size={16} /><span>Sign out</span>
          </button>
        </div>
      </aside>

      {mobileNavigationOpen && (
        <button
          type="button"
          className="mobile-nav-backdrop"
          aria-label="Close navigation"
          onClick={() => setMobileNavigationOpen(false)}
        />
      )}

      <main className="main-area">
        <header className="topbar">
          <div className="topbar-leading">
            <button
              type="button"
              className="icon-button mobile-nav-toggle"
              aria-label={mobileNavigationOpen ? "Close navigation" : "Open navigation"}
              aria-expanded={mobileNavigationOpen}
              aria-controls="app-navigation"
              onClick={() => setMobileNavigationOpen((open) => !open)}
            >
              {mobileNavigationOpen ? <X size={19} /> : <Menu size={19} />}
            </button>
            <div className="breadcrumb">
              <span>Workspace</span><span className="crumb-separator">/</span>
              <span className={view === "search" ? "crumb-current" : "crumb-project"}>
                {view === "search" ? "Search all projects" : project?.project_name ?? "No project selected"}
              </span>
              {project && view !== "search" && (
                <>
                  <span className="crumb-separator">/</span>
                  <span className="crumb-current">
                    {PROJECT_SECTION_OPTIONS.find((option) => option.view === view)?.label}
                  </span>
                </>
              )}
            </div>
          </div>
          <div className="topbar-right">
            {view !== "search" && <span className="private-badge">
              {project?.team_workspace_id
                ? <><Users size={14} /> Team workspace</>
                : project && user && project.user_id !== user.user_id
                  ? <><Users size={14} /> Shared project</>
                  : <><ShieldCheck size={14} /> Private workspace</>}
            </span>}
            <button
              className="icon-button topbar-action inbox-button"
              title="Inbox and messages"
              aria-label="Inbox and messages"
              onClick={() => setShowInbox(true)}
            >
              <Bell size={17} />
              <span className="topbar-action-label">Inbox</span>
              {unreadCount > 0 && <span className="unread-badge">{unreadCount > 99 ? "99+" : unreadCount}</span>}
            </button>
            {project && (
              <WorkStatusPanel
                key={project.project_id}
                items={workStatusItems}
                projectName={project.project_name}
              />
            )}
            <div className="topbar-secondary-actions">
              {channelWorkspaceId && (
                <button
                  className="icon-button topbar-action"
                  title="Team channels"
                  aria-label="Team channels"
                  onClick={() => setShowTeamChannels(true)}
                >
                  <MessageSquareText size={16} />
                  <span className="topbar-action-label">Channels</span>
                </button>
              )}
              <button
                className="icon-button topbar-action"
                title="Team workspaces"
                aria-label="Team workspaces"
                onClick={() => setShowTeamWorkspaces(true)}
              >
                <Users size={16} />
                <span className="topbar-action-label">Teams</span>
              </button>
              {project && view !== "search" && user?.user_id === project.user_id && (
                <>
                  <button
                    className="icon-button topbar-action"
                    title="Share project"
                    aria-label="Share project"
                    onClick={() => setShowShareProject(true)}
                  >
                    <Share2 size={16} /><span className="topbar-action-label">Share</span>
                  </button>
                  <button
                    className="icon-button topbar-action danger-hover"
                    title="Delete project"
                    aria-label="Delete project"
                    onClick={deleteProject}
                  >
                    <Trash2 size={16} /><span className="topbar-action-label">Delete</span>
                  </button>
                </>
              )}
            </div>
            <div className="topbar-more" ref={topbarMoreRef}>
              <button
                className="topbar-more-toggle"
                type="button"
                aria-expanded={topbarMoreOpen}
                aria-controls="topbar-more-menu"
                onClick={() => setTopbarMoreOpen((open) => !open)}
              >
                <MoreHorizontal size={17} />
                <span>More</span>
              </button>
              {topbarMoreOpen && (
                <div className="topbar-more-menu" id="topbar-more-menu" role="group" aria-label="More actions">
                  {channelWorkspaceId && (
                    <button
                      className="topbar-menu-action"
                      type="button"
                      onClick={() => {
                        setTopbarMoreOpen(false);
                        setShowTeamChannels(true);
                      }}
                    >
                      <MessageSquareText size={16} /> Team channels
                    </button>
                  )}
                  <button
                    className="topbar-menu-action"
                    type="button"
                    onClick={() => {
                      setTopbarMoreOpen(false);
                      setShowTeamWorkspaces(true);
                    }}
                  >
                    <Users size={16} /> Team workspaces
                  </button>
                  {project && view !== "search" && user?.user_id === project.user_id && (
                    <>
                      <button
                        className="topbar-menu-action"
                        type="button"
                        onClick={() => {
                          setTopbarMoreOpen(false);
                          setShowShareProject(true);
                        }}
                      >
                        <Share2 size={16} /> Share project
                      </button>
                      <button
                        className="topbar-menu-action danger"
                        type="button"
                        onClick={() => {
                          setTopbarMoreOpen(false);
                          deleteProject();
                        }}
                      >
                        <Trash2 size={16} /> Delete project
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        </header>

        <div className="content-area">
          {error && <Notice kind="error" text={error} onClose={() => setError("")} />}
          {notice && <Notice kind="success" text={notice} onClose={() => setNotice("")} />}
          {pendingPaperSave && project?.project_id === pendingPaperSave.projectId && (
            <div className="modal-backdrop" onMouseDown={(event) => {
              if (event.target === event.currentTarget) setPendingPaperSave(null);
            }}>
              <section
                className="modal-card paper-match-modal"
                role="dialog"
                aria-modal="true"
                aria-labelledby="paper-match-title"
                aria-describedby="paper-match-description"
                onKeyDown={(event) => {
                  if (event.key === "Escape") setPendingPaperSave(null);
                }}
              >
                <div className="modal-heading">
                  <div>
                    <p className="eyebrow">CHECK YOUR LIBRARY</p>
                    <h2 id="paper-match-title">Possible duplicates or related papers</h2>
                  </div>
                  <button
                    type="button"
                    className="icon-button"
                    onClick={() => setPendingPaperSave(null)}
                    aria-label="Close"
                    autoFocus
                  >
                    <X size={18} />
                  </button>
                </div>
                <p id="paper-match-description" className="paper-match-intro">
                  These saved papers have a matching DOI or a similar title. Metadata can differ,
                  and papers without a DOI can still match. Review them before adding{" "}
                  <strong>{pendingPaperSave.paper.title}</strong>.
                </p>
                <ul className="paper-match-list">
                  {pendingPaperSave.matches.map((match) => (
                    <li key={match.paper.paper_id} className="paper-match-item">
                      <div className="paper-match-heading">
                        <strong>{match.paper.title}</strong>
                        <span className={`paper-match-badge ${match.kind}`}>
                          {match.kind === "possible_duplicate" ? "Possible duplicate" : "Related"}
                        </span>
                      </div>
                      <p>{match.reason}</p>
                      <small>
                        {[
                          match.paper.authors.map((author) => author.author_name).join(", "),
                          match.paper.publication_year,
                          match.paper.doi ? `DOI: ${match.paper.doi}` : null,
                        ].filter(Boolean).join(" · ") || "No additional metadata"}
                      </small>
                      {match.paper.paper_url && (
                        <a href={match.paper.paper_url} target="_blank" rel="noreferrer">
                          Open saved paper
                        </a>
                      )}
                    </li>
                  ))}
                </ul>
                <div className="paper-match-actions">
                  <button
                    type="button"
                    className="button secondary"
                    onClick={() => setPendingPaperSave(null)}
                  >
                    Cancel
                  </button>
                  <button type="button" className="button primary" onClick={confirmPaperSave}>
                    Save anyway
                  </button>
                </div>
                <p className="paper-match-footnote">Saving anyway keeps both records in the project.</p>
              </section>
            </div>
          )}
          {showNewProject && (
            <div className="modal-backdrop" onMouseDown={(event) => {
              if (event.target === event.currentTarget) setShowNewProject(false);
            }}>
              <form className="modal-card stack-form" onSubmit={createProject}>
                <div className="modal-heading">
                  <div><p className="eyebrow">{selectedTeamWorkspaceId ? "TEAM WORKSPACE" : "WORKSPACE"}</p><h2>New {selectedTeamWorkspaceId ? "team " : ""}research project</h2></div>
                  <button type="button" className="icon-button" onClick={() => setShowNewProject(false)} aria-label="Close">
                    <X size={18} />
                  </button>
                </div>
                <label>Project name<input name="project_name" required maxLength={160} autoFocus /></label>
                <label>Description<textarea name="description" rows={3} maxLength={5000} /></label>
                <button className="button primary" disabled={busy}>Create project</button>
              </form>
            </div>
          )}
          {showShareProject && project && (
            <ShareDialog
              project={project}
              request={request}
              onClose={() => setShowShareProject(false)}
            />
          )}
          {showProjectExport && project && (
            <div className="modal-backdrop" onMouseDown={(event) => {
              if (event.target === event.currentTarget && !projectExportBusy) {
                setShowProjectExport(false);
              }
            }}>
              <section
                className="modal-card project-export-modal"
                role="dialog"
                aria-modal="true"
                aria-labelledby="project-export-title"
              >
                <div className="modal-heading">
                  <div>
                    <p className="eyebrow">PROJECT BACKUP</p>
                    <h2 id="project-export-title">Export project bundle</h2>
                  </div>
                  <button
                    type="button"
                    className="icon-button"
                    onClick={() => setShowProjectExport(false)}
                    aria-label="Close"
                    disabled={projectExportBusy}
                  >
                    <X size={18} />
                  </button>
                </div>
                <p className="muted">
                  The ZIP always includes project details, references, notes, writing files,
                  review protocol, and a document inventory. Choose whether to include the
                  original files or your assistant conversations.
                </p>
                {projectExportError && (
                  <p className="project-export-error" role="alert">{projectExportError}</p>
                )}
                <label className="project-export-option">
                  <input
                    type="checkbox"
                    checked={includeOriginalDocuments}
                    onChange={(event) => setIncludeOriginalDocuments(event.target.checked)}
                    disabled={projectExportBusy}
                  />
                  <span>
                    <strong>Original uploaded documents</strong>
                    <small>Include copies of the files stored for this project. The ZIP may be large.</small>
                  </span>
                </label>
                <label className="project-export-option">
                  <input
                    type="checkbox"
                    checked={includeConversations}
                    onChange={(event) => setIncludeConversations(event.target.checked)}
                    disabled={projectExportBusy}
                  />
                  <span>
                    <strong>My assistant conversations</strong>
                    <small>Includes only conversations you authored; collaborators’ histories stay private.</small>
                  </span>
                </label>
                <div className="project-export-actions">
                  <button
                    type="button"
                    className="button secondary"
                    onClick={() => setShowProjectExport(false)}
                    disabled={projectExportBusy}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    className="button primary"
                    onClick={() => void exportProjectBundle()}
                    disabled={projectExportBusy}
                  >
                    <Download size={15} />
                    {projectExportBusy ? "Preparing ZIP…" : "Download project ZIP"}
                  </button>
                </div>
              </section>
            </div>
          )}
          {showResearchPacket && project && (
            <div className="modal-backdrop" onMouseDown={(event) => {
              if (event.target === event.currentTarget && !researchPacketBusy) {
                setShowResearchPacket(false);
              }
            }}>
              <section
                className="modal-card research-packet-modal"
                role="dialog"
                aria-modal="true"
                aria-labelledby="research-packet-title"
                aria-busy={researchPacketLoading || researchPacketBusy}
              >
                <div className="modal-heading">
                  <div>
                    <p className="eyebrow">SELECTED PROJECT MATERIALS</p>
                    <h2 id="research-packet-title">Export research packet</h2>
                  </div>
                  <button
                    type="button"
                    className="icon-button"
                    onClick={() => setShowResearchPacket(false)}
                    aria-label="Close"
                    disabled={researchPacketBusy}
                  >
                    <X size={18} />
                  </button>
                </div>
                <p className="muted">
                  Choose papers, notes, and approved assistant responses. The ZIP includes
                  reference files and citations for selected responses; only your own approved
                  outputs are available. Each packet supports up to 100 papers, 500 notes, and
                  100 approved responses.
                </p>
                {researchPacketError && (
                  <p className="project-export-error" role="alert">{researchPacketError}</p>
                )}
                {researchPacketLoading ? (
                  <p className="source-summary-loading">
                    <LoaderCircle className="spin" size={14} /> Loading packet options…
                  </p>
                ) : (
                  <div className="research-packet-sections">
                    <fieldset className="research-packet-group">
                      <legend>Saved papers ({researchPacketPapers.length})</legend>
                      {researchPacketPapers.length ? (
                        <div className="research-packet-options">
                          {researchPacketPapers.map((paper) => (
                            <label className="research-packet-option" key={paper.paper_id}>
                              <input
                                type="checkbox"
                                checked={selectedResearchPacketPaperIds.has(paper.paper_id)}
                                disabled={researchPacketBusy}
                                onChange={() => setSelectedResearchPacketPaperIds((current) => {
                                  const next = new Set(current);
                                  if (next.has(paper.paper_id)) next.delete(paper.paper_id);
                                  else next.add(paper.paper_id);
                                  return next;
                                })}
                              />
                              <span>
                                <strong>{paper.title}</strong>
                                <small>
                                  {paper.authors.slice(0, 3).map((author) => author.author_name).join(", ")
                                    || "Author unavailable"}
                                  {paper.publication_year ? ` · ${paper.publication_year}` : ""}
                                </small>
                              </span>
                            </label>
                          ))}
                        </div>
                      ) : <p className="muted">No saved papers in this project.</p>}
                    </fieldset>
                    <fieldset className="research-packet-group">
                      <legend>Project notes ({researchPacketNotes.length})</legend>
                      {researchPacketNotes.length ? (
                        <div className="research-packet-options">
                          {researchPacketNotes.map((annotation) => (
                            <label className="research-packet-option" key={annotation.annotation_id}>
                              <input
                                type="checkbox"
                                checked={selectedResearchPacketNoteIds.has(annotation.annotation_id)}
                                disabled={researchPacketBusy}
                                onChange={() => setSelectedResearchPacketNoteIds((current) => {
                                  const next = new Set(current);
                                  if (next.has(annotation.annotation_id)) next.delete(annotation.annotation_id);
                                  else next.add(annotation.annotation_id);
                                  return next;
                                })}
                              />
                              <span>
                                <strong>{annotation.source_title}</strong>
                                <small>{annotation.note || annotation.quote || "Highlight"} · {annotation.tags.join(", ") || "Untagged"}</small>
                              </span>
                            </label>
                          ))}
                        </div>
                      ) : <p className="muted">No project notes are available.</p>}
                    </fieldset>
                    <fieldset className="research-packet-group">
                      <legend>Approved assistant responses ({researchPacketOutputs.length})</legend>
                      {researchPacketOutputs.length ? (
                        <div className="research-packet-options">
                          {researchPacketOutputs.map((output) => (
                            <label className="research-packet-option" key={output.message_id}>
                              <input
                                type="checkbox"
                                checked={selectedResearchPacketOutputIds.has(output.message_id)}
                                disabled={researchPacketBusy}
                                onChange={() => setSelectedResearchPacketOutputIds((current) => {
                                  const next = new Set(current);
                                  if (next.has(output.message_id)) next.delete(output.message_id);
                                  else next.add(output.message_id);
                                  return next;
                                })}
                              />
                              <span>
                                <strong>{output.conversation_title} · {new Date(output.created_at).toLocaleDateString()}</strong>
                                <small>{output.excerpt}</small>
                              </span>
                            </label>
                          ))}
                        </div>
                      ) : <p className="muted">No approved assistant responses are available.</p>}
                    </fieldset>
                  </div>
                )}
                <div className="project-export-actions">
                  <button
                    type="button"
                    className="button secondary"
                    onClick={() => setShowResearchPacket(false)}
                    disabled={researchPacketBusy}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    className="button primary"
                    onClick={() => void exportResearchPacket()}
                    disabled={
                      researchPacketLoading
                      || researchPacketBusy
                      || !(selectedResearchPacketPaperIds.size
                        + selectedResearchPacketNoteIds.size
                        + selectedResearchPacketOutputIds.size)
                    }
                  >
                    <Download size={15} />
                    {researchPacketBusy ? "Preparing packet…" : "Download research packet"}
                  </button>
                </div>
              </section>
            </div>
          )}
          {sourceSummary && (
            <SourceSummaryDialog
              title={sourceSummary.title}
              sourceBasis={sourceSummary.sourceBasis}
              summary={sourceSummary.summary}
              cached={sourceSummary.cached}
              loading={sourceSummary.loading}
              error={sourceSummary.error}
              canCopyToNotes={
                canCommentOnProject
                && Boolean(sourceSummary.summary?.trim())
                && projectTaskSources.some(
                  (source) => source.source_type === sourceSummary.sourceType
                    && source.source_id === sourceSummary.sourceId,
                )
              }
              onCopyToNotes={copySourceSummaryToNotes}
              onClose={closeSourceSummary}
            />
          )}
          {showInbox && (
            <InboxDialog
              request={request}
              onClose={() => setShowInbox(false)}
              onProjectsUpdated={refreshProjects}
              onUnreadCount={refreshUnreadCount}
              onOpenProject={openProjectFromInbox}
            />
          )}
          {showTeamWorkspaces && (
            <TeamWorkspaceDialog
              workspaces={teamWorkspaces}
              userId={user.user_id}
              request={request}
              onClose={() => setShowTeamWorkspaces(false)}
              onChanged={refreshTeamWorkspaces}
            />
          )}
          {showTeamChannels && channelWorkspaceId && (
            <TeamChannelDialog
              workspaceId={channelWorkspaceId}
              workspaceName={channelWorkspace?.name ?? "Shared team workspace"}
              project={project?.team_workspace_id === channelWorkspaceId ? project : null}
              canCreate={canCreateTeamChannel}
              request={request}
              onClose={() => setShowTeamChannels(false)}
            />
          )}
          {showAccountSettings && (
            <AccountSettingsDialog
              user={user}
              aiUsage={aiUsage}
              processingStatusCounts={processingStatusCounts}
              request={request}
              onUserUpdated={setUser}
              onClose={() => setShowAccountSettings(false)}
            />
          )}
          {showQuickNote && project && (
            <div
              className="modal-backdrop"
              onMouseDown={(event) => {
                if (event.target === event.currentTarget && !quickNoteBusy) {
                  setShowQuickNote(false);
                }
              }}
            >
              <form
                className="modal-card stack-form quick-note-modal"
                role="dialog"
                aria-modal="true"
                aria-labelledby="quick-note-title"
                aria-busy={quickNoteBusy}
                onSubmit={(event) => void createQuickNote(event)}
                onKeyDown={(event) => {
                  if (event.key === "Escape" && !quickNoteBusy) {
                    event.stopPropagation();
                    setShowQuickNote(false);
                  }
                }}
              >
                <div className="modal-heading">
                  <div>
                    <p className="eyebrow">PROJECT NOTES</p>
                    <h2 id="quick-note-title">New note</h2>
                  </div>
                  <button
                    type="button"
                    className="icon-button"
                    aria-label="Close new note"
                    disabled={quickNoteBusy}
                    onClick={() => setShowQuickNote(false)}
                  >
                    <X size={18} />
                  </button>
                </div>
                <p className="muted">
                  Choose a saved paper or project document to attach this note to.
                </p>
                {quickNoteError && <p className="inline-error" role="alert">{quickNoteError}</p>}
                {quickNoteLength > 5000 && !quickNoteError && (
                  <p className="inline-error" role="alert">
                    Notes are limited to 5,000 characters. Shorten this note before saving.
                  </p>
                )}
                <label>
                  Source
                  <select
                    value={quickNoteSourceSelection}
                    onChange={(event) => setQuickNoteSourceSelection(event.target.value)}
                    disabled={quickNoteBusy}
                    required
                  >
                    <option value="" disabled>Choose a project source…</option>
                    {projectTaskSources.map((source) => (
                      <option
                        key={`${source.source_type}.${source.source_id}`}
                        value={`${source.source_type}.${source.source_id}`}
                      >
                        {source.source_type === "document" ? "Document" : "Paper"}: {source.source_title}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Note
                  <textarea
                    ref={quickNoteTextRef}
                    value={quickNoteText}
                    onChange={(event) => {
                      setQuickNoteText(event.target.value);
                      setQuickNoteError("");
                    }}
                    maxLength={10000}
                    rows={5}
                    required
                    disabled={quickNoteBusy}
                    placeholder="Write a note for your synthesis…"
                  />
                </label>
                <WordCount text={quickNoteText} />
                <div className="project-export-actions">
                  <button
                    type="button"
                    className="button secondary"
                    disabled={quickNoteBusy}
                    onClick={() => setShowQuickNote(false)}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="button primary"
                    disabled={
                      quickNoteBusy
                      || !projectTaskSources.length
                      || !quickNoteText.trim()
                      || quickNoteLength > 5000
                    }
                  >
                    {quickNoteBusy ? "Saving…" : "Save note"}
                  </button>
                </div>
              </form>
            </div>
          )}
          {showEditProject && project && (
            <div className="modal-backdrop" onMouseDown={(event) => {
              if (event.target === event.currentTarget) setShowEditProject(false);
            }}>
              <form className="modal-card stack-form" onSubmit={(event) => void updateProject(event)}>
                <div className="modal-heading">
                  <div><p className="eyebrow">WORKSPACE</p><h2>Edit project details</h2></div>
                  <button type="button" className="icon-button" onClick={() => setShowEditProject(false)} aria-label="Close">
                    <X size={18} />
                  </button>
                </div>
                <label>Project name<input name="project_name" required maxLength={160} defaultValue={project.project_name} autoFocus /></label>
                <label>Description<textarea name="description" rows={3} maxLength={5000} defaultValue={project.description} /></label>
                <button className="button primary" disabled={busy}>Save changes</button>
              </form>
            </div>
          )}

          {view === "search" ? (
            <CrossProjectSearch
              projects={projects}
              query={crossProjectSearchQuery}
              onQueryChange={setCrossProjectSearchQuery}
              request={request}
              onOpen={openCrossProjectSearchResult}
            />
          ) : !project ? (
            <section className="empty-workspace">
              <div className="empty-icon"><FolderPlus size={24} /></div>
              <p className="eyebrow">A FRESH START</p>
              <h1>Start with a research project.</h1>
              <p className="muted">
                Keep a topic's documents, papers, notes, and writing together in one place.
              </p>
              <button className="button primary" onClick={() => setShowNewProject(true)}>
                <Plus size={17} /> Create a project
              </button>
              <ol className="empty-workspace-steps" aria-label="How to get started">
                <li>
                  <span className="empty-workspace-step-number">1</span>
                  <span><strong>Add your sources</strong><small>Upload documents or find scholarly papers.</small></span>
                </li>
                <li>
                  <span className="empty-workspace-step-number">2</span>
                  <span><strong>Explore your research</strong><small>Make notes, write, and ask questions grounded in your sources.</small></span>
                </li>
              </ol>
            </section>
          ) : (
            <>
              <section className="project-heading">
                <div>
                  <p className="eyebrow">RESEARCH PROJECT</p>
                  <h1>{project.project_name}</h1>
                  <p className="project-description">{project.description || "A focused space for your research."}</p>
                  <span className="project-access-role">
                    {projectRoleLabel(project.access_role)} access
                  </span>
                </div>
                <div className="project-stat">
                  <span>{documents.length}</span><small>documents</small>
                  <i />
                  <span>{papers.length}</span><small>saved papers</small>
                </div>
                <div className="project-heading-actions">
                  <button className="button secondary small-button" onClick={openProjectExport}>
                    <Download size={14} /> Export bundle
                  </button>
                  <button className="button secondary small-button" onClick={() => void openResearchPacket()}>
                    <Download size={14} /> Research packet
                  </button>
                  {user && project.user_id === user.user_id && (
                    <button className="button secondary small-button edit-project" onClick={() => setShowEditProject(true)}>
                      <Pencil size={14} /> Edit
                    </button>
                  )}
                </div>
              </section>

              <label className="mobile-section-picker">
                <span>Project section</span>
                <select
                  aria-label="Project section"
                  value={view}
                  onChange={(event) => {
                    const selected = PROJECT_SECTION_OPTIONS.find(
                      (option) => option.view === event.currentTarget.value,
                    );
                    if (selected) setView(selected.view);
                  }}
                >
                  {PROJECT_SECTION_OPTIONS.map((option) => (
                    <option key={option.view} value={option.view}>{option.label}</option>
                  ))}
                </select>
              </label>
              <nav className="tab-bar" aria-label="Project sections">
                {PROJECT_SECTION_OPTIONS.map((option) => (
                  <TabButton
                    key={option.view}
                    active={view === option.view}
                    onClick={() => setView(option.view)}
                    shortcut={option.shortcut}
                    ariaKeyShortcuts={option.ariaKeyShortcuts}
                    icon={option.icon}
                  >
                    {option.label}
                  </TabButton>
                ))}
              </nav>

              <div className={view === "latex" ? "" : "latex-workspace-hidden"} aria-hidden={view !== "latex"}>
                <LatexWorkspace
                  key={project.project_id}
                  project={project}
                  documents={documents}
                  papers={papers}
                  request={request}
                  onUnsavedChangesChange={reportEditorUnsavedChanges}
                  onCompileStatusChange={reportLatexCompileActivity}
                />
              </div>

              {view === "home" && (
                <ProjectHome
                  key={`${user?.user_id}:${project.project_id}`}
                  projectId={project.project_id}
                  documents={documents}
                  papersCount={papers.length}
                  canEditProject={Boolean(canEditProject)}
                  sourceDataLoaded={projectDataLoadedId === project.project_id}
                  recentSources={
                    recentSources.userId === user?.user_id
                    && recentSources.projectId === project.project_id
                      ? recentSources.sources
                      : []
                  }
                  recentSourcesError={
                    recentSourcesError.userId === user?.user_id
                    && recentSourcesError.projectId === project.project_id
                      ? recentSourcesError.message
                      : ""
                  }
                  request={request}
                  onOpenSection={setView}
                  onUploadDocuments={() => uploadInputRef.current?.click()}
                  onOpenSource={openProjectSource}
                />
              )}

              {view === "documents" && (
                <section className="section-content">
                  {openedDocument ? (
                    <div className="document-reader-page">
                      <div className="document-reader-header">
                        <button className="button secondary small-button" onClick={() => setAnnotationDocumentId(null)}>
                          <ArrowLeft size={14} /> Back to documents
                        </button>
                        <div className="document-reader-title">
                          <h2>{openedDocument.filename}</h2>
                          <p>{formatBytes(openedDocument.file_size)} · Added {new Date(openedDocument.uploaded_at).toLocaleDateString()}</p>
                        </div>
                        <StatusPill status={openedDocument.processing_status} />
                        <button className="icon-button" title="Download original" onClick={() => void downloadDocument(openedDocument)}>
                          <Download size={16} />
                        </button>
                      </div>
                      <DocumentStatusMessage
                        filename={openedDocument.filename}
                        status={openedDocument.processing_status}
                        error={openedDocument.processing_error}
                        canRetry={canEditProject}
                      />
                      {citationExcerpt && (
                        <aside className="citation-evidence">
                          <strong>{citationPage ? `Cited passage · PDF page ${citationPage}` : "Cited passage"}</strong>
                          <p>{citationExcerpt}</p>
                        </aside>
                      )}
                      {openedDocument.file_type === "pdf" && (
                        <DocumentPdfPreview
                          documentId={openedDocument.document_id}
                          pageNumber={citationPage}
                        />
                      )}
                      <AnnotationEditor
                        key={openedDocument.document_id}
                        projectId={project.project_id}
                        sourceName={openedDocument.filename}
                        annotationsPath={`/api/projects/${project.project_id}/documents/${openedDocument.document_id}/annotations`}
                        sourcePath={`/api/documents/${openedDocument.document_id}/reader`}
                        sourceStatus={openedDocument.processing_status}
                        citationExcerpt={openedDocument.file_type === "pdf" ? null : citationExcerpt}
                        focusAnnotation={
                          sourceAnnotationFocus?.sourceType === "document"
                            && sourceAnnotationFocus.sourceId === openedDocument.document_id
                            ? sourceAnnotationFocus.annotation
                            : null
                        }
                        canComment={project.access_role !== "read"}
                        currentUserId={user?.user_id ?? null}
                        isProjectOwner={project.access_role === "owner"}
                      />
                    </div>
                  ) : (
                    <>
                      <div className="section-heading">
                        <div><h2>Research documents</h2><p>Upload up to 20 files at once. Keep this window open until they are accepted; processing can then continue after you close it.</p></div>
                        {canEditProject && <div className="upload-control document-upload-actions">
                          {projectDataLoadedId === project.project_id && processingStatusCounts.failed > 0 && (
                            <button
                              type="button"
                              className="button secondary small-button"
                              disabled={retryingFailedDocuments || uploadingFiles}
                              onClick={() => void retryAllFailedDocuments()}
                            >
                              {retryingFailedDocuments
                                ? <><LoaderCircle size={14} className="spin" /> Retrying…</>
                                : <><RotateCcw size={14} /> Retry all failed ({processingStatusCounts.failed})</>}
                            </button>
                          )}
                          <button
                            type="button"
                            className="button primary upload-button"
                            aria-keyshortcuts="Control+Alt+U Meta+Alt+U"
                            title="Upload documents (Ctrl/Cmd+Alt+U)"
                            disabled={uploadingFiles}
                            onClick={() => uploadInputRef.current?.click()}
                          >
                            <Upload size={16} /> {uploadingFiles ? "Uploading…" : "Add documents"}
                          </button>
                        </div>}
                      </div>
                      {canEditProject && (
                        <DocumentUploadDropzone
                          disabled={uploadingFiles}
                          onFiles={stageDocumentsForUpload}
                        />
                      )}
                      {!!pendingUploadFiles.length && (
                        <section className="pending-upload-review" aria-live="polite">
                          <div className="pending-upload-heading">
                            <strong>Review before upload</strong>
                            <span>Files are not sent until you start the upload.</span>
                          </div>
                          <div className="pending-upload-list">
                            {pendingUploadFiles.map(({ id, file }) => (
                              <div className="pending-upload-item" key={id}>
                                <FileText size={15} aria-hidden="true" />
                                <div className="pending-upload-file-details">
                                  <strong title={file.name}>{file.name}</strong>
                                  <span>{formatBytes(file.size)} · {getUploadFileType(file)}</span>
                                  <PendingDocumentPreview file={file} />
                                </div>
                                <button
                                  className="text-button"
                                  type="button"
                                  aria-label={`Remove ${file.name}`}
                                  onClick={() => removePendingUploadFile(id)}
                                >
                                  Remove
                                </button>
                              </div>
                            ))}
                          </div>
                          <div className="pending-upload-actions">
                            <span>{pendingUploadFiles.length} file{pendingUploadFiles.length === 1 ? "" : "s"} selected</span>
                            <button
                              className="button secondary small-button"
                              type="button"
                              onClick={() => setPendingDocumentUpload(null)}
                            >
                              Cancel
                            </button>
                            <button
                              className="button primary small-button"
                              type="button"
                              disabled={uploadingFiles}
                              onClick={uploadSelectedDocuments}
                            >
                              <Upload size={14} /> Upload {pendingUploadFiles.length} file{pendingUploadFiles.length === 1 ? "" : "s"}
                            </button>
                          </div>
                        </section>
                      )}
                      {bulkUploads.some((item) => item.projectId === project.project_id) && (
                        <section className="bulk-upload-status" aria-live="polite">
                          <div className="bulk-upload-heading">
                            <strong>Recent uploads</strong>
                            <span>Processing runs on the server after each file is accepted.</span>
                          </div>
                          {bulkUploads.filter((item) => item.projectId === project.project_id).map((item) => (
                            <div className="bulk-upload-item" key={item.key}>
                              <div className="bulk-upload-file">
                                <strong>{item.filename}</strong>
                                <DocumentStatusMessage
                                  filename={item.filename}
                                  status={item.status}
                                  error={item.error}
                                  canRetry={canEditProject}
                                />
                              </div>
                              <StatusPill status={item.status} />
                              {canEditProject && item.status === "failed" && (
                                <button
                                  className="button secondary small-button"
                                  disabled={uploadingFiles}
                                  onClick={() => void retryBulkUpload(item)}
                                >
                                  Retry
                                </button>
                              )}
                            </div>
                          ))}
                        </section>
                      )}
                      {!!documents.length && (
                        <form className="document-search" onSubmit={(event) => void searchDocuments(event)}>
                          <Search size={16} />
                          <input value={documentQuery} onChange={(event) => setDocumentQuery(event.target.value)} placeholder="Find text within your documents…" minLength={2} maxLength={200} />
                          <button className="button secondary small-button" disabled={documentQuery.trim().length < 2}>Search documents</button>
                        </form>
                      )}
                      {!!documents.length && (
                        <LibraryMetadataFilters
                          kind="documents"
                          filters={documentMetadataFilters}
                          onChange={setDocumentMetadataFilters}
                        />
                      )}
                      {documentMatches && (
                        <div className="document-search-results">
                          <div className="result-label"><span>Matches for “{documentQuery}”</span><button className="text-button" onClick={() => setDocumentMatches(null)} type="button">Clear</button></div>
                          {documentMatches.length ? documentMatches.map((match) => (
                            <article className="document-match" key={match.document.document_id}>
                              <button
                                className="document-open-link"
                                type="button"
                                onClick={() => openDocumentEvidence(match.document.document_id)}
                              >
                                {match.document.filename}
                              </button>
                              <p>
                                {segmentDocumentTextForSearch(match.excerpt, documentQuery).map((segment, index) =>
                                  segment.matched
                                    ? <mark className="document-search-highlight" key={index}>{segment.text}</mark>
                                    : <Fragment key={index}>{segment.text}</Fragment>,
                                )}
                              </p>
                            </article>
                          )) : <p className="muted compact">No extracted text matched that search. Try another term or check that the document finished processing.</p>}
                        </div>
                      )}
                      {projectDataLoadedId !== project.project_id ? (
                        <p className="muted compact" role="status">Loading project documents…</p>
                      ) : !documents.length ? (
                        <EmptyState
                          icon={<FileText size={22} />}
                          title="No documents yet"
                          text={canEditProject
                            ? "Upload your first PDF, Word, text, or Markdown file to add a source to this project."
                            : "Ask a project owner or editor to upload a PDF, Word, text, or Markdown file."}
                          action={canEditProject && (
                            <button
                              className="button primary small-button"
                              type="button"
                              disabled={uploadingFiles}
                              onClick={() => uploadInputRef.current?.click()}
                            >
                              <Upload size={14} /> {uploadingFiles ? "Uploading…" : "Upload first document"}
                            </button>
                          )}
                        />
                      ) : (
                        <div className="document-list">
                          <ActiveFilterSummary
                            filters={libraryMetadataFilterLabels(documentMetadataFilters)}
                          />
                          {visibleDocuments.map((document) => (
                            <article className="document-row" key={document.document_id}>
                              <div className="file-icon"><FileText size={18} /></div>
                              <div className="document-info">
                                <button
                                  className="document-open-link"
                                  type="button"
                                  onClick={() => openDocumentEvidence(document.document_id)}
                                >
                                  {document.filename}
                                </button>
                                <div className="document-upload-status">
                                  <time className="document-upload-meta" dateTime={document.uploaded_at}>
                                    {formatBytes(document.file_size)} · Uploaded {new Date(document.uploaded_at).toLocaleDateString()}
                                  </time>
                                  <StatusPill status={document.processing_status} />
                                </div>
                                <DocumentStatusMessage
                                  filename={document.filename}
                                  status={document.processing_status}
                                  error={document.processing_error}
                                  canRetry={canEditProject}
                                />
                                <LibraryMetadataEditor
                                  tags={document.tags}
                                  metadata={document.metadata}
                                  canEdit={canEditProject}
                                  onSave={(tags, metadata) =>
                                    updateDocumentMetadata(document.document_id, tags, metadata)}
                                />
                              </div>
                              <button className="icon-button" title="Download original" onClick={() => void downloadDocument(document)}>
                                <Download size={16} />
                              </button>
                              {canEditProject && document.processing_status !== "processing" && document.processing_status !== "ready" && (
                                <button className="button secondary small-button" onClick={() => void reprocess(document.document_id)}>
                                  {document.processing_status === "failed" ? "Retry" : "Reprocess"}
                                </button>
                              )}
                              {canEditProject && (
                                <button
                                  className="icon-button danger-hover"
                                  title="Delete document"
                                  onClick={() => void deleteDocument(document)}
                                >
                                  <Trash2 size={16} />
                                </button>
                              )}
                            </article>
                          ))}
                          {visibleDocuments.length === 0 && (
                            <p className="muted compact library-metadata-empty">
                              No documents match these tag and metadata filters.
                            </p>
                          )}
                        </div>
                      )}
                      {processing && <p className="processing-note"><LoaderCircle className="spin" size={15} /> Extracting text and preparing documents…</p>}
                    </>
                  )}
                </section>
              )}

              {view === "notes" && (
                <section className="section-content">
                  <div className="section-heading">
                    <div>
                      <h2>Project notes and highlights</h2>
                      <p>Tag and pin notes, connect related sources, assign source tasks, and mention collaborators with @username.</p>
                    </div>
                    <div className="project-heading-actions notes-heading-actions">
                      <button
                        type="button"
                        className="button secondary"
                        disabled={!canCommentOnProject || !projectTaskSources.length}
                        aria-keyshortcuts="Control+Alt+N Meta+Alt+N"
                        title="New note (Ctrl/Cmd+Alt+N)"
                        onClick={openQuickNote}
                      >
                        <Plus size={15} /> New note
                      </button>
                      <button
                        className="button primary"
                        disabled={!selectedProjectAnnotationCount}
                        onClick={useSelectedAnnotationsInAssistant}
                      >
                        <MessageSquareText size={15} /> Use selected in comparison ({selectedProjectAnnotationCount})
                      </button>
                    </div>
                  </div>
                  {notesWorkspaceLoadError && notesWorkspaceLoadedId === project.project_id && (
                    <p className="inline-error" role="alert">
                      Could not refresh project notes and tasks. {notesWorkspaceLoadError}
                    </p>
                  )}
                  <section className="project-task-panel" aria-labelledby="project-task-heading">
                    <div className="project-task-heading">
                      <div>
                        <h3 id="project-task-heading">Team tasks</h3>
                        <p>Assign a paper or document review, optionally linking it to a note.</p>
                      </div>
                    </div>
                    {canCommentOnProject && projectTaskSources.length > 0 && (
                      <form className="project-task-form" onSubmit={(event) => void createProjectTask(event)}>
                        <select
                          name="source"
                          aria-label="Task paper or document"
                          value={resolvedTaskSourceSelection}
                          onChange={(event) => {
                            setTaskSourceSelection(event.target.value);
                            setTaskAnnotationSelection("");
                          }}
                          required
                        >
                          {projectTaskSources.map((source) => (
                            <option
                              key={`${source.source_type}.${source.source_id}`}
                              value={`${source.source_type}.${source.source_id}`}
                            >
                              {source.source_type === "document" ? "Document" : "Paper"}: {source.source_title}
                            </option>
                          ))}
                        </select>
                        <select
                          name="annotation_id"
                          aria-label="Link task to a note (optional)"
                          value={taskAnnotationSelection}
                          onChange={(event) => setTaskAnnotationSelection(event.target.value)}
                        >
                          <option value="">No linked note</option>
                          {taskAnnotationOptions.map((annotation) => (
                            <option key={annotation.annotation_id} value={annotation.annotation_id}>
                              {annotation.quote || annotation.note || "Highlight"} · {annotation.source_title}
                            </option>
                          ))}
                        </select>
                        <input
                          name="title"
                          aria-label="Task title"
                          placeholder="e.g. Review this paper"
                          maxLength={240}
                          required
                        />
                        <select
                          name="assignee_id"
                          aria-label="Assign task to"
                          required
                          value={resolvedTaskAssigneeSelection}
                          onChange={(event) => setTaskAssigneeSelection(event.target.value)}
                        >
                          <option value="" disabled>Assign to…</option>
                          {projectCollaborators.map((collaborator) => (
                            <option key={collaborator.user_id} value={collaborator.user_id}>
                              {collaborator.name} (@{collaborator.username})
                            </option>
                          ))}
                        </select>
                        <button className="button primary small-button" disabled={taskSaving}>
                          {taskSaving ? "Assigning…" : "Assign task"}
                        </button>
                      </form>
                    )}
                    {!canCommentOnProject && <p className="muted compact">Comment access is required to create project tasks.</p>}
                    {projectDataLoadedId !== project.project_id ? (
                      <p className="muted compact" role="status">Loading project documents and papers…</p>
                    ) : !projectTaskSources.length && (
                      <p className="muted compact">Add a project document or saved paper to create a task.</p>
                    )}
                    {projectTasks.length > 0 ? (
                      <div className="project-task-list">
                        {projectTasks.map((task) => {
                          const isOwner = project.access_role === "owner";
                          const isCreator = task.created_by === user?.user_id;
                          const isAssignee = task.assignee_id === user?.user_id;
                          const canUpdateStatus = isOwner || isCreator || isAssignee;
                          const canReassign = isOwner || isCreator;
                          const taskBusy = taskBusyId === task.task_id;
                          const linkedAnnotation = task.annotation_id
                            ? projectAnnotations.find((annotation) => annotation.annotation_id === task.annotation_id)
                            : null;
                          return (
                            <article className="project-task-item" key={task.task_id}>
                              <div className="project-task-copy">
                                <strong>{task.title}</strong>
                                <button
                                  type="button"
                                  className="project-task-source"
                                  onClick={() => openProjectSource(task.source_type, task.source_id, task.source_title)}
                                >
                                  {task.source_type === "document" ? "Document" : "Paper"}: {task.source_title}
                                </button>
                                {linkedAnnotation && (
                                  <small>Note: {linkedAnnotation.quote || linkedAnnotation.note}</small>
                                )}
                                <small>
                                  Assigned to {task.assignee_name ?? "nobody"} · Created by {task.created_by_name}
                                </small>
                              </div>
                              <select
                                aria-label={`Status for task ${task.title}`}
                                value={task.status}
                                disabled={!canUpdateStatus || taskBusy}
                                onChange={(event) => void updateProjectTask(
                                  task,
                                  { status: event.target.value as ProjectTask["status"] },
                                )}
                              >
                                <option value="open">Open</option>
                                <option value="in_progress">In progress</option>
                                <option value="done">Done</option>
                              </select>
                              {canReassign && (
                                <select
                                  aria-label={`Assignee for task ${task.title}`}
                                  value={task.assignee_id ?? ""}
                                  disabled={taskBusy}
                                  onChange={(event) => void updateProjectTask(
                                    task,
                                    { assignee_id: event.target.value || null },
                                  )}
                                >
                                  <option value="">Unassigned</option>
                                  {projectCollaborators.map((collaborator) => (
                                    <option key={collaborator.user_id} value={collaborator.user_id}>
                                      {collaborator.name}
                                    </option>
                                  ))}
                                </select>
                              )}
                              {canReassign && (
                                <button
                                  type="button"
                                  className="text-button danger-text"
                                  disabled={taskBusy}
                                  onClick={() => void deleteProjectTask(task)}
                                  aria-label={`Delete task ${task.title}`}
                                >
                                  Delete
                                </button>
                              )}
                            </article>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="muted compact" role={notesWorkspaceLoadError ? "alert" : "status"}>
                        {notesWorkspaceLoadedId === project.project_id
                          ? "No team tasks yet."
                          : notesWorkspaceLoadError
                            ? "Could not load project tasks. Retry loading notes and tasks below."
                            : "Loading project tasks…"}
                      </p>
                    )}
                  </section>
                  <div className="annotation-library-controls">
                    <input
                      type="search"
                      value={annotationQuery}
                      onChange={(event) => setAnnotationQuery(event.target.value)}
                      placeholder="Search notes, highlights, tags, or sources…"
                      aria-label="Search project notes and highlights"
                    />
                    <select
                      value={annotationSourceFilter}
                      onChange={(event) => setAnnotationSourceFilter(event.target.value as AnnotationSourceFilter)}
                      aria-label="Filter notes by source type"
                    >
                      <option value="all">All sources</option>
                      <option value="document">Documents</option>
                      <option value="paper">Papers</option>
                    </select>
                    <select
                      value={annotationSort}
                      onChange={(event) => setAnnotationSort(event.target.value as AnnotationSort)}
                      aria-label="Sort project notes"
                    >
                      <option value="newest">Recently updated</option>
                      <option value="oldest">Least recently updated</option>
                    </select>
                    <button
                      type="button"
                      className={`button ${pinnedAnnotationsOnly ? "primary" : "secondary"} small-button`}
                      aria-pressed={pinnedAnnotationsOnly}
                      onClick={() => setPinnedAnnotationsOnly((current) => !current)}
                    >
                      {pinnedAnnotationsOnly ? "Showing pinned" : "Pinned only"}
                    </button>
                    {hasProjectAnnotationFilters(
                      annotationQuery,
                      annotationSourceFilter,
                      pinnedAnnotationsOnly,
                    ) && (
                      <button
                        type="button"
                        className="button secondary small-button"
                        onClick={() => {
                          setAnnotationQuery("");
                          setAnnotationSourceFilter("all");
                          setPinnedAnnotationsOnly(false);
                        }}
                      >
                        Clear filters
                      </button>
                    )}
                    <button
                      className="button secondary small-button"
                      disabled={!visibleProjectAnnotations.length}
                      onClick={() => setSelectedAnnotationIds((current) => {
                        const next = new Set(current);
                        for (const annotation of visibleProjectAnnotations) {
                          if (allVisibleAnnotationsSelected) next.delete(annotation.annotation_id);
                          else next.add(annotation.annotation_id);
                        }
                        return next;
                      })}
                    >
                      {allVisibleAnnotationsSelected ? "Clear visible selection" : "Select visible"}
                    </button>
                  </div>
                  <ActiveFilterSummary
                    filters={projectAnnotationFilterLabels(
                      annotationQuery,
                      annotationSourceFilter,
                      pinnedAnnotationsOnly,
                    )}
                  />
                  {notesWorkspaceLoadedId !== project.project_id ? (
                    <div className="annotation-library-empty">
                      <BookOpen size={22} />
                      {notesWorkspaceLoadError ? (
                        <>
                          <p role="alert">Could not load project notes. {notesWorkspaceLoadError}</p>
                          <button
                            className="button secondary small-button"
                            type="button"
                            onClick={() => setNotesWorkspaceReloadKey((current) => current + 1)}
                          >
                            Retry loading notes
                          </button>
                        </>
                      ) : (
                        <p role="status">Loading project notes…</p>
                      )}
                    </div>
                  ) : visibleProjectAnnotations.length ? (
                    <div className="annotation-library-list">
                      {visibleProjectAnnotations.map((annotation) => {
                        const primarySourceId = annotation.source_type === "document"
                          ? annotation.document_id
                          : annotation.paper_id;
                        const primarySourceKey = `${annotation.source_type}.${primarySourceId ?? ""}`;
                        const linkedSourceKeys = new Set(annotation.related_sources.map(
                          (source) => `${source.source_type}.${source.source_id}`,
                        ));
                        const availableSources = [
                          ...documents
                            .map((document) => ({
                              source_type: "document" as const,
                              source_id: document.document_id,
                              source_title: document.filename,
                            })),
                          ...papers
                            .map((paper) => ({
                              source_type: "paper" as const,
                              source_id: paper.paper_id,
                              source_title: paper.title,
                            })),
                        ].filter((source) =>
                          `${source.source_type}.${source.source_id}` !== primarySourceKey
                          && !linkedSourceKeys.has(`${source.source_type}.${source.source_id}`),
                        );
                        const canManage = project.access_role !== "read"
                          && (project.access_role === "owner" || annotation.author_id === user?.user_id);
                        const noteBusy = annotationBusyIds.has(annotation.annotation_id);
                        const relatedSourceTitle = (source: AnnotationSourceLink) => source.source_type === "document"
                          ? documents.find((document) => document.document_id === source.source_id)?.filename
                            ?? "Unavailable document"
                          : papers.find((paper) => paper.paper_id === source.source_id)?.title
                            ?? "Unavailable paper";
                        return (
                        <article className={`annotation-library-card${annotation.is_pinned ? " pinned" : ""}`} key={annotation.annotation_id}>
                          <label className="annotation-library-select">
                            <input
                              type="checkbox"
                              checked={selectedAnnotationIds.has(annotation.annotation_id)}
                              onChange={(event) => toggleAnnotationSelection(annotation.annotation_id, event.target.checked)}
                              aria-label={`Select note from ${annotation.source_title}`}
                            />
                          </label>
                          <div className="annotation-library-body">
                            <div className="annotation-library-source">
                              <span>{annotation.source_type === "document" ? "DOCUMENT" : "PAPER"}</span>
                              {annotation.is_pinned && <span className="annotation-pinned-badge">PINNED</span>}
                              <button
                                type="button"
                                onClick={() => openProjectAnnotation(annotation)}
                                aria-label={`Open ${annotation.source_title} at this note's passage`}
                                title="Open source at saved passage"
                              >
                                {annotation.source_title}
                              </button>
                              <button
                                type="button"
                                className="button secondary small-button"
                                onClick={() => {
                                  const sourceId = annotation.source_type === "document"
                                    ? annotation.document_id
                                    : annotation.paper_id;
                                  if (sourceId) {
                                    void summarizeProjectSource(
                                      annotation.source_type,
                                      sourceId,
                                      annotation.source_title,
                                    );
                                  }
                                }}
                                aria-label={`Summarize ${annotation.source_title} with AI`}
                              >
                                <Bot size={13} /> Summarize
                              </button>
                            </div>
                            {annotation.quote && <blockquote>{annotation.quote}</blockquote>}
                            {annotation.note && <p>{annotation.note}</p>}
                            {!!annotation.tags.length && (
                              <div className="annotation-tags" aria-label="Note tags">
                                {annotation.tags.map((tag) => <span key={tag}>{tag}</span>)}
                              </div>
                            )}
                            {!!annotation.related_sources.length && (
                              <div className="annotation-related-links" aria-label="Related sources">
                                <span>Related:</span>
                                {annotation.related_sources.map((source) => (
                                  <span className="annotation-related-link" key={`${source.source_type}.${source.source_id}`}>
                                    <button
                                      type="button"
                                      onClick={() => openProjectSource(
                                        source.source_type,
                                        source.source_id,
                                        relatedSourceTitle(source),
                                      )}
                                    >
                                      {relatedSourceTitle(source)}
                                    </button>
                                    {canManage && (
                                      <button
                                        type="button"
                                        className="annotation-unlink"
                                        disabled={noteBusy}
                                        onClick={() => void updateProjectAnnotation(annotation, {
                                          related_sources: annotation.related_sources.filter(
                                            (item) => item.source_type !== source.source_type
                                              || item.source_id !== source.source_id,
                                          ),
                                        })}
                                        aria-label={`Unlink ${relatedSourceTitle(source)}`}
                                      >
                                        ×
                                      </button>
                                    )}
                                  </span>
                                ))}
                              </div>
                            )}
                            {canManage && (
                              <div className="annotation-library-actions">
                                <button
                                  type="button"
                                  className="button secondary small-button"
                                  disabled={noteBusy}
                                  aria-pressed={annotation.is_pinned}
                                  onClick={() => void updateProjectAnnotation(annotation, {
                                    is_pinned: !annotation.is_pinned,
                                  })}
                                >
                                  {annotation.is_pinned ? "Unpin note" : "Pin note"}
                                </button>
                                <form
                                  className="annotation-tag-form"
                                  onSubmit={(event) => {
                                    event.preventDefault();
                                    const form = event.currentTarget;
                                    const formData = new FormData(form);
                                    const tags = String(formData.get("tags") ?? "")
                                      .split(",")
                                      .map((tag) => tag.trim())
                                      .filter(Boolean);
                                    void updateProjectAnnotation(annotation, { tags }).then((updated) => {
                                      const input = form.elements.namedItem("tags");
                                      if (updated && input instanceof HTMLInputElement) {
                                        input.value = updated.tags.join(", ");
                                      }
                                    });
                                  }}
                                >
                                  <input
                                    name="tags"
                                    aria-label={`Tags for note from ${annotation.source_title}`}
                                    defaultValue={annotation.tags.join(", ")}
                                    maxLength={659}
                                    placeholder="Tags, comma-separated"
                                    disabled={noteBusy}
                                  />
                                  <button className="button secondary small-button" disabled={noteBusy}>Save tags</button>
                                </form>
                                {availableSources.length > 0 && (
                                  <form
                                    className="annotation-link-form"
                                    onSubmit={(event) => {
                                      event.preventDefault();
                                      const form = event.currentTarget;
                                      const selected = String(new FormData(form).get("source") ?? "");
                                      const separator = selected.indexOf(".");
                                      if (separator < 0) return;
                                      const sourceType = selected.slice(0, separator);
                                      if (sourceType !== "document" && sourceType !== "paper") return;
                                      const sourceId = selected.slice(separator + 1);
                                      const link: AnnotationSourceLink = { source_type: sourceType, source_id: sourceId };
                                      void updateProjectAnnotation(annotation, {
                                        related_sources: [...annotation.related_sources, link],
                                      });
                                      form.reset();
                                    }}
                                  >
                                    <select name="source" defaultValue="" aria-label={`Link source to note from ${annotation.source_title}`}>
                                      <option value="" disabled>Link a paper or document</option>
                                      {availableSources.map((source) => (
                                        <option
                                          key={`${source.source_type}.${source.source_id}`}
                                          value={`${source.source_type}.${source.source_id}`}
                                        >
                                          {source.source_type === "document" ? "Document" : "Paper"}: {source.source_title}
                                        </option>
                                      ))}
                                    </select>
                                    <button className="button secondary small-button" disabled={noteBusy}>Link source</button>
                                  </form>
                                )}
                              </div>
                            )}
                            <small>Updated {new Date(annotation.updated_at).toLocaleDateString()}</small>
                          </div>
                        </article>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="annotation-library-empty">
                      <BookOpen size={22} />
                      {projectAnnotations.length ? (
                        <p>No saved notes match these filters.</p>
                      ) : (
                        <>
                          <h3>No project notes yet</h3>
                          <p>
                            {!projectTaskSources.length
                              ? canEditProject
                                ? "Add a document or save a paper first, then use New note or Annotate to add notes and highlights."
                                : "Ask a project owner or editor to add a document or save a paper before creating notes."
                              : canCommentOnProject
                                ? "Use New note above to attach a note to a source, or open a paper or document and choose Annotate."
                                : "A collaborator with comment access can use New note or annotate a source to add the first note."}
                          </p>
                          {!projectTaskSources.length && canEditProject && (
                            <div className="empty-state-actions">
                              <button
                                className="button primary small-button"
                                type="button"
                                disabled={uploadingFiles}
                                onClick={() => uploadInputRef.current?.click()}
                              >
                                <Upload size={14} /> {uploadingFiles ? "Uploading…" : "Add document"}
                              </button>
                              <button
                                className="button secondary small-button"
                                type="button"
                                onClick={() => setView("papers")}
                              >
                                <Search size={14} /> Find papers
                              </button>
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  )}
                </section>
              )}

              {view === "papers" && (
                <section className="section-content">
                  <div className="section-heading">
                    <div><h2>Discover literature</h2><p>Search scholarly indexes by topic or meaning; abstracts are semantically ranked when OpenAI is configured.</p></div>
                    <div className="paper-list-density" role="group" aria-label="Paper list density">
                      <button
                        className="button secondary small-button"
                        type="button"
                        aria-pressed={!compactPaperView}
                        onClick={() => setCompactPaperView(false)}
                      >
                        Comfortable
                      </button>
                      <button
                        className="button secondary small-button"
                        type="button"
                        aria-pressed={compactPaperView}
                        onClick={() => setCompactPaperView(true)}
                      >
                        Compact
                      </button>
                    </div>
                  </div>
                  <div className="reference-toolbar">
                    <div className="reference-toolbar-copy">
                      <strong>Reference import/export</strong>
                      <span>Import RIS or BibTeX; duplicates with matching DOIs are skipped.</span>
                    </div>
                    <div className="reference-actions">
                      {canEditProject && <label className="button secondary small-button reference-import-button">
                        {referenceBusy ? <LoaderCircle className="spin" size={14} /> : <Upload size={14} />}
                        Import file
                        <input
                          type="file"
                          accept=".ris,.bib,.bibtex"
                          aria-label="Import RIS or BibTeX bibliography"
                          disabled={referenceBusy}
                          onChange={(event) => {
                            const file = event.currentTarget.files?.[0];
                            if (file) void importReferences(file);
                            event.currentTarget.value = "";
                          }}
                        />
                      </label>}
                      <button
                        className="button secondary small-button"
                        disabled={referenceBusy || !papers.length}
                        onClick={() => void exportReferences("ris")}
                      >
                        <Download size={14} /> Export RIS
                      </button>
                      <button
                        className="button secondary small-button"
                        disabled={referenceBusy || !papers.length}
                        onClick={() => void exportReferences("bibtex")}
                      >
                        <Download size={14} /> Export BibTeX
                      </button>
                    </div>
                  </div>
                  {savedPaperSearches.length > 0 && (
                    <section className="saved-searches">
                      <div className="result-label"><span>Saved searches</span><small>{savedPaperSearches.length} queries</small></div>
                      {savedPaperSearches.map((saved) => (
                        <article className="saved-search-row" key={saved.saved_search_id}>
                          <div className="saved-search-copy">
                            <strong>{saved.query_text}</strong>
                            <small>{saved.api_provider === "openalex" ? "OpenAlex" : "Crossref"}</small>
                            <small className="saved-search-run-status">
                              Last run: {saved.last_checked_at
                                ? new Date(saved.last_checked_at).toLocaleString()
                                : "Not run yet"}
                            </small>
                            <small className="saved-search-run-status">
                              {saved.last_new_result_count == null
                                ? "New results: No saved-search check yet"
                                : `${saved.last_new_result_count} new result${saved.last_new_result_count === 1 ? "" : "s"} on last run`}
                            </small>
                          </div>
                          <label className="saved-search-alert-toggle">
                            <input
                              type="checkbox"
                              checked={saved.alert_enabled}
                              disabled={savedSearchBusy}
                              onChange={(event) => void setSavedSearchAlerts(saved, event.target.checked)}
                            />
                            Alert me
                          </label>
                          <button
                            className="button secondary small-button"
                            disabled={busy}
                            onClick={() => void rerunSavedPaperSearch(saved)}
                          >
                            {busy ? "Searching…" : "Rerun"}
                          </button>
                          <button
                            className="button secondary small-button"
                            disabled={savedSearchBusy}
                            onClick={() => void removeSavedPaperSearch(saved)}
                          >
                            Remove
                          </button>
                        </article>
                      ))}
                    </section>
                  )}
                  {searchHistory.length > 0 && (
                    <section className="saved-searches search-records">
                      <div className="result-label">
                        <span>Search history</span>
                        <small>{searchHistory.length} records</small>
                      </div>
                      {searchHistory.map((record) => (
                        <article className="saved-search-row" key={record.query_id}>
                          <div className="saved-search-copy">
                            <strong>{record.query_text}</strong>
                            <small>
                              {record.api_provider === "openalex" ? "OpenAlex" : "Crossref"} · {new Date(record.searched_at).toLocaleString()} · {record.result_count} results
                            </small>
                            <small>
                              Filters: {Object.entries(record.search_filters)
                                .map(([name, value]) => name === "limit"
                                  ? `Maximum results: ${value}`
                                  : `${name}: ${value}`)
                                .join(" · ") || "Not recorded for this entry"}
                            </small>
                          </div>
                          <button
                            className="button secondary small-button"
                            disabled={busy}
                            onClick={() => void rerunSearchHistory(record)}
                          >
                            {busy ? "Searching…" : "Rerun"}
                          </button>
                        </article>
                      ))}
                    </section>
                  )}
                  <form className="search-form" onSubmit={(event) => void searchPapers(event)}>
                    <Search size={18} />
                    <input value={searchText} onChange={(event) => setSearchText(event.target.value)} placeholder="Search a topic, title, author, or DOI…" minLength={2} />
                    <select value={provider} onChange={(event) => setProvider(event.target.value)} aria-label="Academic search provider">
                      <option value="openalex">OpenAlex</option>
                      <option value="crossref">Crossref</option>
                    </select>
                    <button className="button primary" disabled={busy || searchText.trim().length < 2}>
                      {busy ? <LoaderCircle className="spin" size={16} /> : <Search size={16} />} Search
                    </button>
                  </form>
                  {searchResults && (
                    <div className="result-group">
                      <div className="result-label literature-results-heading">
                        <span>Search results</span>
                        <div className="literature-results-heading-controls">
                          <small>{searchResults.result_count} papers · {searchResults.provider}</small>
                          {searchResults.results.length > 0 && (
                            <label className="literature-results-sort">
                              Sort by
                              <select
                                aria-label="Sort literature search results"
                                value={literatureResultSort}
                                onChange={(event) => {
                                  const value = event.target.value;
                                  if (
                                    value === "relevance"
                                    || value === "year_desc"
                                    || value === "citation_count_desc"
                                  ) {
                                    setLiteratureResultSort(value);
                                  }
                                }}
                              >
                                <option value="relevance">Relevance</option>
                                <option value="year_desc">Newest year</option>
                                <option value="citation_count_desc">Most citations</option>
                              </select>
                            </label>
                          )}
                        </div>
                      </div>
                      <div className="save-search-control">
                        <label>
                          <input
                            type="checkbox"
                            checked={saveSearchAlerts}
                            onChange={(event) => setSaveSearchAlerts(event.target.checked)}
                            aria-label="Enable alerts for this saved search"
                          />
                          Alert me when new results match
                        </label>
                        <button
                          className="button secondary small-button"
                          disabled={savedSearchBusy || savedPaperSearches.some((saved) =>
                            saved.query_text === searchResults.query && saved.api_provider === searchResults.provider
                          )}
                          onClick={() => void savePaperSearch(searchResults)}
                        >
                          {savedPaperSearches.some((saved) =>
                            saved.query_text === searchResults.query && saved.api_provider === searchResults.provider
                          ) ? "Search saved" : "Save search"}
                        </button>
                      </div>
                      {searchResults.results.length ? sortedLiteratureResults.map((paper) => (
                        <PaperCard
                          key={paper.paper_id}
                          paper={paper}
                          canEditProject={canEditProject}
                          canCommentOnProject={canCommentOnProject}
                          alreadySaved={paper.saved}
                          compact={compactPaperView}
                          onSave={() => reviewPaperBeforeSave(paper)}
                        />
                      )) : (
                        <PaperSearchEmptyState
                          provider={searchResults.provider}
                          busy={busy}
                          onTryOtherProvider={(nextProvider) => {
                            setSearchText(searchResults.query);
                            setProvider(nextProvider);
                            void runPaperSearch(searchResults.query, nextProvider);
                          }}
                        />
                      )}
                    </div>
                  )}
                  <details className="systematic-review-disclosure">
                    <summary>
                      <span>
                        <strong>Optional systematic review setup</strong>
                        <small>Define a review question and protocol for coordinated screening.</small>
                      </span>
                    </summary>
                    <section className="systematic-review-card" aria-labelledby="systematic-review-title">
                      <div className="systematic-review-heading">
                        <div>
                          <h3 id="systematic-review-title">Systematic review workspace</h3>
                          <p>Share the review question and protocol with this project’s collaborators.</p>
                        </div>
                        <button
                          className="button secondary small-button"
                          onClick={() => void exportSystematicReview()}
                          disabled={!systematicReview || reviewDirty || referenceBusy}
                          title={reviewDirty ? "Save your review details before exporting." : undefined}
                        >
                          <Download size={14} /> Export review report
                        </button>
                      </div>
                      {reviewLoading && !systematicReview && (
                        <p className="muted compact">Loading the shared review workspace…</p>
                      )}
                      {reviewLoadError && (
                        <div className="systematic-review-error" role="alert">
                          <span>{reviewLoadError}</span>
                          <button
                            className="text-button"
                            onClick={() => setReviewReloadKey((current) => current + 1)}
                          >
                            Retry
                          </button>
                        </div>
                      )}
                      {systematicReview && (
                        <div className="systematic-review-form">
                          <label>
                            Review question
                            <input
                              value={reviewQuestion}
                              onChange={(event) => setReviewQuestion(event.target.value)}
                              maxLength={2_000}
                              placeholder="What question will this review answer?"
                              readOnly={!canEditProject || reviewSaveBusy}
                            />
                          </label>
                          <label>
                            Protocol
                            <textarea
                              value={reviewProtocol}
                              onChange={(event) => setReviewProtocol(event.target.value)}
                              maxLength={20_000}
                              rows={5}
                              placeholder="Record eligibility criteria, screening rules, and other review decisions."
                              readOnly={!canEditProject || reviewSaveBusy}
                            />
                          </label>
                          <WordCount text={reviewProtocol} />
                          <div className="systematic-review-footer">
                            <span>
                              {reviewDirty
                                ? "Unsaved changes"
                                : systematicReview.updated_at
                                  ? `Saved ${new Date(systematicReview.updated_at).toLocaleString()}`
                                  : "No review details saved yet"}
                            </span>
                            <button
                              className="button primary small-button"
                              onClick={() => void saveSystematicReview()}
                              disabled={!canEditProject || reviewLoading || reviewSaveBusy || !reviewDirty}
                            >
                              {reviewSaveBusy ? "Saving…" : "Save review details"}
                            </button>
                          </div>
                          {reviewConflict && (
                            <div className="systematic-review-error" role="alert">
                              <span>This protocol changed in another session. Reload the latest version before saving.</span>
                              <button
                                className="text-button"
                                onClick={() => {
                                  setError("");
                                  setReviewReloadKey((current) => current + 1);
                                }}
                              >
                                Reload latest
                              </button>
                            </div>
                          )}
                          {reviewDirty && (
                            <p className="muted compact">Save your changes before exporting the review report.</p>
                          )}
                        </div>
                      )}
                    </section>
                  </details>
                  <div className="result-group saved-group">
                    <div className="result-label"><span>Saved to this project</span><small>{papers.length} papers</small></div>
                    {papers.length > 0 && (
                      <>
                        <StudyExtractionTable
                          key={project.project_id}
                          papers={papers}
                          canEdit={canEditProject}
                          onSave={savePaperStudyExtraction}
                        />
                        <section className="screening-progress" aria-label="Literature screening progress">
                          <div className="screening-progress-heading">
                            <strong>Screening progress</strong>
                            <span>
                              {reviewedPaperCount} of {papers.length} adjudicated · {reviewerAssessmentCount} reviewer assessments
                            </span>
                          </div>
                          <progress
                            max={Math.max(papers.length, 1)}
                            value={reviewedPaperCount}
                            aria-label={`${reviewedPaperCount} of ${papers.length} papers screened`}
                          />
                          <div className="screening-counts">
                            <span>{screeningCounts.unread} unread</span>
                            <span>{screeningCounts.undecided} undecided</span>
                            <span>{screeningCounts.include} included</span>
                            <span>{screeningCounts.exclude} excluded</span>
                            <span>{screeningDisagreementCount} disagreements</span>
                          </div>
                        </section>
                        <section className="screening-assignee-progress" aria-label="Screening progress by reviewer">
                          <div className="screening-progress-heading">
                            <strong>Reviewer assignments</strong>
                            <span>{unassignedScreeningPaperCount} papers unassigned</span>
                          </div>
                          {screeningAssignmentProgress.length ? (
                            <div className="screening-assignee-list">
                              {screeningAssignmentProgress.map((reviewer) => (
                                <div className="screening-assignee-row" key={reviewer.userId}>
                                  <div className="screening-assignee-heading">
                                    <strong>{reviewer.userName}</strong>
                                    {!reviewer.eligible && <span>Access changed</span>}
                                    <small>
                                      {reviewer.completedCount} of {reviewer.assignedCount} assigned papers screened
                                    </small>
                                  </div>
                                  <progress
                                    max={Math.max(reviewer.assignedCount, 1)}
                                    value={reviewer.completedCount}
                                    aria-label={`${reviewer.userName}: ${reviewer.completedCount} of ${reviewer.assignedCount} assigned papers screened`}
                                  />
                                </div>
                              ))}
                            </div>
                          ) : (
                            <p className="muted compact">No reviewers with commenting or editing access.</p>
                          )}
                        </section>
                      </>
                    )}
                    {papers.length > 0 && (
                      <div className="screening-workbench">
                        <div className="screening-controls screening-workbench-controls">
                          <label>
                            Filter by decision
                            <select
                              value={screeningFilter}
                              onChange={(event) => setScreeningFilter(event.target.value as ScreeningStatusFilter)}
                            >
                              <option value="all">All decisions</option>
                              <option value="unread">Unread</option>
                              <option value="undecided">Undecided</option>
                              <option value="include">Included</option>
                              <option value="exclude">Excluded</option>
                            </select>
                          </label>
                          <label>
                            Publication year
                            <select
                              value={String(screeningYearFilter)}
                              onChange={(event) => {
                                const value = event.target.value;
                                setScreeningYearFilter(value === "all"
                                  ? "all"
                                  : value === "unknown" ? "unknown" : Number(value));
                              }}
                            >
                              <option value="all">All years</option>
                              <option value="unknown">Year unavailable</option>
                              {screeningPublicationYears.map((year) => (
                                <option key={year} value={year}>{year}</option>
                              ))}
                            </select>
                          </label>
                          <label>
                            Search saved papers
                            <input
                              value={screeningQuery}
                              onChange={(event) => setScreeningQuery(event.target.value)}
                              placeholder="Title, author, abstract, DOI…"
                            />
                          </label>
                          <LibraryMetadataFilters
                            kind="papers"
                            filters={paperMetadataFilters}
                            onChange={setPaperMetadataFilters}
                          />
                          <label>
                            Sort by
                            <select
                              value={screeningSort}
                              onChange={(event) => changeScreeningSort(event.target.value as ScreeningSort)}
                            >
                              <option value="saved">Recently saved</option>
                              <option value="title">Title</option>
                              <option value="year_desc">Newest publication year</option>
                              <option value="year_asc">Oldest publication year</option>
                            </select>
                          </label>
                          {hasScreeningFilters(
                            screeningFilter,
                            screeningQuery,
                            screeningYearFilter,
                            paperMetadataFilters,
                          ) && (
                            <button
                              className="button secondary small-button"
                              type="button"
                              onClick={() => {
                                setScreeningFilter("all");
                                setScreeningYearFilter("all");
                                setScreeningQuery("");
                                setPaperMetadataFilters({
                                  tag: "",
                                  metadataKey: "",
                                  metadataValue: "",
                                });
                              }}
                            >
                              Clear filters
                            </button>
                          )}
                          <button
                            className="button secondary small-button"
                            onClick={toggleVisiblePaperSelection}
                            disabled={!visibleScreeningPapers.length}
                          >
                            {allVisibleScreeningPapersSelected ? "Deselect visible" : "Select visible"}
                          </button>
                          <button
                            className="button secondary small-button"
                            onClick={() => void exportScreeningCsv()}
                            disabled={referenceBusy || !papers.length}
                          >
                            <Download size={14} /> Export screening CSV
                          </button>
                        </div>
                        <ActiveFilterSummary
                          filters={screeningFilterLabels(
                            screeningFilter,
                            screeningQuery,
                            screeningYearFilter,
                            paperMetadataFilters,
                          )}
                        />
                        {selectedScreeningCount > 0 && (
                          <div className="bulk-screening-actions">
                            <span>{selectedScreeningCount} selected</span>
                            <button
                              className="button secondary small-button"
                              onClick={() => void exportSelectedReferences("ris")}
                              disabled={referenceBusy}
                            >
                              <Download size={14} /> Export selected RIS
                            </button>
                            <button
                              className="button secondary small-button"
                              onClick={() => void exportSelectedReferences("bibtex")}
                              disabled={referenceBusy}
                            >
                              <Download size={14} /> Export selected BibTeX
                            </button>
                            {canEditProject && (
                              <>
                                <label>
                                  Set project adjudication to
                                  <select
                                    value={bulkScreeningStatus}
                                    onChange={(event) =>
                                      setBulkScreeningStatus(event.target.value as Paper["screening_status"])
                                    }
                                    disabled={screeningBusy}
                                  >
                                    <option value="unread">Unread</option>
                                    <option value="undecided">Undecided</option>
                                    <option value="include">Include</option>
                                    <option value="exclude">Exclude</option>
                                  </select>
                                </label>
                                {bulkScreeningStatus === "exclude" && (
                                  <>
                                  <label>
                                    Exclusion reason
                                    <select
                                      value={bulkExclusionReason}
                                      onChange={(event) =>
                                        setBulkExclusionReason(event.target.value as ScreeningExclusionReason | "")
                                      }
                                      disabled={screeningBusy}
                                    >
                                      <option value="">Choose a reason</option>
                                      {SCREENING_EXCLUSION_REASONS.map((reason) => (
                                        <option key={reason.value} value={reason.value}>{reason.label}</option>
                                      ))}
                                    </select>
                                  </label>
                                    {bulkExclusionReason === "other" && (
                                      <label>
                                        Explain “Other”
                                        <input
                                          value={bulkScreeningNote}
                                          onChange={(event) => setBulkScreeningNote(event.target.value)}
                                          maxLength={500}
                                          placeholder="Required for Other"
                                          disabled={screeningBusy}
                                        />
                                      </label>
                                    )}
                                  </>
                                )}
                                <button
                                  className="button primary small-button"
                                  onClick={() => void bulkUpdatePaperScreening()}
                                  disabled={screeningBusy ||
                                    bulkScreeningStatus === "exclude" && !bulkExclusionReason ||
                                    bulkScreeningStatus === "exclude" && bulkExclusionReason === "other" &&
                                    !bulkScreeningNote.trim()
                                  }
                                >
                                  {screeningBusy ? "Applying…" : "Apply to selected"}
                                </button>
                              </>
                            )}
                            <button
                              className="button secondary small-button"
                              onClick={() => setSelectedPaperIds(new Set())}
                              disabled={referenceBusy || screeningBusy}
                            >
                              Clear selection
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                    {projectDataLoadedId !== project.project_id ? (
                      <p className="muted compact" role="status">Loading saved papers…</p>
                    ) : papers.length ? visibleScreeningPapers.map((paper) => (
                      <Fragment key={paper.paper_id}>
                        <PaperCard
                          paper={paper}
                          saved
                          compact={compactPaperView}
                          canEditProject={canEditProject}
                          canCommentOnProject={canCommentOnProject}
                          selected={selectedPaperIds.has(paper.paper_id)}
                          onSelectionChange={(selected) =>
                            togglePaperSelection(paper.paper_id, selected)
                          }
                          onScreeningChange={canEditProject
                            ? (status, note, reason, action) =>
                              updatePaperScreening(paper, status, note, reason, action)
                            : undefined}
                          currentUserId={user?.user_id ?? null}
                          onReviewerDecisionChange={canEditProject
                            || canCommentOnProject && paper.screening_assignments.some(
                              (assignment) => assignment.user_id === user?.user_id,
                            )
                            ? (status, reason, note) =>
                              updateReviewerScreeningDecision(paper, status, reason, note)
                            : undefined}
                          collaborators={projectCollaborators}
                          onScreeningAssignmentsChange={canEditProject
                            ? (userIds) => updatePaperScreeningAssignments(paper, userIds)
                            : undefined}
                          onMetadataChange={canEditProject
                            ? (tags, metadata) => updatePaperMetadata(paper, tags, metadata)
                            : undefined}
                          onPinChange={canEditProject
                            ? (isPinned) => updatePaperPin(paper, isPinned)
                            : undefined}
                          onRemove={canEditProject ? () => void unsavePaper(paper) : undefined}
                          onAnnotate={() => {
                            setSourceAnnotationFocus(null);
                            if (annotationPaperId !== paper.paper_id) {
                              rememberRecentProjectSource(
                                project.project_id,
                                "paper",
                                paper.paper_id,
                                paper.title,
                              );
                            }
                            setAnnotationPaperId((current) =>
                              current === paper.paper_id ? null : paper.paper_id
                            );
                          }}
                          onSummarize={() => void summarizeProjectSource("paper", paper.paper_id, paper.title)}
                          onImportFullText={canEditProject ? () => void importPaperFullText(paper) : undefined}
                          importingFullText={busy}
                        />
                        {annotationPaperId === paper.paper_id && (
                          <AnnotationEditor
                            key={`annotations-${paper.paper_id}`}
                            projectId={project.project_id}
                            sourceName={paper.title}
                            annotationsPath={`/api/projects/${project.project_id}/papers/${paper.paper_id}/annotations`}
                            sourceText={paper.abstract?.replace(/<[^>]*>/g, "") ?? ""}
                            focusAnnotation={
                              sourceAnnotationFocus?.sourceType === "paper"
                                && sourceAnnotationFocus.sourceId === paper.paper_id
                                ? sourceAnnotationFocus.annotation
                                : null
                            }
                            canComment={project.access_role !== "read"}
                            currentUserId={user?.user_id ?? null}
                            isProjectOwner={project.access_role === "owner"}
                          />
                        )}
                      </Fragment>
                    )) : (
                      <p className="muted compact">
                        {canEditProject
                          ? "Search above and save a result, or import an RIS/BibTeX file. Saved papers will appear here for screening."
                          : "No papers are saved yet. Ask a project editor to save or import references to start screening."}
                      </p>
                    )}
                    {projectDataLoadedId === project.project_id && papers.length > 0 && visibleScreeningPapers.length === 0 && (
                      <p className="muted compact">No saved papers match these filters.</p>
                    )}
                  </div>
                </section>
              )}

              {view === "collections" && (
                <ProjectCollections
                  projectId={project.project_id}
                  documents={documents}
                  papers={papers}
                  canEdit={Boolean(canEditProject)}
                  request={request}
                  onOpenSource={openProjectSource}
                />
              )}

              {view === "assistant" && (
                <section className="assistant-layout">
                  <aside className="conversation-sidebar">
                    <div className="conversation-heading">
                      <span>CONVERSATIONS</span>
                      <button className="icon-button" title="New conversation" onClick={() => {
                        assistantConversationRequestIdRef.current += 1;
                        if (conversation) {
                          setDraft(null);
                          setDraftSavedLocally(false);
                        }
                        setConversation(null);
                        setOpeningConversationId(null);
                        cancelRenameConversation();
                      }}><Plus size={17} /></button>
                    </div>
                    {conversations.map((item) => (
                      <div className="conversation-row" key={item.conversation_id}>
                        {renamingConversationId === item.conversation_id ? (
                          <form
                            className="conversation-rename-form"
                            onSubmit={(event) => void renameConversation(event, item)}
                          >
                            <input
                              aria-label={`Rename conversation ${item.title}`}
                              autoFocus
                              value={conversationTitleDraft}
                              onChange={(event) => setConversationTitleDraft(event.target.value)}
                              onKeyDown={(event) => {
                                if (event.key === "Escape") {
                                  event.preventDefault();
                                  cancelRenameConversation();
                                }
                              }}
                            />
                            <button
                              type="submit"
                              className="conversation-rename-action"
                              aria-label="Save conversation title"
                              title="Save title"
                              disabled={conversationRenameBusy}
                            ><Check size={14} /></button>
                            <button
                              type="button"
                              className="conversation-rename-action"
                              aria-label="Cancel renaming"
                              title="Cancel"
                              onClick={cancelRenameConversation}
                              disabled={conversationRenameBusy}
                            ><X size={14} /></button>
                          </form>
                        ) : (
                          <>
                            <button
                              type="button"
                              className={`conversation-link ${conversation?.conversation_id === item.conversation_id ? "active" : ""}`}
                              aria-current={conversation?.conversation_id === item.conversation_id ? "page" : undefined}
                              aria-busy={openingConversationId === item.conversation_id}
                              aria-label={`Open conversation ${item.title}`}
                              onClick={() => void openConversation(item)}
                            >
                              <MessageSquareText size={15} /><span>{item.title}</span>
                            </button>
                            <button
                              className="conversation-rename-button"
                              aria-label={`Rename ${item.title}`}
                              title="Rename conversation"
                              onClick={() => beginRenameConversation(item)}
                              disabled={conversationRenameBusy}
                            ><Pencil size={13} /></button>
                          </>
                        )}
                      </div>
                    ))}
                    {!conversations.length && <p className="sidebar-empty">Approved conversations appear here.</p>}
                  </aside>
                  <div className="chat-panel">
                    <div className="chat-header">
                      <div><span className="chat-kicker">GROUNDED IN YOUR SOURCES</span><h2>{conversation?.title ?? "Research assistant"}</h2></div>
                      <select value={askMode} onChange={(event) => setAskMode(event.target.value as typeof askMode)} aria-label="Assistant mode">
                        <option value="question">Ask a question</option>
                        <option value="compare">Compare sources</option>
                        <option value="directions">Explore research gaps</option>
                      </select>
                    </div>
                    <div className="chat-messages">
                      {conversation?.messages?.map((message, messageIndex) => (
                        <div className={`message ${message.role}`} key={message.message_id}>
                          <div className="message-label">{message.role === "assistant" ? "FIELDNOTES" : "YOU"}</div>
                          <time className="message-time" dateTime={message.created_at}>
                            {new Date(message.created_at).toLocaleString()}
                          </time>
                          <AnswerContent content={message.content} sources={message.sources} onSourceClick={(source) => openSource(source, `source-${message.message_id}-${message.sources.indexOf(source)}`)} />
                          {message.role === "assistant" && (
                            <>
                              {!!message.sources.length && (
                                <AssistantSourceCards
                                  idPrefix={`source-${message.message_id}`}
                                  label="CITED SOURCES"
                                  sources={message.sources}
                                  onOpen={openSource}
                                  onRevise={(source) => reviseWithoutSource(source, conversation.messages?.slice(0, messageIndex).reverse().find((item) => item.role === "user")?.content ?? "")}
                                />
                              )}
                              <div className="message-footer">
                                <span className="approved-label"><ShieldCheck size={13} /> Human-reviewed</span>
                                {message.sources.length > 0 && isEvidenceComparison(message.content) && (
                                  <button
                                    className="brief-export-button"
                                    disabled={briefExportingMessageId !== null}
                                    onClick={() => void exportResearchBrief(message)}
                                  >
                                    {briefExportingMessageId === message.message_id
                                      ? <LoaderCircle className="spin" size={13} />
                                      : <Download size={13} />}
                                    Export cited brief
                                  </button>
                                )}
                              </div>
                            </>
                          )}
                        </div>
                      ))}
                      {draft && (
                        <div className="draft-review">
                          <div className="review-topline">
                            <span className="pending-dot" /> REVIEW REQUIRED
                            <span>{draftSavedLocally ? "Saved locally" : "Not saved locally"}</span>
                          </div>
                          <AnswerContent content={draft.answer} sources={draft.sources} onSourceClick={(source) => openSource(source, `source-draft-${draft.sources.indexOf(source)}`)} />
                          {!!draft.sources.length && (
                            <AssistantSourceCards
                              key={draft.approval_token}
                              idPrefix="source-draft"
                              label="SOURCES TO REVIEW"
                              sources={draft.sources}
                              onOpen={openSource}
                              onRevise={(source) => reviseWithoutSource(source, draftQuestion)}
                            />
                          )}
                          <div className="review-actions">
                            <button type="button" className="button secondary" onClick={discardCurrentAssistantDraft} disabled={busy}><X size={16} /> Discard</button>
                            <button type="button" className="button secondary" onClick={() => void retryDraft()} disabled={busy}>
                              {busy ? <LoaderCircle className="spin" size={16} /> : <RotateCcw size={16} />} Try another answer
                            </button>
                            <button type="button" className="button approve" onClick={() => void approveDraft()} disabled={busy}>
                              {busy ? <LoaderCircle className="spin" size={16} /> : <Check size={16} />} Approve & save
                            </button>
                          </div>
                        </div>
                      )}
                      {openingConversationId === conversation?.conversation_id && (
                        <p className="chat-history-loading" role="status">Loading conversation history…</p>
                      )}
                      {!conversation?.messages?.length && !draft && (
                        openingConversationId === conversation?.conversation_id ? null : <div className="chat-empty">
                          <div className="empty-icon"><MessageSquareText size={23} /></div>
                          <h3>Think with your sources.</h3>
                          <p>Ask a question, compare saved papers, or explore a potential research direction. Every generated answer waits for your approval before it is saved.</p>
                          <div className="suggestion-row">
                            <button onClick={() => { setAskMode("question"); setQuestion("What are the main findings across my sources?"); }}>Summarize key findings <ArrowUpRight size={14} /></button>
                            <button onClick={() => { setAskMode("directions"); setQuestion("What research directions could follow from these sources?"); }}>Explore next directions <ArrowUpRight size={14} /></button>
                          </div>
                        </div>
                      )}
                    </div>
                    <form className="composer" onSubmit={(event) => void askQuestion(event)}>
                      <details className="assistant-source-picker">
                        <summary>{assistantSources ? `Selected sources (${assistantSources.document_ids.length + assistantSources.paper_ids.length})` : "Sources: automatic"}</summary>
                        <label>
                          <input type="checkbox" checked={assistantSources !== null} onChange={(event) => setAssistantSources(event.target.checked ? allAssistantSources(documents, papers) : null)} />
                          Choose project sources for this question
                        </label>
                        {assistantSources && (
                          <div className="assistant-source-options">
                            <p>Only checked sources will be used. External paper discovery is off.</p>
                            {documents.filter((document) => document.processing_status === "ready").map((document) => (
                              <label key={document.document_id}>
                                <input type="checkbox" checked={assistantSources.document_ids.includes(document.document_id)} onChange={(event) => {
                                  const ids = assistantSources.document_ids.filter((id) => id !== document.document_id);
                                  setAssistantSources({ ...assistantSources, document_ids: event.target.checked ? [...ids, document.document_id] : ids });
                                }} />
                                Document: {document.filename}
                              </label>
                            ))}
                            {papers.map((paper) => (
                              <label key={paper.paper_id}>
                                <input type="checkbox" checked={assistantSources.paper_ids.includes(paper.paper_id)} onChange={(event) => {
                                  const ids = assistantSources.paper_ids.filter((id) => id !== paper.paper_id);
                                  setAssistantSources({ ...assistantSources, paper_ids: event.target.checked ? [...ids, paper.paper_id] : ids });
                                }} />
                                Paper: {paper.title}
                              </label>
                            ))}
                            {!documents.some((document) => document.processing_status === "ready") && !papers.length && (
                              <p>
                                Upload a document and wait for it to be ready, or save a paper from Literature to add a source.
                              </p>
                            )}
                          </div>
                        )}
                      </details>
                      <textarea
                        value={question}
                        onChange={(event) => setQuestion(event.target.value)}
                        onKeyDown={(event) => {
                          if (event.key === "Enter" && !event.shiftKey) {
                            event.preventDefault();
                            event.currentTarget.form?.requestSubmit();
                          }
                        }}
                        placeholder="Ask about your sources, or ask me to find a relevant paper…"
                        rows={2}
                        maxLength={5000}
                        aria-label="Research question"
                      />
                      <div className="composer-bottom">
                        <span><ShieldCheck size={13} /> Answers are drafts until you approve them</span>
                        <button
                          className="button primary send-button"
                          disabled={busy || question.trim().length < 3 || aiUsage?.assistant_prompts_remaining === 0}
                        >
                          {busy ? <LoaderCircle className="spin" size={16} /> : <Send size={15} />}
                          {aiUsage?.assistant_prompts_remaining === 0 ? "Limit reached" : "Generate"}
                        </button>
                      </div>
                    </form>
                  </div>
                </section>
              )}
            </>
          )}
        </div>
        <footer className="app-footer">
          <span>Built for thoughtful research.</span><span>OpenAlex · Crossref · OpenAI</span>
        </footer>
      </main>
    </div>
  );
}

type QuickAccessSourceListProps = {
  label: string;
  sources: QuickAccessSource[];
  pinned: boolean;
  projects: Project[];
  onOpen: (source: QuickAccessSource) => void;
  onTogglePin: (source: QuickAccessSource) => void;
};

function QuickAccessSourceList({
  label,
  sources,
  pinned,
  projects,
  onOpen,
  onTogglePin,
}: QuickAccessSourceListProps) {
  return (
    <nav className="quick-access-list" aria-label={label}>
      <ul>
        {sources.map((source) => {
          const projectName = projects.find(
            (item) => item.project_id === source.project_id,
          )?.project_name ?? source.project_name;
          return (
            <li key={`${source.project_id}:${source.source_type}:${source.source_id}`}>
              <button
                type="button"
                className="quick-access-open"
                title={`Open ${source.source_title} in ${projectName}`}
                onClick={() => onOpen(source)}
              >
                {source.source_type === "document"
                  ? <FileText size={14} />
                  : <Library size={14} />}
                <span>
                  <strong>{source.source_title}</strong>
                  <small>{projectName}</small>
                </span>
              </button>
              <button
                type="button"
                className={`quick-access-pin ${pinned ? "is-pinned" : ""}`}
                aria-label={`${pinned ? "Unpin" : "Pin"} ${source.source_title}`}
                aria-pressed={pinned}
                title={`${pinned ? "Unpin" : "Pin"} this source`}
                onClick={() => onTogglePin(source)}
              >
                <Pin size={13} />
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

type AccountSettingsDialogProps = {
  user: User;
  aiUsage: AIUsageResponse | null;
  processingStatusCounts: {
    processing: number;
    failed: number;
    quotaExceeded: number;
    needsApiKey: number;
  };
  request: <T,>(path: string, options?: RequestInit) => Promise<T>;
  onUserUpdated: (user: User) => void;
  onClose: () => void;
};

function AccountSettingsDialog({
  user,
  aiUsage,
  processingStatusCounts,
  request,
  onUserUpdated,
  onClose,
}: AccountSettingsDialogProps) {
  const [name, setName] = useState(user.name);
  const [username, setUsername] = useState(user.username ?? "");
  const [profilePicture, setProfilePicture] = useState(user.profile_picture);
  const [settingsPage, setSettingsPage] = useState<"profile" | "ai-usage" | "notifications">("profile");
  const [showPasswordEditor, setShowPasswordEditor] = useState(false);
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notificationBusy, setNotificationBusy] = useState(false);
  const [notificationPreferences, setNotificationPreferences] = useState<NotificationPreferences | null>(null);
  const [notificationPreferencesLoading, setNotificationPreferencesLoading] = useState(true);
  const [notificationPreferencesLoadFailed, setNotificationPreferencesLoadFailed] = useState(false);
  const [notificationLoadAttempt, setNotificationLoadAttempt] = useState(0);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    setNotificationPreferencesLoading(true);
    request<NotificationPreferences>("/api/notifications/preferences")
      .then((preferences) => {
        if (active) {
          setNotificationPreferences(preferences);
          setNotificationPreferencesLoadFailed(false);
        }
      })
      .catch((cause: unknown) => {
        if (active) {
          setNotificationPreferencesLoadFailed(true);
          setError(cause instanceof Error
            ? cause.message
            : "Could not load notification preferences.");
        }
      })
      .finally(() => {
        if (active) setNotificationPreferencesLoading(false);
      });
    return () => {
      active = false;
    };
  }, [request, notificationLoadAttempt]);

  async function saveNotificationPreferences(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!notificationPreferences) return;
    setNotificationBusy(true);
    setError("");
    setNotice("");
    try {
      const saved = await request<NotificationPreferences>("/api/notifications/preferences", {
        method: "PUT",
        body: jsonBody(notificationPreferences),
      });
      setNotificationPreferences(saved);
      setNotice("Notification preferences saved.");
    } catch (cause) {
      setError(cause instanceof Error
        ? cause.message
        : "Could not save notification preferences.");
    } finally {
      setNotificationBusy(false);
    }
  }

  const notificationOptions: Array<{
    key: keyof NotificationPreferences;
    label: string;
    description: string;
  }> = [
    { key: "project_invitations", label: "Project invitations", description: "When someone invites you to a project." },
    { key: "invitation_responses", label: "Invitation responses", description: "When a collaborator accepts or declines your invitation." },
    { key: "direct_messages", label: "Direct messages", description: "When someone sends you a private message." },
    { key: "saved_search_alerts", label: "Saved-search alerts", description: "When a saved literature search finds new results." },
    { key: "annotation_mentions", label: "Note mentions", description: "When a collaborator mentions you in a project note." },
    { key: "task_assignments", label: "Task assignments", description: "When a collaborator assigns or reassigns a task to you." },
  ];

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const updated = await request<User>("/api/auth/profile", {
        method: "PATCH",
        body: jsonBody({ name, username, profile_picture: profilePicture }),
      });
      onUserUpdated(updated);
      setName(updated.name);
      setUsername(updated.username ?? "");
      setProfilePicture(updated.profile_picture);
      setNotice("Profile settings saved.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save your profile.");
    } finally {
      setBusy(false);
    }
  }

  async function updateProfilePicture(file: File | undefined) {
    if (!file) return;
    setError("");
    try {
      setProfilePicture(await createProfilePicture(file));
      setNotice("Profile picture ready. Save profile settings to apply it.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load this image.");
    }
  }

  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    setBusy(true);
    setError("");
    setNotice("");
    const form = new FormData(formElement);
    try {
      await request<{ message: string }>("/api/auth/password", {
        method: "POST",
        body: jsonBody({
          current_password: form.get("current_password"),
          new_password: form.get("new_password"),
        }),
      });
      formElement.reset();
      setShowPasswordEditor(false);
      setNotice("Password changed successfully.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not change your password.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="modal-backdrop" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <section className="modal-card settings-modal" role="dialog" aria-modal="true" aria-labelledby="account-settings-title">
        <div className="modal-heading">
          <div>
            <p className="eyebrow">YOUR ACCOUNT</p>
            <h2 id="account-settings-title">Profile & settings</h2>
          </div>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Close settings">
            <X size={18} />
          </button>
        </div>
        {error && <Notice kind="error" text={error} />}
        {notice && <Notice kind="success" text={notice} />}
        <div className="settings-layout">
          <nav className="settings-nav" aria-label="Settings pages">
            <button
              className={settingsPage === "profile" ? "active" : ""}
              type="button"
              aria-current={settingsPage === "profile" ? "page" : undefined}
              onClick={() => setSettingsPage("profile")}
            >
              Profile
            </button>
            <button
              className={settingsPage === "ai-usage" ? "active" : ""}
              type="button"
              aria-current={settingsPage === "ai-usage" ? "page" : undefined}
              onClick={() => setSettingsPage("ai-usage")}
            >
              AI usage
            </button>
            <button
              className={settingsPage === "notifications" ? "active" : ""}
              type="button"
              aria-current={settingsPage === "notifications" ? "page" : undefined}
              onClick={() => setSettingsPage("notifications")}
            >
              Notifications
            </button>
          </nav>
          <div className="settings-page">
        {settingsPage === "profile" ? (
          <>
        <form className="stack-form settings-profile-form" onSubmit={(event) => void saveProfile(event)}>
          <div className="settings-section-heading">
            <h3>Profile</h3>
            <p>Update how you appear in Fieldnotes.</p>
          </div>
          <div className="profile-picture-control">
            <span className="avatar profile-picture-preview">
              {profilePicture
                ? <img src={profilePicture} alt="Profile preview" />
                : name.slice(0, 1).toUpperCase()}
            </span>
            <div>
              <label className="button secondary small-button profile-picture-upload">
                Choose picture
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(event) => {
                    void updateProfilePicture(event.currentTarget.files?.[0]);
                    event.currentTarget.value = "";
                  }}
                />
              </label>
              {profilePicture && (
                <button
                  className="text-button profile-picture-remove"
                  type="button"
                  onClick={() => {
                    if (!confirmDestructiveAction(
                      "Remove",
                      "profile picture",
                      "This clears it from your profile when you save profile settings.",
                    )) return;
                    setProfilePicture(null);
                  }}
                >
                  Remove picture
                </button>
              )}
              <small>JPEG, PNG, or WebP. Images are cropped and resized before upload.</small>
            </div>
          </div>
          <label>
            Email
            <input value={user.email} readOnly />
            <span className="field-note">Your sign-in email cannot be changed here.</span>
          </label>
          <label>
            Username
            <input
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              required
              minLength={3}
              maxLength={32}
              pattern="([A-Za-z0-9._]|-)+"
              autoComplete="username"
            />
          </label>
          <label>
            Display name
            <input value={name} onChange={(event) => setName(event.target.value)} required maxLength={120} />
          </label>
          <button className="button primary" disabled={busy}>
            {busy ? "Saving…" : "Save profile"}
          </button>
        </form>

        <section className="settings-password">
          <div className="settings-section-heading">
            <h3>Password</h3>
            <p>Passwords are securely hashed and cannot be viewed. You can change yours below.</p>
          </div>
          {!showPasswordEditor ? (
            <button
              className="button secondary small-button"
              type="button"
              onClick={() => {
                setError("");
                setNotice("");
                setShowPasswordEditor(true);
              }}
            >
              Change password
            </button>
          ) : (
            <form className="stack-form" onSubmit={(event) => void changePassword(event)}>
              <label>
                Current password
                <span className="password-input-wrap">
                  <input name="current_password" type={showCurrentPassword ? "text" : "password"} required autoComplete="current-password" />
                  <button
                    className="password-toggle"
                    type="button"
                    aria-label={showCurrentPassword ? "Hide current password" : "Show current password"}
                    onClick={() => setShowCurrentPassword((visible) => !visible)}
                  >
                    {showCurrentPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </span>
              </label>
              <label>
                New password <span className="field-note">12+ characters; avoid common passwords</span>
                <span className="password-input-wrap">
                  <input name="new_password" type={showNewPassword ? "text" : "password"} required minLength={12} maxLength={128} autoComplete="new-password" />
                  <button
                    className="password-toggle"
                    type="button"
                    aria-label={showNewPassword ? "Hide new password" : "Show new password"}
                    onClick={() => setShowNewPassword((visible) => !visible)}
                  >
                    {showNewPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </span>
              </label>
              <div className="settings-actions">
                <button className="button primary small-button" disabled={busy}>{busy ? "Updating…" : "Update password"}</button>
                <button className="button secondary small-button" type="button" onClick={() => setShowPasswordEditor(false)}>Cancel</button>
              </div>
            </form>
          )}
        </section>
          </>
        ) : settingsPage === "ai-usage" ? (
        <section className="settings-usage">
          <div className="settings-section-heading">
            <h3>AI usage</h3>
            <p>Daily allowances reset at 00:00 UTC.</p>
          </div>
          <div className="ai-usage-panel settings-usage-panel" aria-label="Daily AI allowance and processing status">
            {aiUsage ? (
              <div className="ai-usage-metrics">
                <UsageMeter
                  label="Assistant prompts"
                  detail="Shared by IP address"
                  used={aiUsage.assistant_prompts_used}
                  limit={aiUsage.assistant_prompts_limit}
                  remaining={`${aiUsage.assistant_prompts_remaining.toLocaleString()} remaining`}
                />
                <UsageMeter
                  label="Embedding tokens"
                  detail="Estimated · per account"
                  used={aiUsage.embedding_tokens_used}
                  limit={aiUsage.embedding_tokens_limit}
                  remaining={`${aiUsage.embedding_tokens_remaining.toLocaleString()} remaining`}
                />
              </div>
            ) : (
              <p className="ai-usage-unavailable">Daily AI allowance is unavailable.</p>
            )}
            <div className="processing-summary" aria-live="polite">
              <strong>Document processing</strong>
              <span>{processingStatusCounts.processing} processing</span>
              <span>{processingStatusCounts.failed} failed</span>
              <span>{processingStatusCounts.quotaExceeded} at AI allowance limit</span>
              <span>{processingStatusCounts.needsApiKey} waiting for API key</span>
            </div>
            <p className="ai-usage-note">
              Embedding usage includes uploads, open-access imports, and reprocessing.
            </p>
          </div>
        </section>
        ) : (
        <form
          className="settings-notifications"
          onSubmit={(event) => void saveNotificationPreferences(event)}
          aria-busy={notificationPreferences === null || notificationBusy}
        >
          <div className="settings-section-heading">
            <h3>In-app notifications</h3>
            <p>Choose which project events appear in your inbox. Existing notifications are not removed.</p>
          </div>
          {notificationPreferences ? (
            <>
              <div className="notification-preference-list">
                {notificationOptions.map((option) => (
                  <label className="notification-preference" key={option.key}>
                    <span>
                      <strong>{option.label}</strong>
                      <small>{option.description}</small>
                    </span>
                    <input
                      type="checkbox"
                      checked={notificationPreferences[option.key]}
                      disabled={notificationBusy}
                      onChange={(event) => {
                        const checked = event.currentTarget.checked;
                        setNotificationPreferences((current) => current
                          ? { ...current, [option.key]: checked }
                          : current);
                      }}
                    />
                  </label>
                ))}
              </div>
              <button className="button primary small-button" disabled={notificationBusy}>
                {notificationBusy ? "Saving…" : "Save notification preferences"}
              </button>
            </>
          ) : (
            notificationPreferencesLoading ? (
              <p className="notification-preferences-loading">Loading notification preferences…</p>
            ) : notificationPreferencesLoadFailed ? (
              <div className="notification-preferences-loading">
                <p>Notification preferences could not be loaded.</p>
                <button
                  type="button"
                  className="button secondary small-button"
                  onClick={() => {
                    setError("");
                    setNotificationPreferencesLoading(true);
                    setNotificationLoadAttempt((attempt) => attempt + 1);
                  }}
                >
                  Retry
                </button>
              </div>
            ) : null
          )}
        </form>
        )}
          </div>
        </div>
      </section>
    </div>
  );
}

async function createProfilePicture(file: File): Promise<string> {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    throw new Error("Choose a JPEG, PNG, or WebP image.");
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error("Choose an image smaller than 10 MB.");
  }
  const image = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const context = canvas.getContext("2d");
  if (!context) {
    image.close();
    throw new Error("Your browser could not process this image.");
  }
  const scale = Math.max(256 / image.width, 256 / image.height);
  const width = image.width * scale;
  const height = image.height * scale;
  context.drawImage(image, (256 - width) / 2, (256 - height) / 2, width, height);
  image.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.82));
  if (!blob || blob.size > 512 * 1024) {
    throw new Error("Could not resize the image to the supported size.");
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => typeof reader.result === "string"
      ? resolve(reader.result)
      : reject(new Error("Could not read the resized image."));
    reader.onerror = () => reject(new Error("Could not read the resized image."));
    reader.readAsDataURL(blob);
  });
}

function UsageMeter({
  label,
  detail,
  used,
  limit,
  remaining,
}: {
  label: string;
  detail: string;
  used: number;
  limit: number;
  remaining: string;
}) {
  const percentage = Math.min(100, Math.max(0, (used / limit) * 100));
  return (
    <div className="ai-usage-meter">
      <div className="ai-usage-meter-label">
        <span><strong>{label}</strong><small>{detail}</small></span>
        <b>{remaining}</b>
      </div>
      <div
        className="ai-usage-track"
        role="progressbar"
        aria-label={`${label} used`}
        aria-valuemin={0}
        aria-valuemax={limit}
        aria-valuenow={Math.min(used, limit)}
      >
        <span style={{ width: `${percentage}%` }} />
      </div>
      <small>{used.toLocaleString()} of {limit.toLocaleString()} used</small>
    </div>
  );
}

function isEvidenceComparison(content: string): boolean {
  return /^\|\s*Source\s*\|\s*Research question\s*\|\s*Methods\s*\|\s*Sampling\s*\|\s*Findings\s*\|\s*Limitations\s*\|\s*Citations\s*\|$/m.test(content);
}

function AssistantSourceCards({
  idPrefix,
  label,
  sources,
  onOpen,
  onRevise,
}: {
  idPrefix: string;
  label: string;
  sources: Source[];
  onOpen: (source: Source, cardId: string) => void;
  onRevise: (source: Source) => void;
}) {
  const [flagged, setFlagged] = useState<Set<number>>(() => new Set());
  return (
    <div className="source-list">
      <span className="source-list-label">{label} · Flags are temporary</span>
      {sources.map((source, index) => {
        const cardId = `${idPrefix}-${index}`;
        return (
          <article className="source-card" key={`${source.kind}-${source.source_id}-${index}`} id={cardId} tabIndex={-1}>
            <span className="source-index">S{index + 1}</span>
            <div className="source-card-content">
              <strong>{source.title}</strong>
              {source.page_number && <span className="source-page">PDF · page {source.page_number}</span>}
              <p>{source.excerpt}</p>
              {source.kind === "document" && source.document_id && (
                <button type="button" className="source-open-button" onClick={() => onOpen(source, cardId)}>
                  {source.page_number ? `Open page ${source.page_number}` : "Open passage"}
                </button>
              )}
              {source.kind === "paper" && source.paper_url && (
                <a className="source-open-button" href={source.paper_url} target="_blank" rel="noreferrer">Open paper <ArrowUpRight size={12} /></a>
              )}
              <div className="source-review-actions">
                <button type="button" aria-pressed={flagged.has(index)} onClick={() => setFlagged((current) => {
                  const next = new Set(current);
                  if (next.has(index)) next.delete(index);
                  else next.add(index);
                  return next;
                })}>{flagged.has(index) ? "Flagged weak" : "Flag weak"}</button>
                <button type="button" onClick={() => onRevise(source)}>Revise without this source</button>
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
}

function AnswerContent({
  content,
  sources,
  onSourceClick,
}: {
  content: string;
  sources: Source[];
  onSourceClick: (source: Source) => void;
}) {
  const passageRef = useRef<HTMLDivElement>(null);
  const [copyFeedback, setCopyFeedback] = useState<{
    kind: "copying" | "success" | "error";
    message: string;
  } | null>(null);
  const matrixRows = parseComparisonMatrix(content);

  async function copySelectedPassage() {
    const passageContainer = passageRef.current;
    const selectedText = passageContainer
      ? selectedTextWithin(passageContainer, window.getSelection())
      : null;
    if (!selectedText) {
      setCopyFeedback({ kind: "error", message: "Select answer text before copying." });
      return;
    }

    const copyText = formatAnswerPassageWithSources(selectedText, sources);
    if (!copyText) {
      setCopyFeedback({
        kind: "error",
        message: "Include at least one [S#] citation in your selection to copy its source reference.",
      });
      return;
    }

    setCopyFeedback({ kind: "copying", message: "Copying passage…" });
    try {
      await copyTextToClipboard(copyText);
      setCopyFeedback({ kind: "success", message: "Passage and citation copied." });
    } catch (cause) {
      setCopyFeedback({
        kind: "error",
        message: cause instanceof Error
          && cause.message === "Clipboard access is unavailable in this browser."
          ? cause.message
          : "Could not copy the passage. Check browser clipboard permissions and try again.",
      });
    }
  }

  const copyTools = sources.length > 0 && (
    <div className="answer-copy-tools">
      <button
        type="button"
        className="brief-export-button"
        disabled={copyFeedback?.kind === "copying"}
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => void copySelectedPassage()}
      >
        <Copy size={13} aria-hidden="true" />
        Copy selected passage + citation
      </button>
      <span className="answer-copy-hint">Include its [S#] citation in your selection.</span>
      {copyFeedback && (
        <span
          className={`answer-copy-feedback${copyFeedback.kind === "error" ? " error" : ""}`}
          role={copyFeedback.kind === "error" ? "alert" : "status"}
        >
          {copyFeedback.message}
        </span>
      )}
    </div>
  );

  if (matrixRows) {
    const headers = [
      "Source",
      "Research question",
      "Methods",
      "Sampling",
      "Findings",
      "Limitations",
      "Citations",
    ];
    return (
      <div className="answer-content-with-copy">
        <div
          className="comparison-matrix-wrap"
          ref={passageRef}
          onMouseUp={() => setCopyFeedback(null)}
          onKeyUp={() => setCopyFeedback(null)}
        >
          <table className="comparison-matrix">
            <caption>Evidence comparison matrix</caption>
            <thead><tr>{headers.map((header) => <th key={header}>{header}</th>)}</tr></thead>
            <tbody>
              {matrixRows.map((row, rowIndex) => (
                <tr key={`${row[0]}-${rowIndex}`}>
                  {row.map((cell, cellIndex) => (
                    <td key={cellIndex}>
                      {renderCitedText(cell, sources, onSourceClick)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {copyTools}
      </div>
    );
  }
  return (
    <div className="answer-content-with-copy">
      <div
        className="message-content"
        ref={passageRef}
        onMouseUp={() => setCopyFeedback(null)}
        onKeyUp={() => setCopyFeedback(null)}
      >
        {renderCitedText(content, sources, onSourceClick)}
      </div>
      {copyTools}
    </div>
  );
}

function parseComparisonMatrix(content: string): string[][] | null {
  const lines = content.split("\n");
  const expectedHeader =
    "| Source | Research question | Methods | Sampling | Findings | Limitations | Citations |";
  if (lines[0] !== expectedHeader) return null;
  const rows = lines.slice(2).map((line) => line.split("|").slice(1, -1).map((cell) => cell.trim()));
  return rows.length && rows.every((row) => row.length === 7) ? rows : null;
}

function renderCitedText(
  content: string,
  sources: Source[],
  onSourceClick: (source: Source) => void,
) {
  return content.split(/(\[S\d+\]|\[Missing evidence\])/g).map((part, index) => {
    const citation = /^\[S(\d+)\]$/.exec(part);
    const source = citation ? sources[Number(citation[1]) - 1] : undefined;
    if (source) {
      return (
        <button
          className="citation-ref"
          key={`${part}-${index}`}
          onClick={() => onSourceClick(source)}
          type="button"
          aria-label={`Open cited source ${citation?.[1]}`}
        >
          {part}
        </button>
      );
    }
    if (part === "[Missing evidence]") {
      return <span className="missing-evidence" key={index}>Missing evidence</span>;
    }
    return <Fragment key={index}>{part}</Fragment>;
  });
}

function DocumentPdfPreview({
  documentId,
  pageNumber,
}: {
  documentId: string;
  pageNumber: number | null;
}) {
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [zoom, setZoom] = useState(100);
  const [pdfPageNumber, setPdfPageNumber] = useState(() => normalizePdfPageNumber(pageNumber));
  const [pageNumberInput, setPageNumberInput] = useState(() => String(normalizePdfPageNumber(pageNumber)));
  const [pageNumberError, setPageNumberError] = useState("");
  const pageNumberInputId = useId();
  const pageNumberErrorId = useId();

  useEffect(() => {
    let active = true;
    let objectUrl: string | null = null;
    setPdfUrl(null);
    setError("");
    fetchPdfObjectUrl(`/api/documents/${documentId}/download`)
      .then((url) => {
        objectUrl = url;
        if (active) setPdfUrl(url);
        else URL.revokeObjectURL(url);
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : "Could not load the original PDF.");
      });
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [documentId]);

  useEffect(() => {
    const initialPage = normalizePdfPageNumber(pageNumber);
    setPdfPageNumber(initialPage);
    setPageNumberInput(String(initialPage));
    setPageNumberError("");
  }, [documentId, pageNumber]);

  function navigateToPdfPage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const requestedPage = parsePdfPageNumber(pageNumberInput);
    if (requestedPage === null) {
      setPageNumberError("Enter a whole page number greater than 0.");
      return;
    }

    setPdfPageNumber(requestedPage);
    setPageNumberInput(String(requestedPage));
    setPageNumberError("");
  }

  return (
    <details className="citation-pdf-preview" open={pageNumber !== null}>
      <summary>
        {pageNumber !== null || pdfPageNumber !== 1
          ? `Original PDF · page ${pdfPageNumber}`
          : "View original PDF"}
      </summary>
      {error && <p className="inline-error">{error}</p>}
      {!error && !pdfUrl && <p className="muted compact">Loading original PDF…</p>}
      {pdfUrl && (
        <>
          <div className="reader-scale-controls document-pdf-zoom-controls" role="group" aria-label="PDF zoom">
            <span className="reader-scale-label">PDF zoom</span>
            <button
              className="button secondary small-button"
              type="button"
              aria-label="Zoom out PDF"
              disabled={zoom <= PDF_ZOOM_MIN}
              onClick={() => setZoom((current) => adjustPdfZoom(current, -1))}
            >
              <Minus size={13} />
            </button>
            <output aria-live="polite">{zoom}%</output>
            <button
              className="button secondary small-button"
              type="button"
              aria-label="Zoom in PDF"
              disabled={zoom >= PDF_ZOOM_MAX}
              onClick={() => setZoom((current) => adjustPdfZoom(current, 1))}
            >
              <Plus size={13} />
            </button>
            <button
              className="button secondary small-button"
              type="button"
              aria-label="Reset PDF zoom"
              disabled={zoom === 100}
              onClick={() => setZoom(100)}
            >
              Reset
            </button>
          </div>
          <form
            className="document-pdf-page-controls"
            aria-label="PDF page navigation"
            noValidate
            onSubmit={navigateToPdfPage}
          >
            <label htmlFor={pageNumberInputId}>Page number</label>
            <input
              id={pageNumberInputId}
              type="number"
              min={1}
              step={1}
              value={pageNumberInput}
              aria-invalid={pageNumberError ? "true" : undefined}
              aria-describedby={pageNumberError ? pageNumberErrorId : undefined}
              onChange={(event) => {
                setPageNumberInput(event.target.value);
                setPageNumberError("");
              }}
            />
            <button className="button secondary small-button" type="submit" aria-label="Go to PDF page">
              Go
            </button>
            {pageNumberError && (
              <p className="document-pdf-page-error" id={pageNumberErrorId} role="alert">
                {pageNumberError}
              </p>
            )}
          </form>
          <iframe
            title="Original research document"
            src={buildDocumentPdfSource(pdfUrl, pdfPageNumber, zoom)}
          />
        </>
      )}
    </details>
  );
}

function Notice({ kind, text, onClose }: { kind: "error" | "success"; text: string; onClose?: () => void }) {
  return (
    <div className={`notice ${kind}`} role={kind === "error" ? "alert" : "status"}>
      {kind === "error" ? <AlertCircle size={16} /> : <Check size={16} />}
      <span>{text}</span>
      {onClose && <button className="icon-button" onClick={onClose} aria-label="Dismiss"><X size={15} /></button>}
    </div>
  );
}

function TabButton({
  active,
  onClick,
  icon,
  children,
  shortcut,
  ariaKeyShortcuts,
}: {
  active: boolean;
  onClick: () => void;
  icon: ReactNode;
  children: ReactNode;
  shortcut?: string;
  ariaKeyShortcuts?: string;
}) {
  return (
    <button
      type="button"
      aria-current={active ? "page" : undefined}
      className={`tab-button ${active ? "active" : ""}`}
      aria-keyshortcuts={ariaKeyShortcuts}
      title={shortcut ? `Shortcut: ${shortcut}` : undefined}
      onClick={onClick}
    >
      {icon}{children}
    </button>
  );
}

export function PaperSearchEmptyState({
  provider,
  busy,
  onTryOtherProvider,
}: {
  provider: string;
  busy: boolean;
  onTryOtherProvider: (provider: "openalex" | "crossref") => void;
}) {
  const nextProvider = provider === "openalex" ? "crossref" : "openalex";
  const nextProviderLabel = nextProvider === "openalex" ? "OpenAlex" : "Crossref";
  return (
    <EmptyState
      icon={<Search size={21} />}
      title="No results found"
      text="Try a broader query or search with the other provider."
      action={(
        <button
          className="button secondary small-button"
          type="button"
          disabled={busy}
          onClick={() => onTryOtherProvider(nextProvider)}
        >
          Search with {nextProviderLabel}
        </button>
      )}
    />
  );
}

function EmptyState({
  icon,
  title,
  text,
  action,
}: {
  icon: ReactNode;
  title: string;
  text: string;
  action?: ReactNode;
}) {
  return (
    <div className="empty-state">
      <div className="empty-icon">{icon}</div>
      <h3>{title}</h3>
      <p>{text}</p>
      {action && <div className="empty-state-actions">{action}</div>}
    </div>
  );
}

function StatusPill({ status }: { status: DocumentStatus }) {
  const presentation = getDocumentStatusPresentation(status);
  return (
    <span className={`status-pill status-${status}`} aria-label={presentation.label} title={presentation.label}>
      {["uploading", "processing"].includes(status) && <LoaderCircle size={12} className="spin" />}
      {presentation.state === "attention" && <AlertCircle size={12} />}
      {presentation.label}
    </span>
  );
}

function DocumentStatusMessage({
  filename,
  status,
  error,
  canRetry,
}: {
  filename: string;
  status: DocumentStatus;
  error: string | null;
  canRetry: boolean;
}) {
  const presentation = getDocumentStatusPresentation(status, error, canRetry);
  return (
    <div className="document-status-message">
      <small className={`document-status-detail ${presentation.state === "attention" ? "inline-error" : ""}`}>
        {presentation.detail}
      </small>
      {presentation.state === "attention" && (
        <CopyErrorDetailsButton
          details={[
            `File: ${filename}`,
            `Status: ${presentation.label}`,
            `Details: ${presentation.detail}`,
          ].join("\n")}
        />
      )}
    </div>
  );
}

export function PaperCard({
  paper,
  saved = false,
  alreadySaved = false,
  compact = false,
  canEditProject,
  canCommentOnProject,
  onSave,
  onRemove,
  onPinChange,
  onAnnotate,
  onSummarize,
  onScreeningChange,
  currentUserId,
  onReviewerDecisionChange,
  collaborators = [],
  onScreeningAssignmentsChange,
  onMetadataChange,
  selected = false,
  onSelectionChange,
  onImportFullText,
  importingFullText,
}: {
  paper: Paper;
  saved?: boolean;
  alreadySaved?: boolean;
  compact?: boolean;
  canEditProject: boolean;
  canCommentOnProject: boolean;
  onSave?: () => void;
  onRemove?: () => void;
  onPinChange?: (isPinned: boolean) => Promise<void>;
  onAnnotate?: () => void;
  onSummarize?: () => void;
  onScreeningChange?: (
    status: Paper["screening_status"],
    note: string,
    reason: ScreeningExclusionReason | null,
    action: "save" | "undo",
  ) => Promise<boolean>;
  currentUserId?: string | null;
  onReviewerDecisionChange?: (
    status: PaperScreeningDecision["screening_status"],
    reason: ScreeningExclusionReason | null,
    note: string,
  ) => Promise<PaperScreeningDecision>;
  collaborators?: ProjectCollaborator[];
  onScreeningAssignmentsChange?: (userIds: string[]) => Promise<PaperScreeningAssignment[]>;
  onMetadataChange?: (tags: string[], metadata: Record<string, string>) => Promise<void>;
  selected?: boolean;
  onSelectionChange?: (selected: boolean) => void;
  onImportFullText?: () => void;
  importingFullText?: boolean;
}) {
  const [screeningStatus, setScreeningStatus] = useState(paper.screening_status);
  const [screeningNote, setScreeningNote] = useState(paper.screening_note);
  const [screeningReason, setScreeningReason] = useState<ScreeningExclusionReason | "">(
    paper.screening_exclusion_reason ?? "",
  );
  const [screeningUndo, setScreeningUndo] = useState<{
    previous: ProjectAdjudicationSnapshot;
    applied: ProjectAdjudicationSnapshot;
  } | null>(null);
  const [screeningAction, setScreeningAction] = useState<"save" | "undo" | null>(null);
  const [screeningActionError, setScreeningActionError] = useState("");
  const [reviewerStatus, setReviewerStatus] = useState<PaperScreeningDecision["screening_status"] | "">("");
  const [reviewerReason, setReviewerReason] = useState<ScreeningExclusionReason | "">("");
  const [reviewerNote, setReviewerNote] = useState("");
  const [reviewerDirty, setReviewerDirty] = useState(false);
  const [reviewerSaving, setReviewerSaving] = useState(false);
  const [reviewerError, setReviewerError] = useState("");
  const [copyFeedback, setCopyFeedback] = useState<{
    kind: "success" | "error";
    message: string;
  } | null>(null);
  const [pinSaving, setPinSaving] = useState(false);
  const [pinError, setPinError] = useState("");
  const [abstractExpanded, setAbstractExpanded] = useState(false);
  const [assignmentIds, setAssignmentIds] = useState(
    paper.screening_assignments.map((assignment) => assignment.user_id),
  );
  const [assignmentSaving, setAssignmentSaving] = useState(false);
  const [assignmentError, setAssignmentError] = useState("");
  const myDecision = paper.screening_decisions.find((decision) => decision.user_id === currentUserId);
  const assignmentOptions = useMemo(() => {
    const options = collaborators.filter((collaborator) => collaborator.role !== "read");
    const optionIds = new Set(options.map((collaborator) => collaborator.user_id));
    for (const assignment of paper.screening_assignments) {
      if (optionIds.has(assignment.user_id)) continue;
      const currentCollaborator = collaborators.find(
        (collaborator) => collaborator.user_id === assignment.user_id,
      );
      options.push({
        user_id: assignment.user_id,
        username: assignment.username ?? "",
        name: currentCollaborator?.name ?? assignment.user_name,
        role: "read",
      });
    }
    return options;
  }, [collaborators, paper.screening_assignments]);
  const currentAssignmentIds = paper.screening_assignments
    .map((assignment) => assignment.user_id)
    .sort();
  const selectedAssignmentIds = [...assignmentIds].sort();
  const assignmentSelectionChanged = currentAssignmentIds.length !== selectedAssignmentIds.length
    || currentAssignmentIds.some((userId, index) => userId !== selectedAssignmentIds[index]);
  const paperDoi = paperDoiForClipboard(paper);
  const missingCitationDetails = getMissingPaperCitationDetails(paper);
  const paperAbstract = preparePaperAbstract(paper.abstract);
  const abstractId = useId();

  async function copyPaperText(value: string, label: "citation" | "DOI" | "title and citation") {
    setCopyFeedback(null);
    try {
      await copyTextToClipboard(value);
      setCopyFeedback({ kind: "success", message: `${label} copied to clipboard.` });
    } catch (cause) {
      setCopyFeedback({
        kind: "error",
        message: cause instanceof Error
          && cause.message === "Clipboard access is unavailable in this browser."
          ? cause.message
          : `Could not copy ${label.toLowerCase()}. Check browser clipboard permissions and try again.`,
      });
    }
  }

  async function togglePaperPin() {
    if (!onPinChange || pinSaving) return;
    setPinSaving(true);
    setPinError("");
    try {
      await onPinChange(!paper.is_pinned);
    } catch (cause) {
      setPinError(cause instanceof Error ? cause.message : "Could not update this paper's pin.");
    } finally {
      setPinSaving(false);
    }
  }

  useEffect(() => {
    setScreeningStatus(paper.screening_status);
    setScreeningNote(paper.screening_note);
    setScreeningReason(paper.screening_exclusion_reason ?? "");
    setScreeningUndo((current) =>
      current && matchesProjectAdjudication(paper, current.applied) ? current : null,
    );
  }, [paper.screening_status, paper.screening_note, paper.screening_exclusion_reason]);

  useEffect(() => {
    setAssignmentIds(paper.screening_assignments.map((assignment) => assignment.user_id));
  }, [paper.screening_assignments]);

  useEffect(() => {
    if (reviewerDirty) return;
    setReviewerStatus(myDecision?.screening_status ?? "");
    setReviewerReason(myDecision?.exclusion_reason ?? "");
    setReviewerNote(myDecision?.screening_note ?? "");
  }, [
    currentUserId,
    myDecision?.screening_note,
    myDecision?.screening_status,
    myDecision?.exclusion_reason,
    reviewerDirty,
  ]);

  async function saveProjectAdjudication() {
    if (!onScreeningChange || screeningAction) return;
    const previous: ProjectAdjudicationSnapshot = {
      screening_status: paper.screening_status,
      screening_note: paper.screening_note,
      screening_exclusion_reason: paper.screening_exclusion_reason,
    };
    const applied: ProjectAdjudicationSnapshot = {
      screening_status: screeningStatus,
      screening_note: screeningNote,
      screening_exclusion_reason:
        screeningStatus === "exclude" && screeningReason ? screeningReason : null,
    };
    setScreeningAction("save");
    setScreeningActionError("");
    setScreeningUndo({ previous, applied });
    try {
      if (!await onScreeningChange(
        applied.screening_status,
        applied.screening_note,
        applied.screening_exclusion_reason,
        "save",
      )) {
        setScreeningUndo(null);
      }
    } catch (cause) {
      setScreeningUndo(null);
      setScreeningActionError(
        cause instanceof Error ? cause.message : "Could not save this screening decision.",
      );
    } finally {
      setScreeningAction(null);
    }
  }

  async function undoProjectAdjudication() {
    const undo = screeningUndo;
    if (!undo || !matchesProjectAdjudication(paper, undo.applied) ||
      !onScreeningChange || screeningAction
    ) return;
    setScreeningAction("undo");
    setScreeningActionError("");
    try {
      if (await onScreeningChange(
        undo.previous.screening_status,
        undo.previous.screening_note,
        undo.previous.screening_exclusion_reason,
        "undo",
      )) {
        setScreeningStatus(undo.previous.screening_status);
        setScreeningNote(undo.previous.screening_note);
        setScreeningReason(undo.previous.screening_exclusion_reason ?? "");
        setScreeningUndo(null);
      }
    } catch (cause) {
      setScreeningActionError(
        cause instanceof Error ? cause.message : "Could not restore this screening decision.",
      );
    } finally {
      setScreeningAction(null);
    }
  }

  async function saveReviewerDecision() {
    if (!onReviewerDecisionChange || !reviewerStatus) return;
    const reason = reviewerStatus === "exclude" && reviewerReason ? reviewerReason : null;
    if (reviewerStatus === "exclude" && !reason) {
      setReviewerError("Choose a structured exclusion reason.");
      return;
    }
    if (reason === "other" && !reviewerNote.trim()) {
      setReviewerError("Add a note when the exclusion reason is Other.");
      return;
    }
    setReviewerSaving(true);
    setReviewerError("");
    try {
      const savedDecision = await onReviewerDecisionChange(reviewerStatus, reason, reviewerNote.trim());
      setReviewerStatus(savedDecision.screening_status);
      setReviewerReason(savedDecision.exclusion_reason ?? "");
      setReviewerNote(savedDecision.screening_note);
      setReviewerDirty(false);
    } catch (cause) {
      setReviewerError(cause instanceof Error ? cause.message : "Could not save your decision.");
    } finally {
      setReviewerSaving(false);
    }
  }

  async function saveScreeningAssignments() {
    if (!onScreeningAssignmentsChange) return;
    setAssignmentSaving(true);
    setAssignmentError("");
    try {
      await onScreeningAssignmentsChange(assignmentIds);
    } catch (cause) {
      setAssignmentError(cause instanceof Error ? cause.message : "Could not save reviewer assignments.");
    } finally {
      setAssignmentSaving(false);
    }
  }

  return (
    <article className={`paper-card${compact ? " paper-card-compact" : ""}${paper.is_pinned ? " paper-card-pinned" : ""}`}>
      {onSelectionChange && (
        <label className="paper-select">
          <input
            type="checkbox"
            checked={selected}
            onChange={(event) => onSelectionChange(event.target.checked)}
            aria-label={canEditProject
              ? `Select ${paper.title} for export and bulk screening`
              : `Select ${paper.title} for export`}
          />
        </label>
      )}
      <div className="paper-icon"><Library size={17} /></div>
      <div className="paper-main">
        {paper.screening_disagreement && (
          <span className="screening-disagreement" role="status">Reviewer disagreement</span>
        )}
        <h3>{paper.title}</h3>
        {saved && (
          <span
            className={`paper-text-availability ${paper.has_imported_full_text ? "has-imported-full-text" : ""}`}
          >
            {paper.has_imported_full_text ? "Full text imported" : "Abstract only"}
          </span>
        )}
        <p className="paper-meta">
          {[paper.authors.slice(0, 4).map((author) => author.author_name).join(", "), paper.publication_year, paper.venue, paper.citation_count != null ? `${paper.citation_count.toLocaleString()} citations` : ""].filter(Boolean).join(" · ") || paper.api_provider}
        </p>
        {missingCitationDetails.length > 0 && (
          <p className="paper-citation-warning">
            Citation details may be incomplete. Missing: {missingCitationDetails.join(", ")}.
          </p>
        )}
        {paperAbstract.text && (
          <p className="paper-abstract">
            <span
              className={
                compact && paperAbstract.hasMore && !abstractExpanded
                  ? "paper-abstract-preview-compact"
                  : undefined
              }
              id={`paper-abstract-${abstractId}`}
            >
              {abstractExpanded ? paperAbstract.text : paperAbstract.preview}
              {paperAbstract.hasMore && !abstractExpanded ? "… " : ""}
            </span>
            {paperAbstract.hasMore && (
              <>
                <button
                  type="button"
                  className="paper-abstract-toggle"
                  aria-expanded={abstractExpanded}
                  aria-controls={`paper-abstract-${abstractId}`}
                  onClick={() => setAbstractExpanded((expanded) => !expanded)}
                >
                  {abstractExpanded ? "Show less" : "Read more"}
                </button>
              </>
            )}
          </p>
        )}
        {paper.doi && <p className="doi-line">DOI: {paper.doi.replace(/^https?:\/\/doi\.org\//, "")}</p>}
        {saved && (
          <dl className="paper-screening-summary" aria-label="Project screening decision and note">
            <div>
              <dt>Project decision</dt>
              <dd>{screeningStatusLabel(paper.screening_status)}</dd>
            </div>
            <div>
              <dt>Adjudication note</dt>
              <dd>{paper.screening_note.trim() || "No note recorded"}</dd>
            </div>
          </dl>
        )}
        {saved && (
          <details className="screening-review-workspace paper-screening-details">
            <summary>Screening and reviewer details</summary>
            <section className="screening-review-panel" aria-label="Project adjudication">
              <strong>Project adjudication</strong>
              <div className="screening-controls">
                <label>
                  Final decision
                  <select
                    value={screeningStatus}
                    onChange={(event) => {
                      setScreeningStatus(event.target.value as Paper["screening_status"]);
                      setScreeningUndo(null);
                    }}
                    aria-label={`Project adjudication for ${paper.title}`}
                    disabled={!canEditProject}
                  >
                    <option value="unread">Unread</option>
                    <option value="undecided">Undecided</option>
                    <option value="include">Include</option>
                    <option value="exclude">Exclude</option>
                  </select>
                </label>
                {screeningStatus === "exclude" && (
                  <label>
                    Exclusion reason
                    <select
                      value={screeningReason}
                      onChange={(event) => {
                        setScreeningReason(event.target.value as ScreeningExclusionReason | "");
                        setScreeningUndo(null);
                      }}
                      disabled={!canEditProject}
                    >
                      <option value="">Choose a reason</option>
                      {SCREENING_EXCLUSION_REASONS.map((reason) => (
                        <option key={reason.value} value={reason.value}>{reason.label}</option>
                      ))}
                    </select>
                  </label>
                )}
                <label>
                  Adjudication note
                  <input
                    value={screeningNote}
                    onChange={(event) => {
                      setScreeningNote(event.target.value);
                      setScreeningUndo(null);
                    }}
                    maxLength={500}
                    placeholder="Optional note"
                    aria-label={`Adjudication note for ${paper.title}`}
                    disabled={!canEditProject}
                  />
                </label>
                <button
                  className="button secondary small-button"
                  type="button"
                  onClick={() => void saveProjectAdjudication()}
                  disabled={!onScreeningChange || screeningAction !== null ||
                    screeningStatus === "exclude" && !screeningReason ||
                    screeningStatus === "exclude" && screeningReason === "other" && !screeningNote.trim() ||
                    screeningStatus === paper.screening_status &&
                    screeningNote === paper.screening_note &&
                    (screeningStatus !== "exclude" || screeningReason === (paper.screening_exclusion_reason ?? ""))
                  }
                >
                  {screeningAction === "save" ? "Saving…" : "Save adjudication"}
                </button>
                {screeningUndo && matchesProjectAdjudication(paper, screeningUndo.applied) && (
                  <button
                    className="button secondary small-button"
                    type="button"
                    aria-label={`Undo project adjudication for ${paper.title}`}
                    onClick={() => void undoProjectAdjudication()}
                    disabled={screeningAction !== null}
                  >
                    {screeningAction === "undo" ? "Undoing…" : "Undo"}
                  </button>
                )}
              </div>
              {screeningActionError && <p className="screening-form-error" role="alert">{screeningActionError}</p>}
            </section>
            <section className="screening-review-panel screening-assignment-panel" aria-label="Paper review assignments">
              <strong>Review assignments</strong>
              {paper.screening_assignments.length ? (
                <ul className="screening-assignment-status">
                  {paper.screening_assignments.map((assignment) => {
                    const decision = paper.screening_decisions.find(
                      (item) => item.user_id === assignment.user_id,
                    );
                    return (
                      <li key={assignment.user_id}>
                        <span>{assignment.user_name}</span>
                        <span>{decision ? `Screened · ${decision.screening_status}` : "Not screened"}</span>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="muted compact">No reviewers assigned.</p>
              )}
              {onScreeningAssignmentsChange && (
                <details className="screening-assignment-editor">
                  <summary>Manage reviewers</summary>
                  <div className="screening-assignment-options">
                    {assignmentOptions.length ? assignmentOptions.map((collaborator) => (
                      <label key={collaborator.user_id}>
                        <input
                          type="checkbox"
                          checked={assignmentIds.includes(collaborator.user_id)}
                          onChange={(event) => {
                            setAssignmentIds((current) => event.target.checked
                              ? [...current, collaborator.user_id]
                              : current.filter((id) => id !== collaborator.user_id));
                          }}
                          disabled={assignmentSaving}
                        />
                        <UserAvatar name={collaborator.name} profilePicture={collaborator.profile_picture} />
                        <span>{collaborator.name}</span>
                        {collaborator.role === "read" && <small>Access changed</small>}
                      </label>
                    )) : (
                      <span className="muted compact">No eligible project collaborators.</span>
                    )}
                  </div>
                  <button
                    className="button secondary small-button"
                    onClick={() => void saveScreeningAssignments()}
                    disabled={assignmentSaving || !assignmentSelectionChanged}
                  >
                    {assignmentSaving ? "Saving…" : "Save reviewers"}
                  </button>
                  {assignmentError && <p className="screening-form-error" role="alert">{assignmentError}</p>}
                </details>
              )}
              {!canEditProject && canCommentOnProject &&
                !paper.screening_assignments.some((assignment) => assignment.user_id === currentUserId) && (
                  <p className="muted compact">An editor must assign you before you can submit an assessment.</p>
                )}
            </section>
            <section className="screening-review-panel reviewer-decision-panel" aria-label="Independent reviewer assessment">
              <div className="reviewer-decision-heading">
                <strong>Your independent assessment</strong>
                {myDecision && (
                  <span>Last saved {new Date(myDecision.updated_at).toLocaleString()}</span>
                )}
              </div>
              <div className="screening-controls">
                <label>
                  Your decision
                  <select
                    value={reviewerStatus}
                    onChange={(event) => {
                      setReviewerStatus(event.target.value as PaperScreeningDecision["screening_status"] | "");
                      setReviewerDirty(true);
                    }}
                    disabled={!onReviewerDecisionChange || reviewerSaving}
                  >
                    <option value="" disabled={Boolean(myDecision)}>Not screened</option>
                    <option value="undecided">Undecided</option>
                    <option value="include">Include</option>
                    <option value="exclude">Exclude</option>
                  </select>
                </label>
                {reviewerStatus === "exclude" && (
                  <label>
                    Exclusion reason
                    <select
                      value={reviewerReason}
                      onChange={(event) => {
                        setReviewerReason(event.target.value as ScreeningExclusionReason | "");
                        setReviewerDirty(true);
                      }}
                      disabled={!onReviewerDecisionChange || reviewerSaving}
                    >
                      <option value="">Choose a reason</option>
                      {SCREENING_EXCLUSION_REASONS.map((reason) => (
                        <option key={reason.value} value={reason.value}>{reason.label}</option>
                      ))}
                    </select>
                  </label>
                )}
                <label>
                  Reviewer note
                  <input
                    value={reviewerNote}
                    onChange={(event) => {
                      setReviewerNote(event.target.value);
                      setReviewerDirty(true);
                    }}
                    maxLength={500}
                    placeholder="Optional note"
                    disabled={!onReviewerDecisionChange || reviewerSaving}
                  />
                </label>
                <button
                  className="button secondary small-button"
                  onClick={() => void saveReviewerDecision()}
                  disabled={!onReviewerDecisionChange || reviewerSaving || !reviewerStatus ||
                    reviewerStatus === "exclude" && !reviewerReason ||
                    reviewerStatus === "exclude" && reviewerReason === "other" &&
                    !reviewerNote.trim() ||
                    !reviewerDirty
                  }
                >
                  {reviewerSaving ? "Saving…" : "Save my assessment"}
                </button>
              </div>
              {reviewerError && <p className="screening-form-error" role="alert">{reviewerError}</p>}
              {paper.screening_decisions.length > 0 && (
                <ul className="reviewer-decision-trail" aria-label="Reviewer decision trail">
                  {paper.screening_decisions.map((decision) => (
                    <li key={decision.user_id}>
                      <span>
                        <strong>{decision.user_name}</strong>: {decision.screening_status}
                        {decision.exclusion_reason && (
                          <> · {SCREENING_EXCLUSION_REASONS.find(
                            (reason) => reason.value === decision.exclusion_reason,
                          )?.label ?? decision.exclusion_reason}</>
                        )}
                        {decision.screening_note && <> · {decision.screening_note}</>}
                      </span>
                      <time dateTime={decision.updated_at}>
                        {new Date(decision.updated_at).toLocaleString()}
                      </time>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </details>
        )}
        {saved && (
          <LibraryMetadataEditor
            tags={paper.tags}
            metadata={paper.metadata}
            canEdit={canEditProject}
            onSave={onMetadataChange}
          />
        )}
      </div>
      <div className="paper-actions">
        <button
          className="button secondary small-button"
          onClick={() => void copyPaperText(formatPaperCitation(paper), "citation")}
        >
          <Copy size={13} /> Copy citation
        </button>
        <button
          className="button secondary small-button"
          onClick={() => void copyPaperText(formatPaperTitleAndCitation(paper), "title and citation")}
        >
          <Copy size={13} /> Copy title + citation
        </button>
        {paperDoi && (
          <button
            className="button secondary small-button"
            onClick={() => void copyPaperText(paperDoi, "DOI")}
          >
            <Copy size={13} /> Copy DOI
          </button>
        )}
        {paper.paper_url && <a className="icon-button" href={paper.paper_url} target="_blank" rel="noreferrer" title="Open paper"><ArrowUpRight size={16} /></a>}
        {saved ? (
          <>
            {onSummarize && (
              <button
                className="button secondary small-button"
                onClick={onSummarize}
                aria-label={`Summarize ${paper.title} with AI`}
              >
                <Bot size={13} /> Summarize
              </button>
            )}
            {onPinChange && (
              <button
                type="button"
                className="button secondary small-button"
                aria-label={`${paper.is_pinned ? "Unpin" : "Pin"} ${paper.title}`}
                aria-pressed={paper.is_pinned}
                disabled={pinSaving}
                onClick={() => void togglePaperPin()}
              >
                {pinSaving ? <LoaderCircle size={13} className="spin" /> : <Pin size={13} />}
                {pinSaving ? "Saving…" : paper.is_pinned ? "Unpin" : "Pin"}
              </button>
            )}
            <button className="button secondary small-button" onClick={onAnnotate} disabled={!canCommentOnProject}><Pencil size={13} /> Comment</button>
            <button className="button secondary small-button" onClick={onImportFullText} disabled={!canEditProject || importingFullText}>
              {importingFullText ? <LoaderCircle size={13} className="spin" /> : <FileText size={13} />}
              {importingFullText ? "Importing…" : "Extract full text"}
            </button>
            {onRemove && <button className="button secondary small-button" onClick={onRemove}><X size={14} /> Remove</button>}
          </>
        ) : (
          <button
            className="button secondary small-button"
            onClick={onSave}
            disabled={!canEditProject || alreadySaved}
          >
            {alreadySaved ? <Check size={15} /> : <Plus size={15} />}
            {alreadySaved ? "Saved" : "Save"}
          </button>
        )}
        {copyFeedback && (
          <small
            className={`paper-copy-feedback ${copyFeedback.kind}`}
            role={copyFeedback.kind === "error" ? "alert" : "status"}
          >
            {copyFeedback.message}
          </small>
        )}
        {pinError && <small className="paper-copy-feedback error" role="alert">{pinError}</small>}
      </div>
    </article>
  );
}

function LibraryMetadataFilters({
  kind,
  filters,
  onChange,
}: {
  kind: "documents" | "papers";
  filters: LibraryMetadataFilters;
  onChange: (filters: LibraryMetadataFilters) => void;
}) {
  const update = (field: keyof LibraryMetadataFilters, value: string) => {
    onChange({ ...filters, [field]: value });
  };
  return (
    <div className="library-metadata-filters" aria-label={`${kind} tag and metadata filters`}>
      <label>
        Filter {kind} by tag
        <input
          value={filters.tag}
          onChange={(event) => update("tag", event.target.value)}
          placeholder="e.g. methods"
        />
      </label>
      <label>
        Metadata field
        <input
          value={filters.metadataKey}
          onChange={(event) => update("metadataKey", event.target.value)}
          placeholder="e.g. study design"
        />
      </label>
      <label>
        Metadata value
        <input
          value={filters.metadataValue}
          onChange={(event) => update("metadataValue", event.target.value)}
          placeholder="Filter by value"
        />
      </label>
    </div>
  );
}

function isStringRecord(value: unknown): value is Record<string, string> {
  return typeof value === "object"
    && value !== null
    && !Array.isArray(value)
    && Object.values(value).every((item) => typeof item === "string");
}

function LibraryMetadataEditor({
  tags,
  metadata,
  canEdit,
  onSave,
}: {
  tags: string[];
  metadata: Record<string, string>;
  canEdit: boolean;
  onSave?: (tags: string[], metadata: Record<string, string>) => Promise<void>;
}) {
  const [tagText, setTagText] = useState(tags.join("\n"));
  const [metadataText, setMetadataText] = useState(JSON.stringify(metadata, null, 2));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    if (dirty) return;
    setTagText(tags.join("\n"));
    setMetadataText(JSON.stringify(metadata, null, 2));
  }, [dirty, metadata, tags]);

  async function saveMetadata() {
    if (!onSave) return;
    setError("");
    let parsed: unknown;
    try {
      parsed = JSON.parse(metadataText);
    } catch {
      setError("Metadata must be a valid JSON object of string values.");
      return;
    }
    if (!isStringRecord(parsed)) {
      setError("Metadata must be a JSON object with string values.");
      return;
    }
    setSaving(true);
    try {
      await onSave(
        tagText.split(/\r?\n/).map((tag) => tag.trim()).filter(Boolean),
        parsed,
      );
      setDirty(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save tags and metadata.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="library-metadata">
      <div className="library-metadata-summary">
        {tags.map((tag) => <span className="library-tag" key={tag}>{tag}</span>)}
        {Object.entries(metadata).map(([key, value]) => (
          <span className="library-meta-entry" key={key}><strong>{key}:</strong> {value}</span>
        ))}
        {!tags.length && !Object.keys(metadata).length && (
          <span className="muted">No tags or metadata</span>
        )}
      </div>
      {canEdit && (
        <details className="library-metadata-editor">
          <summary>Edit tags and metadata</summary>
          <label>
            Tags (one per line)
            <textarea
              value={tagText}
              onChange={(event) => {
                setTagText(event.target.value);
                setDirty(true);
              }}
              maxLength={2_000}
              rows={2}
              placeholder={"methods\npriority"}
            />
          </label>
          <label>
            Custom metadata (JSON object with string values)
            <textarea
              value={metadataText}
              onChange={(event) => {
                setMetadataText(event.target.value);
                setDirty(true);
              }}
              rows={3}
              maxLength={20_000}
              placeholder={'{\n  "study design": "randomized trial"\n}'}
              spellCheck={false}
            />
          </label>
          {error && <span className="inline-error" role="alert">{error}</span>}
          <button
            className="button secondary small-button"
            type="button"
            onClick={() => void saveMetadata()}
            disabled={saving}
          >
            {saving ? "Saving…" : "Save tags and metadata"}
          </button>
        </details>
      )}
    </div>
  );
}

function MentionableTextarea({
  value,
  onChange,
  collaborators,
  currentUserId,
  ...textareaProps
}: Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "value" | "onChange"> & {
  value: string;
  onChange: (value: string) => void;
  collaborators: ProjectCollaborator[];
  currentUserId: string | null;
}) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [mentionQuery, setMentionQuery] = useState<ReturnType<typeof getMentionQuery>>(null);
  const suggestions = mentionQuery
    ? collaborators
      .filter((collaborator) =>
        collaborator.user_id !== currentUserId
        && collaborator.username.toLocaleLowerCase().startsWith(mentionQuery.query.toLocaleLowerCase()),
      )
      .slice(0, 6)
    : [];

  function updateQuery(textarea: HTMLTextAreaElement) {
    setMentionQuery(getMentionQuery(textarea.value, textarea.selectionStart));
  }

  function chooseMention(username: string) {
    if (!mentionQuery) return;
    const result = insertMention(value, mentionQuery.end, username);
    onChange(result.value);
    setMentionQuery(null);
    requestAnimationFrame(() => {
      textareaRef.current?.focus();
      textareaRef.current?.setSelectionRange(result.cursor, result.cursor);
    });
  }

  return (
    <div className="mentionable-textarea">
      <textarea
        {...textareaProps}
        ref={textareaRef}
        value={value}
        onChange={(event) => {
          onChange(event.target.value);
          updateQuery(event.currentTarget);
        }}
        onSelect={(event) => updateQuery(event.currentTarget)}
        onKeyUp={(event) => updateQuery(event.currentTarget)}
        onBlur={() => setMentionQuery(null)}
      />
      {suggestions.length > 0 && (
        <div className="mention-suggestions" role="listbox" aria-label="Project collaborator suggestions">
          {suggestions.map((collaborator) => (
            <button
              type="button"
              role="option"
              aria-selected="false"
              key={collaborator.user_id}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => chooseMention(collaborator.username)}
            >
              <UserAvatar name={collaborator.name} profilePicture={collaborator.profile_picture} />
              <span><strong>@{collaborator.username}</strong><small>{collaborator.name}</small></span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function AnnotationEditor({
  projectId,
  sourceName,
  annotationsPath,
  sourcePath,
  sourceText,
  sourceStatus,
  citationExcerpt,
  focusAnnotation,
  canComment,
  currentUserId,
  isProjectOwner,
}: {
  projectId: string;
  sourceName: string;
  annotationsPath: string;
  sourcePath?: string;
  sourceText?: string;
  sourceStatus?: string;
  citationExcerpt?: string | null;
  focusAnnotation?: AnnotationPassage | null;
  canComment: boolean;
  currentUserId: string | null;
  isProjectOwner: boolean;
}) {
  const [annotations, setAnnotations] = useState<Annotation[]>([]);
  const [text, setText] = useState(sourceText ?? "");
  const [note, setNote] = useState("");
  const [selection, setSelection] = useState<{ quote: string; start_offset: number; end_offset: number } | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editNote, setEditNote] = useState("");
  const [readerTextSize, setReaderTextSize] = useState(DOCUMENT_TEXT_SIZE_DEFAULT);
  const [documentFindQuery, setDocumentFindQuery] = useState("");
  const [documentFindMatchIndex, setDocumentFindMatchIndex] = useState(0);
  const [collaborators, setCollaborators] = useState<ProjectCollaborator[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [copyFeedback, setCopyFeedback] = useState<{
    kind: "success" | "error";
    message: string;
  } | null>(null);
  const sourceRef = useRef<HTMLDivElement>(null);
  const citationHighlightRef = useRef<HTMLElement>(null);
  const focusedPassageRef = useRef<HTMLElement>(null);
  const documentFindInputId = useId();
  const documentFindMatchRef = useRef<HTMLElement>(null);
  const documentFindMatches = useMemo(
    () => findDocumentTextMatches(text, documentFindQuery),
    [text, documentFindQuery],
  );
  const activeDocumentFindMatchIndex = documentFindMatches.length
    ? documentFindMatchIndex % documentFindMatches.length
    : 0;
  const activeDocumentFindMatch = documentFindMatches[activeDocumentFindMatchIndex] ?? null;

  useEffect(() => {
    let active = true;
    api<ProjectCollaborator[]>(`/api/projects/${projectId}/collaborators`)
      .then((loaded) => {
        if (active) setCollaborators(loaded);
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : "Could not load project collaborators.");
      });
    return () => {
      active = false;
    };
  }, [projectId]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    const annotationRequest = api<Annotation[]>(annotationsPath);
    const textRequest = sourcePath
      ? api<{ text: string }>(sourcePath)
      : Promise.resolve({ text: sourceText ?? "" });
    Promise.all([annotationRequest, textRequest])
      .then(([loadedAnnotations, reader]) => {
        if (!active) return;
        setAnnotations(loadedAnnotations);
        setText(reader.text);
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : "Could not load annotations.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [annotationsPath, sourcePath, sourceStatus, sourceText]);

  const citationRange = findCitationRange(text, citationExcerpt ?? null);
  const focusRange = findAnnotationRange(
    text,
    focusAnnotation?.quote ?? null,
    focusAnnotation?.start_offset ?? null,
    focusAnnotation?.end_offset ?? null,
  );

  useEffect(() => {
    if (loading || !citationRange) return;
    citationHighlightRef.current?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [citationRange?.start, citationRange?.end, loading]);

  useEffect(() => {
    if (loading || !focusRange) return;
    focusedPassageRef.current?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [focusRange?.start, focusRange?.end, loading]);

  useEffect(() => {
    if (loading || !activeDocumentFindMatch) return;
    documentFindMatchRef.current?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [activeDocumentFindMatch?.start, activeDocumentFindMatch?.end, loading]);

  useEffect(() => {
    if (busy || editingId) return;
    let active = true;
    const timer = window.setInterval(() => {
      api<Annotation[]>(annotationsPath)
        .then((loadedAnnotations) => {
          if (active) setAnnotations(loadedAnnotations);
        })
        .catch((cause: unknown) => {
          if (active) setError(cause instanceof Error ? cause.message : "Could not sync shared annotations.");
        });
    }, 5000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [annotationsPath, busy, editingId]);

  function getSourceSelection() {
    const container = sourceRef.current;
    const selected = window.getSelection();
    if (!container || !selected) return null;
    const quote = selectedTextWithin(container, selected);
    if (!quote) return null;
    return { quote, range: selected.getRangeAt(0) };
  }

  function moveDocumentFindMatch(direction: -1 | 1) {
    if (!documentFindMatches.length) return;
    setDocumentFindMatchIndex((current) =>
      moveTextMatchIndex(current, direction, documentFindMatches.length),
    );
  }

  function handleDocumentFindKeyDown(event: ReactKeyboardEvent<HTMLInputElement>) {
    if (event.key !== "Enter" || !documentFindMatches.length) return;
    event.preventDefault();
    moveDocumentFindMatch(event.shiftKey ? -1 : 1);
  }

  function captureSelection() {
    const container = sourceRef.current;
    const sourceSelection = getSourceSelection();
    if (!container || !sourceSelection) {
      setError("Select text in the source first.");
      return;
    }
    const { quote, range } = sourceSelection;
    const preceding = range.cloneRange();
    preceding.selectNodeContents(container);
    preceding.setEnd(range.startContainer, range.startOffset);
    const start = Array.from(preceding.toString()).length;
    setSelection({ quote, start_offset: start, end_offset: start + Array.from(quote).length });
    setError("");
    setCopyFeedback(null);
  }

  async function copySelectedPassage() {
    setCopyFeedback(null);
    const sourceSelection = getSourceSelection();
    if (!sourceSelection) {
      setCopyFeedback({ kind: "error", message: "Select text in the source first." });
      return;
    }
    try {
      await copyTextToClipboard(sourceSelection.quote);
      setCopyFeedback({ kind: "success", message: "Passage copied to clipboard." });
    } catch (cause) {
      setCopyFeedback({
        kind: "error",
        message: cause instanceof Error
          && cause.message === "Clipboard access is unavailable in this browser."
          ? cause.message
          : "Could not copy the passage. Check browser clipboard permissions and try again.",
      });
    }
  }

  async function saveAnnotation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const saved = await api<Annotation>(annotationsPath, {
        method: "POST",
        body: jsonBody({
          quote: selection?.quote ?? null,
          note: note.trim(),
          start_offset: selection?.start_offset ?? null,
          end_offset: selection?.end_offset ?? null,
        }),
      });
      setAnnotations((current) => [...current, saved]);
      setNote("");
      setSelection(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save this annotation.");
    } finally {
      setBusy(false);
    }
  }

  async function updateAnnotation(annotation: Annotation) {
    setBusy(true);
    setError("");
    try {
      const updated = await api<Annotation>(`${annotationsPath}/${annotation.annotation_id}`, {
        method: "PATCH",
        body: jsonBody({ note: editNote }),
      });
      setAnnotations((current) => current.map((item) => item.annotation_id === updated.annotation_id ? updated : item));
      setEditingId(null);
      setEditNote("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not update this note.");
    } finally {
      setBusy(false);
    }
  }

  async function deleteAnnotation(annotation: Annotation) {
    const annotationText = (annotation.note.trim() || annotation.quote?.trim() || "highlight")
      .replace(/\s+/g, " ");
    const annotationLabel = annotationText.length > 80
      ? `${annotationText.slice(0, 79)}…`
      : annotationText;
    if (
      !confirmDestructiveAction(
        "Delete",
        `${sourceName}: ${annotationLabel}`,
        "This removes the comment or highlight from the source and project notes.",
      )
    ) return;
    setBusy(true);
    setError("");
    try {
      await api<void>(`${annotationsPath}/${annotation.annotation_id}`, { method: "DELETE" });
      setAnnotations((current) => current.filter((item) => item.annotation_id !== annotation.annotation_id));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not delete this annotation.");
    } finally {
      setBusy(false);
    }
  }

  const sourceCharacters = Array.from(text);
  const validHighlights = annotations
    .filter((item) =>
      item.quote &&
      item.start_offset !== null &&
      item.end_offset !== null &&
      sourceCharacters.slice(item.start_offset, item.end_offset).join("") === item.quote,
    )
    .sort((left, right) => (left.start_offset ?? 0) - (right.start_offset ?? 0));
  const highlightRanges: { start: number; end: number; annotationId: string }[] = [];
  let highlightCursor = 0;
  validHighlights.forEach((item) => {
    const start = item.start_offset ?? 0;
    const end = item.end_offset ?? start;
    if (start < highlightCursor || end > sourceCharacters.length) return;
    highlightRanges.push({ start, end, annotationId: item.annotation_id });
    highlightCursor = end;
  });
  const sourceParts: ReactNode[] = [];
  const boundaries = new Set([0, sourceCharacters.length]);
  highlightRanges.forEach(({ start, end }) => {
    boundaries.add(start);
    boundaries.add(end);
  });
  if (citationRange) {
    boundaries.add(citationRange.start);
    boundaries.add(citationRange.end);
  }
  if (focusRange) {
    boundaries.add(focusRange.start);
    boundaries.add(focusRange.end);
  }
  if (activeDocumentFindMatch) {
    boundaries.add(activeDocumentFindMatch.start);
    boundaries.add(activeDocumentFindMatch.end);
  }
  const orderedBoundaries = [...boundaries].sort((left, right) => left - right);
  orderedBoundaries.slice(0, -1).forEach((start, index) => {
    const end = orderedBoundaries[index + 1];
    if (start === end) return;
    const annotation = highlightRanges.find((range) => range.start <= start && end <= range.end);
    const isCitation = Boolean(citationRange && citationRange.start <= start && end <= citationRange.end);
    const isFocusedPassage = Boolean(focusRange && focusRange.start <= start && end <= focusRange.end);
    const isDocumentFindMatch = Boolean(
      activeDocumentFindMatch
      && activeDocumentFindMatch.start <= start
      && end <= activeDocumentFindMatch.end,
    );
    const content = sourceCharacters.slice(start, end).join("");
    if (!annotation && !isCitation && !isFocusedPassage && !isDocumentFindMatch) {
      sourceParts.push(content);
      return;
    }
    sourceParts.push(
      <mark
        key={`${annotation?.annotationId ?? "citation"}-${start}`}
        className={[
          isCitation ? "citation-passage" : "",
          isFocusedPassage ? "note-source-passage" : "",
          isDocumentFindMatch ? "document-find-match" : "",
        ].filter(Boolean).join(" ")}
        ref={isDocumentFindMatch && start === activeDocumentFindMatch?.start
          ? documentFindMatchRef
          : isCitation
          ? citationHighlightRef
          : isFocusedPassage && start === focusRange?.start
            ? focusedPassageRef
            : undefined}
      >
        {content}
      </mark>,
    );
  });

  return (
    <section className="annotation-editor" aria-label="Source annotations">
      <div className="annotation-heading">
        <div>
          <h3>Source comments</h3>
          <p>{canComment
            ? "Select text to copy it or highlight it for a note."
            : "Select text to copy a passage from this source."}</p>
        </div>
        <span>{annotations.length} saved</span>
      </div>
      {sourcePath && (
        <div className="reader-scale-controls annotation-text-size-controls" role="group" aria-label="Text size">
          <span className="reader-scale-label">Text size</span>
          <button
            className="button secondary small-button"
            type="button"
            aria-label="Decrease text size"
            disabled={readerTextSize <= DOCUMENT_TEXT_SIZE_MIN}
            onClick={() => setReaderTextSize((current) => adjustDocumentTextSize(current, -1))}
          >
            <Minus size={13} />
          </button>
          <output aria-live="polite">{readerTextSize}px</output>
          <button
            className="button secondary small-button"
            type="button"
            aria-label="Increase text size"
            disabled={readerTextSize >= DOCUMENT_TEXT_SIZE_MAX}
            onClick={() => setReaderTextSize((current) => adjustDocumentTextSize(current, 1))}
          >
            <Plus size={13} />
          </button>
        </div>
      )}
      {error && <p className="inline-error" role="alert">{error}</p>}
      {loading ? <p className="muted compact">Loading source and annotations…</p> : (
        <>
          {sourcePath && text && (
            <div className="document-find-controls" role="search" aria-label="Find in document">
              <label htmlFor={documentFindInputId}>Find in document</label>
              <input
                id={documentFindInputId}
                type="search"
                value={documentFindQuery}
                onChange={(event) => {
                  setDocumentFindQuery(event.target.value);
                  setDocumentFindMatchIndex(0);
                }}
                onKeyDown={handleDocumentFindKeyDown}
                placeholder="Word or phrase"
                maxLength={200}
                autoComplete="off"
              />
              <output aria-live="polite" aria-atomic="true">
                {documentFindQuery.trim()
                  ? documentFindMatches.length
                    ? `${activeDocumentFindMatchIndex + 1} of ${documentFindMatches.length} match${documentFindMatches.length === 1 ? "" : "es"}`
                    : "No matches"
                  : "Find a word or phrase"}
              </output>
              <button
                className="button secondary small-button"
                type="button"
                aria-label="Previous match"
                disabled={!documentFindMatches.length}
                onClick={() => moveDocumentFindMatch(-1)}
              >
                Previous
              </button>
              <button
                className="button secondary small-button"
                type="button"
                aria-label="Next match"
                disabled={!documentFindMatches.length}
                onClick={() => moveDocumentFindMatch(1)}
              >
                Next
              </button>
            </div>
          )}
          {text ? (
            <div
              className="annotation-source"
              id={`document-source-${documentFindInputId}`}
              ref={sourceRef}
              onMouseUp={() => setCopyFeedback(null)}
              style={sourcePath ? { fontSize: `${readerTextSize}px` } : undefined}
            >
              {sourceParts.length ? sourceParts : text}
            </div>
          ) : (
            <p className="muted compact">No extracted text or abstract is available. You can still add a note.</p>
          )}
          {text && (
            <div className="annotation-selection">
              <button
                className="button secondary small-button"
                type="button"
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => void copySelectedPassage()}
              >
                Copy selected passage
              </button>
              {canComment && (
                <>
                  <button
                    className="button secondary small-button"
                    type="button"
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={captureSelection}
                  >
                    Highlight selection
                  </button>
                  {selection && (
                    <span>
                      Selected: “{selection.quote.slice(0, 180)}{selection.quote.length > 180 ? "…" : ""}”
                    </span>
                  )}
                </>
              )}
              {copyFeedback && (
                <span
                  className={`annotation-copy-feedback ${copyFeedback.kind}`}
                  role={copyFeedback.kind === "error" ? "alert" : "status"}
                >
                  {copyFeedback.message}
                </span>
              )}
            </div>
          )}
          {canComment && <form className="annotation-form" onSubmit={(event) => void saveAnnotation(event)}>
            <label htmlFor={`annotation-note-${annotationsPath}`}>Note</label>
            <MentionableTextarea
              id={`annotation-note-${annotationsPath}`}
              value={note}
              onChange={setNote}
              placeholder="What stands out about this passage?"
              maxLength={5000}
              rows={3}
              collaborators={collaborators}
              currentUserId={currentUserId}
            />
            <WordCount text={note} />
            <button className="button primary small-button" disabled={busy || (!note.trim() && !selection)}>
              {busy ? "Saving…" : "Add comment"}
            </button>
          </form>}
          {!!annotations.length && (
            <div className="annotation-list">
              {annotations.map((item) => (
                <article className="annotation-item" key={item.annotation_id}>
                  {item.quote && <blockquote>{item.quote}</blockquote>}
                  <small className="annotation-author">{item.author_name ?? "Original project note"}</small>
                  {editingId === item.annotation_id ? (
                    <div className="annotation-edit">
                      <MentionableTextarea
                        value={editNote}
                        onChange={setEditNote}
                        maxLength={5000}
                        rows={2}
                        collaborators={collaborators}
                        currentUserId={currentUserId}
                        aria-label="Edit annotation note"
                      />
                      <WordCount text={editNote} />
                      <button className="button secondary small-button" type="button" disabled={busy} onClick={() => void updateAnnotation(item)}>Save note</button>
                      <button className="text-button" type="button" onClick={() => setEditingId(null)}>Cancel</button>
                    </div>
                  ) : (
                    <>
                      {item.note && <p>{item.note}</p>}
                      {(isProjectOwner || item.author_id === currentUserId) && (
                        <div className="annotation-actions">
                          <button className="text-button" type="button" onClick={() => { setEditingId(item.annotation_id); setEditNote(item.note); }}>Edit comment</button>
                          <button className="text-button danger-text" type="button" disabled={busy} onClick={() => void deleteAnnotation(item)}>Delete</button>
                        </div>
                      )}
                    </>
                  )}
                </article>
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} bytes`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default App;
