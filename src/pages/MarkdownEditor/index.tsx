import { useCallback, useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  ArrowLeft,
  Columns2,
  Edit3,
  Eye,
  FilePlus,
  FileText,
  Folder,
  FolderPlus,
  Plus,
  Save,
  Search,
  Trash2,
} from "lucide-react";
import PageHeader from "../../components/PageHeader";
import { ModalDialog } from "../../components/ModalDialog";
import { getModKeyLabel, isModKeyPressed } from "../../lib/platform";
import {
  getMarkdownData,
  saveMarkdownData,
  type MarkdownData,
  type MarkdownFile,
  type MarkdownFolder,
} from "./store";

type ViewMode = "preview" | "edit" | "split";

function formatUpdatedAt(timestamp: number): string {
  return new Intl.DateTimeFormat("ko-KR", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(timestamp));
}

export default function MarkdownEditor() {
  const [data, setData] = useState<MarkdownData>({ folders: [], files: [] });
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null);
  const [selectedFileId, setSelectedFileId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");

  // Editor state
  const [viewMode, setViewMode] = useState<ViewMode>("preview");
  const [editTitle, setEditTitle] = useState("");
  const [editContent, setEditContent] = useState("");
  const [editFolderId, setEditFolderId] = useState("");
  const [isDirty, setIsDirty] = useState(false);

  // New folder modal
  const [isNewFolderModalOpen, setIsNewFolderModalOpen] = useState(false);
  const [newFolderName, setNewFolderName] = useState("");

  useEffect(() => {
    getMarkdownData().then((loaded) => {
      setData(loaded);
      if (loaded.folders.length > 0) {
        setSelectedFolderId(loaded.folders[0].id);
      }
    });
  }, []);

  const persistData = useCallback(async (nextData: MarkdownData) => {
    setData(nextData);
    await saveMarkdownData(nextData);
  }, []);

  const handleSelectFile = useCallback((file: MarkdownFile) => {
    setSelectedFileId(file.id);
    setSelectedFolderId(file.folderId);
    setEditTitle(file.title);
    setEditContent(file.content);
    setEditFolderId(file.folderId);
    setIsDirty(false);
    setViewMode("preview");
  }, []);

  const handleSaveFile = useCallback(async () => {
    if (!selectedFileId) return;
    const now = Date.now();
    const updatedFiles = data.files.map((f) =>
      f.id === selectedFileId
        ? {
            ...f,
            title: editTitle.trim() || "Untitled",
            content: editContent,
            folderId: editFolderId || f.folderId,
            updatedAt: now,
          }
        : f,
    );
    await persistData({ ...data, files: updatedFiles });
    setSelectedFolderId(editFolderId || selectedFolderId);
    setIsDirty(false);
    toast.success("문서가 저장되었습니다.");
  }, [
    selectedFileId,
    data,
    editTitle,
    editContent,
    editFolderId,
    selectedFolderId,
    persistData,
  ]);

  // Cross-platform Cmd/Ctrl+S save shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (selectedFileId && isModKeyPressed(e) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        handleSaveFile();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedFileId, handleSaveFile]);

  const handleCreateFolder = async () => {
    const trimmed = newFolderName.trim();
    if (!trimmed) return;
    const newFolder: MarkdownFolder = {
      id: `folder_${Date.now()}`,
      name: trimmed,
    };
    await persistData({ ...data, folders: [...data.folders, newFolder] });
    setNewFolderName("");
    setIsNewFolderModalOpen(false);
    setSelectedFolderId(newFolder.id);
    setSelectedFileId(null);
    toast.success(`"${trimmed}" 폴더가 생성되었습니다.`);
  };

  const handleDeleteFolder = async (folder: MarkdownFolder) => {
    if (
      !window.confirm(
        `"${folder.name}" 폴더를 삭제하시겠습니까? 폴더 안의 모든 문서도 함께 삭제됩니다.`,
      )
    ) {
      return;
    }
    const nextFolders = data.folders.filter((f) => f.id !== folder.id);
    const nextFiles = data.files.filter((f) => f.folderId !== folder.id);
    await persistData({ folders: nextFolders, files: nextFiles });

    if (selectedFolderId === folder.id) {
      setSelectedFolderId(nextFolders[0]?.id ?? null);
      setSelectedFileId(null);
    }
  };

  const handleCreateFile = async () => {
    const targetFolderId = selectedFolderId ?? data.folders[0]?.id;
    if (!targetFolderId) {
      toast.error("먼저 폴더를 생성해주세요.");
      setIsNewFolderModalOpen(true);
      return;
    }

    const now = Date.now();
    const newFile: MarkdownFile = {
      id: `file_${now}`,
      folderId: targetFolderId,
      title: "새 문서",
      content: "",
      createdAt: now,
      updatedAt: now,
    };
    await persistData({ ...data, files: [newFile, ...data.files] });
    handleSelectFile(newFile);
    setViewMode("edit");
  };

  const handleDeleteFile = async (file: MarkdownFile) => {
    if (!window.confirm(`"${file.title || "Untitled"}" 문서를 삭제하시겠습니까?`)) {
      return;
    }
    const nextFiles = data.files.filter((f) => f.id !== file.id);
    await persistData({ ...data, files: nextFiles });
    if (selectedFileId === file.id) {
      setSelectedFileId(null);
    }
  };

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const fileCountsByFolder = useMemo(() => {
    const counts: Record<string, number> = {};
    data.files.forEach((f) => {
      counts[f.folderId] = (counts[f.folderId] ?? 0) + 1;
    });
    return counts;
  }, [data.files]);

  const displayedFiles = useMemo(() => {
    const list = normalizedQuery
      ? data.files.filter(
          (f) =>
            f.title.toLowerCase().includes(normalizedQuery) ||
            f.content.toLowerCase().includes(normalizedQuery),
        )
      : data.files.filter((f) => f.folderId === selectedFolderId);

    return [...list].sort((a, b) => b.updatedAt - a.updatedAt);
  }, [data.files, selectedFolderId, normalizedQuery]);

  const currentFolderName = normalizedQuery
    ? `검색 결과 ("${searchQuery}")`
    : data.folders.find((f) => f.id === selectedFolderId)?.name || "폴더 미선택";

  return (
    <div className="flex h-full flex-col bg-slate-50 text-slate-900 dark:bg-[#11131c] dark:text-slate-100">
      <PageHeader
        breadcrumbs={[{ label: "Markdown Editor" }]}
        rightSlot={
          selectedFileId ? (
            <button
              type="button"
              onClick={handleSaveFile}
              className="flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-blue-700"
            >
              <Save className="h-3.5 w-3.5" />
              <span>저장 ({getModKeyLabel()}S)</span>
              {isDirty && (
                <span className="ml-0.5 h-1.5 w-1.5 rounded-full bg-amber-300" />
              )}
            </button>
          ) : undefined
        }
      />

      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* Left Sidebar */}
        <aside className="flex w-64 shrink-0 flex-col border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-[#161923]">
          <div className="border-b border-slate-200 p-3.5 dark:border-slate-800">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                placeholder="문서 제목 / 내용 검색..."
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  if (e.target.value.trim()) setSelectedFileId(null);
                }}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-sm text-slate-800 placeholder-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-[#11131c] dark:text-slate-100"
              />
            </div>
          </div>

          <div className="flex items-center justify-between px-4 py-3">
            <span className="text-xs font-bold tracking-wider text-slate-400 uppercase">
              Folders ({data.folders.length})
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleCreateFile}
                title="새 문서"
                className="rounded-md p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-blue-600 dark:hover:bg-slate-800"
              >
                <FilePlus className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setIsNewFolderModalOpen(true)}
                title="새 폴더"
                className="rounded-md p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-blue-600 dark:hover:bg-slate-800"
              >
                <FolderPlus className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="flex-1 space-y-1 overflow-y-auto px-2.5 pb-4">
            {data.folders.map((folder) => {
              const isSelected = !normalizedQuery && selectedFolderId === folder.id;
              return (
                <div
                  key={folder.id}
                  onClick={() => {
                    setSearchQuery("");
                    setSelectedFolderId(folder.id);
                    setSelectedFileId(null);
                  }}
                  className={`group flex cursor-pointer items-center justify-between rounded-xl px-3 py-2 text-sm transition-colors ${
                    isSelected
                      ? "bg-blue-50 font-semibold text-blue-600 dark:bg-blue-500/15 dark:text-blue-400"
                      : "font-medium text-slate-600 hover:bg-slate-100/70 dark:text-slate-300 dark:hover:bg-slate-800/60"
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <Folder className="h-4 w-4 shrink-0 opacity-75" />
                    <span className="truncate">{folder.name}</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                      {fileCountsByFolder[folder.id] ?? 0}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteFolder(folder);
                      }}
                      aria-label={`${folder.name} 폴더 삭제`}
                      className="rounded p-1 text-slate-400 opacity-0 transition-opacity group-hover:opacity-100 hover:text-red-500"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </aside>

        {/* Main Content Area */}
        <main className="flex min-w-0 flex-1 flex-col overflow-hidden">
          {!selectedFileId ? (
            /* File List View */
            <div className="flex-1 overflow-y-auto p-7">
              <div className="mx-auto max-w-4xl">
                <div className="mb-6 flex items-center justify-between">
                  <div>
                    <h1 className="text-xl font-bold text-slate-900 dark:text-white">
                      {currentFolderName}
                    </h1>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      총 {displayedFiles.length}개의 문서
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleCreateFile}
                    className="flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-700"
                  >
                    <Plus className="h-4 w-4" />
                    <span>새 문서</span>
                  </button>
                </div>

                {displayedFiles.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-slate-300 bg-white/60 py-16 text-center text-sm text-slate-500 dark:border-slate-700 dark:bg-[#1a1d27]/40 dark:text-slate-400">
                    {normalizedQuery
                      ? "검색어와 일치하는 문서가 없습니다."
                      : "이 폴더에 아직 문서가 없습니다. '새 문서'를 눌러 작성을 시작하세요."}
                  </div>
                ) : (
                  <div className="space-y-3">
                    {displayedFiles.map((file) => {
                      const snippet = file.content
                        .replace(/[#*`>-]/g, "")
                        .trim()
                        .slice(0, 120);
                      return (
                        <div
                          key={file.id}
                          onClick={() => handleSelectFile(file)}
                          className="group flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 transition-all hover:border-blue-400/70 hover:shadow-sm dark:border-slate-800 dark:bg-[#1a1d27] dark:hover:border-blue-500/50"
                        >
                          <div className="flex min-w-0 items-start gap-3.5">
                            <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400">
                              <FileText className="h-5 w-5" />
                            </div>
                            <div className="min-w-0">
                              <h2 className="truncate text-sm font-bold text-slate-900 dark:text-slate-100">
                                {file.title || "Untitled"}
                              </h2>
                              <p className="mt-1 line-clamp-1 text-xs text-slate-500 dark:text-slate-400">
                                {snippet || "내용 없음"}
                              </p>
                              <p className="mt-1.5 text-[11px] text-slate-400">
                                수정됨: {formatUpdatedAt(file.updatedAt)}
                              </p>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteFile(file);
                            }}
                            aria-label={`${file.title} 삭제`}
                            className="shrink-0 rounded-lg p-2 text-slate-400 opacity-0 transition-all group-hover:opacity-100 hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-500/15"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          ) : (
            /* Editor / Preview View */
            <div className="flex min-h-0 flex-1 flex-col">
              {/* Document Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-6 py-3.5 dark:border-slate-800 dark:bg-[#1a1d27]">
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setSelectedFileId(null)}
                    aria-label="문서 목록으로 돌아가기"
                    className="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white"
                  >
                    <ArrowLeft className="h-4 w-4" />
                  </button>

                  <div className="min-w-0 flex-1">
                    <input
                      type="text"
                      value={editTitle}
                      onChange={(e) => {
                        setEditTitle(e.target.value);
                        setIsDirty(true);
                      }}
                      placeholder="문서 제목"
                      className="w-full bg-transparent text-lg font-bold text-slate-900 placeholder-slate-400 focus:outline-none dark:text-white"
                    />
                    <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span>폴더:</span>
                      <select
                        value={editFolderId}
                        onChange={(e) => {
                          setEditFolderId(e.target.value);
                          setIsDirty(true);
                        }}
                        className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs text-slate-700 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-[#11131c] dark:text-slate-200"
                      >
                        {data.folders.map((f) => (
                          <option key={f.id} value={f.id}>
                            {f.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>

                {/* View Mode Switcher */}
                <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-100/80 p-1 dark:border-slate-700 dark:bg-[#11131c]">
                  <button
                    type="button"
                    onClick={() => setViewMode("edit")}
                    className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                      viewMode === "edit"
                        ? "bg-white text-blue-600 shadow-xs dark:bg-[#1e2230] dark:text-blue-400"
                        : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
                    }`}
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    <span>편집</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode("split")}
                    className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                      viewMode === "split"
                        ? "bg-white text-blue-600 shadow-xs dark:bg-[#1e2230] dark:text-blue-400"
                        : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
                    }`}
                  >
                    <Columns2 className="h-3.5 w-3.5" />
                    <span>분할</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode("preview")}
                    className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                      viewMode === "preview"
                        ? "bg-white text-blue-600 shadow-xs dark:bg-[#1e2230] dark:text-blue-400"
                        : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
                    }`}
                  >
                    <Eye className="h-3.5 w-3.5" />
                    <span>미리보기</span>
                  </button>
                </div>
              </div>

              {/* Editor / Preview Surface */}
              <div className="min-h-0 flex-1 overflow-hidden p-5">
                <div
                  className={`mx-auto grid h-full overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-[#1a1d27] ${
                    viewMode === "split"
                      ? "max-w-7xl grid-cols-2 divide-x divide-slate-200 dark:divide-slate-800"
                      : "max-w-4xl grid-cols-1"
                  }`}
                >
                  {(viewMode === "edit" || viewMode === "split") && (
                    <textarea
                      value={editContent}
                      onChange={(e) => {
                        setEditContent(e.target.value);
                        setIsDirty(true);
                      }}
                      placeholder="마크다운으로 내용을 작성하세요..."
                      className="h-full w-full resize-none bg-transparent p-7 font-mono text-sm leading-relaxed text-slate-800 focus:outline-none dark:text-slate-200"
                    />
                  )}

                  {(viewMode === "preview" || viewMode === "split") && (
                    <div className="h-full overflow-y-auto p-7">
                      <article className="prose prose-slate prose-blue dark:prose-invert max-w-none">
                        {editContent.trim() ? (
                          <ReactMarkdown remarkPlugins={[remarkGfm]}>
                            {editContent}
                          </ReactMarkdown>
                        ) : (
                          <p className="text-slate-400 italic">
                            아직 작성된 내용이 없습니다. 상단의 &ldquo;편집&rdquo; 또는
                            &ldquo;분할&rdquo; 모드로 전환해 문서를 작성해보세요.
                          </p>
                        )}
                      </article>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* New Folder Modal */}
      <ModalDialog
        open={isNewFolderModalOpen}
        title="새 폴더 만들기"
        onClose={() => {
          setIsNewFolderModalOpen(false);
          setNewFolderName("");
        }}
        footer={
          <>
            <button
              type="button"
              onClick={() => setIsNewFolderModalOpen(false)}
              className="rounded-lg px-3.5 py-2 text-sm font-medium text-slate-600 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              취소
            </button>
            <button
              type="button"
              onClick={handleCreateFolder}
              disabled={!newFolderName.trim()}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-50"
            >
              생성
            </button>
          </>
        }
      >
        <label className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300">
          폴더 이름
        </label>
        <input
          type="text"
          value={newFolderName}
          onChange={(e) => setNewFolderName(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleCreateFolder()}
          placeholder="예: 프로젝트 문서, 주간 보고"
          autoFocus
          className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-[#11131c] dark:text-slate-100"
        />
      </ModalDialog>
    </div>
  );
}
