import { useEffect, useMemo, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import {
  Check,
  ChevronDown,
  ChevronRight,
  Folder,
  FolderPlus,
  GripVertical,
  Layers,
  LayoutGrid,
  Moon,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Sun,
  Trash2,
  X,
} from "lucide-react";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  defaultDropAnimationSideEffects,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  rectSortingStrategy,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  ALL_PLUGINS,
  DEFAULT_WORKSPACE_CATEGORIES,
  PLUGIN_REGISTRY,
  TONE_STYLES,
  type PluginDefinition,
  type WorkspaceCategory,
} from "../lib/pluginRegistry";
import { useTheme } from "../lib/theme";
import { getModKeyLabel, isModKeyPressed, isTauriRuntime } from "../lib/platform";
import { ModalDialog } from "../components/ModalDialog";
import { ConfirmDialog } from "../components/ConfirmDialog";

interface SavedWorkspaceState {
  categories: WorkspaceCategory[];
  collapsedCategoryIds: string[];
}

const FALLBACK_STORAGE_KEY = "work_efficiency_workspace_config";

async function loadWorkspaceConfig(): Promise<SavedWorkspaceState | null> {
  try {
    const raw = isTauriRuntime()
      ? await invoke<string>("load_workspace")
      : localStorage.getItem(FALLBACK_STORAGE_KEY) || "";
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedWorkspaceState>;
    if (!Array.isArray(parsed.categories)) return null;

    const sanitizedCategories: WorkspaceCategory[] = parsed.categories
      .filter((c): c is WorkspaceCategory => Boolean(c && c.id && c.name))
      .map((c) => ({
        id: String(c.id),
        name: String(c.name),
        pluginIds: Array.isArray(c.pluginIds)
          ? c.pluginIds.filter((pid) => Boolean(PLUGIN_REGISTRY[pid]))
          : [],
      }));

    return {
      categories: sanitizedCategories,
      collapsedCategoryIds: Array.isArray(parsed.collapsedCategoryIds)
        ? parsed.collapsedCategoryIds
        : [],
    };
  } catch (err) {
    console.error("Failed to load workspace config:", err);
    return null;
  }
}

async function saveWorkspaceConfig(state: SavedWorkspaceState): Promise<void> {
  const payload = JSON.stringify(state, null, 2);
  try {
    if (isTauriRuntime()) {
      await invoke("save_workspace", { data: payload });
    } else {
      localStorage.setItem(FALLBACK_STORAGE_KEY, payload);
    }
  } catch (err) {
    console.error("Failed to save workspace config:", err);
  }
}

function PluginCardContent({ plugin }: { plugin: PluginDefinition }) {
  const Icon = plugin.icon;
  const tone = TONE_STYLES[plugin.tone];

  return (
    <div className="flex min-w-0 items-center gap-3">
      <div
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${tone.badgeBg}`}
      >
        <Icon className={`h-[18px] w-[18px] ${tone.iconColor}`} />
      </div>
      <span className="truncate text-[14px] font-semibold text-slate-800 dark:text-slate-100">
        {plugin.name}
      </span>
    </div>
  );
}

function SortablePluginCard({
  plugin,
  categoryId,
  isEditing,
  onRemove,
}: {
  plugin: PluginDefinition;
  categoryId: string;
  isEditing: boolean;
  onRemove: () => void;
}) {
  const dragId = `plugin::${categoryId}::${plugin.id}`;
  const sortableData = useMemo(
    () => ({ type: "Plugin" as const, pluginId: plugin.id, categoryId }),
    [plugin.id, categoryId],
  );

  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({
      id: dragId,
      data: sortableData,
      disabled: !isEditing,
    });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.35 : 1,
    zIndex: isDragging ? 50 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...(isEditing ? attributes : {})}
      {...(isEditing ? listeners : {})}
      title={plugin.description}
      className={`group relative rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-all dark:border-slate-800 dark:bg-[#1a1d27] ${
        isEditing
          ? "cursor-grab border-dashed border-blue-300/80 active:cursor-grabbing dark:border-blue-500/40"
          : "hover:-translate-y-[1px] hover:border-blue-400/80 hover:shadow-md dark:hover:border-blue-500/60"
      }`}
    >
      {isEditing ? (
        <div className="flex items-center justify-between px-4 py-3.5 pr-9">
          <PluginCardContent plugin={plugin} />
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              onRemove();
            }}
            aria-label={`${plugin.name} 제거`}
            className="absolute top-2.5 right-2.5 rounded-md p-1 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-500/15"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : (
        <Link
          to={plugin.path}
          className="block rounded-xl px-4 py-3.5 focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:outline-none"
        >
          <PluginCardContent plugin={plugin} />
        </Link>
      )}
    </div>
  );
}

function DroppableCategoryGrid({
  categoryId,
  isEditing,
  children,
}: {
  categoryId: string;
  isEditing: boolean;
  children: React.ReactNode;
}) {
  const droppableData = useMemo(
    () => ({ type: "CategoryDrop" as const, categoryId }),
    [categoryId],
  );
  const { setNodeRef, isOver } = useDroppable({
    id: `category-drop::${categoryId}`,
    data: droppableData,
    disabled: !isEditing,
  });

  return (
    <div
      ref={setNodeRef}
      className={`grid grid-cols-1 gap-3.5 rounded-xl transition-colors sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 ${
        isEditing && isOver
          ? "bg-blue-50/70 p-2 ring-2 ring-blue-400/60 dark:bg-blue-500/10"
          : ""
      }`}
    >
      {children}
    </div>
  );
}

function SortableCategorySection({
  category,
  isEditing,
  children,
}: {
  category: WorkspaceCategory;
  isEditing: boolean;
  children: (dragHandleProps: {
    attributes: ReturnType<typeof useSortable>["attributes"];
    listeners: ReturnType<typeof useSortable>["listeners"];
  }) => React.ReactNode;
}) {
  const sortableData = useMemo(
    () => ({ type: "Category" as const, categoryId: category.id }),
    [category.id],
  );

  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({
      id: `category::${category.id}`,
      data: sortableData,
      disabled: !isEditing,
    });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.45 : 1,
    zIndex: isDragging ? 40 : 1,
  };

  return (
    <section ref={setNodeRef} style={style} className="space-y-3">
      {children({ attributes, listeners })}
    </section>
  );
}

export default function Dashboard() {
  const { theme, toggleTheme } = useTheme();
  const searchInputRef = useRef<HTMLInputElement>(null);

  const [categories, setCategories] = useState<WorkspaceCategory[]>(
    DEFAULT_WORKSPACE_CATEGORIES,
  );
  const [collapsedIds, setCollapsedIds] = useState<string[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);

  const [selectedCategoryId, setSelectedCategoryId] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [isEditing, setIsEditing] = useState(false);

  // Drag overlay state
  const [activeDragPlugin, setActiveDragPlugin] = useState<PluginDefinition | null>(null);
  const [activeDragCategory, setActiveDragCategory] = useState<WorkspaceCategory | null>(
    null,
  );

  // Modals
  const [isAddCategoryOpen, setIsAddCategoryOpen] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");

  const [renamingCategory, setRenamingCategory] = useState<WorkspaceCategory | null>(null);
  const [renameCategoryName, setRenameCategoryName] = useState("");
  const [deletingCategory, setDeletingCategory] = useState<WorkspaceCategory | null>(null);
  const [isResetConfirmOpen, setIsResetConfirmOpen] = useState(false);

  const [addPluginTargetCategoryId, setAddPluginTargetCategoryId] = useState<
    string | null
  >(null);

  // Initial load
  useEffect(() => {
    loadWorkspaceConfig().then((saved) => {
      if (saved) {
        setCategories(saved.categories);
        setCollapsedIds(saved.collapsedCategoryIds);
      }
      setIsLoaded(true);
    });
  }, []);

  // Auto-save whenever categories or collapse state change
  useEffect(() => {
    if (!isLoaded) return;
    saveWorkspaceConfig({ categories, collapsedCategoryIds: collapsedIds });
  }, [categories, collapsedIds, isLoaded]);

  // Cross-platform Cmd/Ctrl+K shortcut to focus plugin search
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isModKeyPressed(e) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const totalPluginCount = useMemo(
    () => categories.reduce((sum, cat) => sum + cat.pluginIds.length, 0),
    [categories],
  );

  const assignedPluginIds = useMemo(() => {
    const set = new Set<string>();
    categories.forEach((cat) => cat.pluginIds.forEach((id) => set.add(id)));
    return set;
  }, [categories]);

  const unassignedCount = useMemo(
    () => ALL_PLUGINS.filter((p) => !assignedPluginIds.has(p.id)).length,
    [assignedPluginIds],
  );

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const visibleCategories = useMemo(() => {
    const base =
      selectedCategoryId === "all"
        ? categories
        : categories.filter((c) => c.id === selectedCategoryId);

    if (!normalizedQuery) {
      return base.map((cat) => ({
        category: cat,
        plugins: cat.pluginIds
          .map((id) => PLUGIN_REGISTRY[id])
          .filter((p): p is PluginDefinition => Boolean(p)),
      }));
    }

    return base
      .map((cat) => {
        const matchedPlugins = cat.pluginIds
          .map((id) => PLUGIN_REGISTRY[id])
          .filter((p): p is PluginDefinition => {
            if (!p) return false;
            const haystacks = [p.name, p.description, ...(p.keywords ?? [])];
            return haystacks.some((h) => h.toLowerCase().includes(normalizedQuery));
          });
        return { category: cat, plugins: matchedPlugins };
      })
      .filter((entry) => entry.plugins.length > 0);
  }, [categories, selectedCategoryId, normalizedQuery]);

  const toggleCollapse = (categoryId: string) => {
    setCollapsedIds((prev) =>
      prev.includes(categoryId)
        ? prev.filter((id) => id !== categoryId)
        : [...prev, categoryId],
    );
  };

  // Category CRUD
  const handleAddCategory = () => {
    const trimmed = newCategoryName.trim();
    if (!trimmed) return;
    const newCat: WorkspaceCategory = {
      id: `cat_${Date.now()}`,
      name: trimmed,
      pluginIds: [],
    };
    setCategories((prev) => [...prev, newCat]);
    setNewCategoryName("");
    setIsAddCategoryOpen(false);
    toast.success(`"${trimmed}" 카테고리가 추가되었습니다.`);
  };

  const handleRenameCategory = () => {
    if (!renamingCategory) return;
    const trimmed = renameCategoryName.trim();
    if (!trimmed) return;
    setCategories((prev) =>
      prev.map((c) => (c.id === renamingCategory.id ? { ...c, name: trimmed } : c)),
    );
    setRenamingCategory(null);
    setRenameCategoryName("");
  };

  const handleDeleteCategory = (cat: WorkspaceCategory) => {
    setDeletingCategory(cat);
  };

  const confirmDeleteCategory = () => {
    if (!deletingCategory) return;
    const target = deletingCategory;
    setCategories((prev) => prev.filter((c) => c.id !== target.id));
    setCollapsedIds((prev) => prev.filter((id) => id !== target.id));
    if (selectedCategoryId === target.id) {
      setSelectedCategoryId("all");
    }
    toast.success(`"${target.name}" 카테고리가 삭제되었습니다.`);
  };

  const handleAddPluginToCategory = (categoryId: string, pluginId: string) => {
    setCategories((prev) =>
      prev.map((c) => {
        if (c.id !== categoryId) return c;
        if (c.pluginIds.includes(pluginId)) return c;
        return { ...c, pluginIds: [...c.pluginIds, pluginId] };
      }),
    );
    toast.success(`${PLUGIN_REGISTRY[pluginId]?.name ?? "플러그인"}이 추가되었습니다.`);
  };

  const handleRemovePluginFromCategory = (categoryId: string, pluginId: string) => {
    setCategories((prev) =>
      prev.map((c) =>
        c.id === categoryId
          ? { ...c, pluginIds: c.pluginIds.filter((id) => id !== pluginId) }
          : c,
      ),
    );
  };

  const handleResetWorkspace = () => {
    setIsResetConfirmOpen(true);
  };

  const confirmResetWorkspace = () => {
    setCategories(DEFAULT_WORKSPACE_CATEGORIES);
    setCollapsedIds([]);
    setSelectedCategoryId("all");
    toast.success("워크스페이스가 기본 구성으로 초기화되었습니다.");
  };

  // Drag-and-drop handlers
  const handleDragStart = (event: DragStartEvent) => {
    const data = event.active.data.current;
    if (!data) return;

    if (data.type === "Plugin") {
      setActiveDragPlugin(PLUGIN_REGISTRY[data.pluginId as string] ?? null);
      setActiveDragCategory(null);
    } else if (data.type === "Category") {
      const cat = categories.find((c) => c.id === data.categoryId) ?? null;
      setActiveDragCategory(cat);
      setActiveDragPlugin(null);
    }
  };

  const handleDragOver = (event: DragOverEvent) => {
    const { active, over } = event;
    if (!over) return;

    const activeData = active.data.current;
    const overData = over.data.current;
    if (!activeData || activeData.type !== "Plugin" || !overData) return;

    const activeCatId = activeData.categoryId as string;
    const activePluginId = activeData.pluginId as string;

    const targetCatId =
      overData.type === "Plugin"
        ? (overData.categoryId as string)
        : overData.type === "CategoryDrop" || overData.type === "Category"
          ? (overData.categoryId as string)
          : null;

    if (!targetCatId || activeCatId === targetCatId) return;

    setCategories((prev) => {
      const sourceCat = prev.find((c) => c.id === activeCatId);
      const destCat = prev.find((c) => c.id === targetCatId);
      if (!sourceCat || !destCat) return prev;
      if (destCat.pluginIds.includes(activePluginId)) return prev;

      const overPluginId =
        overData.type === "Plugin" ? (overData.pluginId as string) : null;
      const insertIndex = overPluginId
        ? destCat.pluginIds.indexOf(overPluginId)
        : destCat.pluginIds.length;

      return prev.map((cat) => {
        if (cat.id === activeCatId) {
          return {
            ...cat,
            pluginIds: cat.pluginIds.filter((id) => id !== activePluginId),
          };
        }
        if (cat.id === targetCatId) {
          const nextIds = [...cat.pluginIds];
          const safeIndex = insertIndex >= 0 ? insertIndex : nextIds.length;
          nextIds.splice(safeIndex, 0, activePluginId);
          return { ...cat, pluginIds: nextIds };
        }
        return cat;
      });
    });
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveDragPlugin(null);
    setActiveDragCategory(null);
    if (!over || active.id === over.id) return;

    const activeData = active.data.current;
    const overData = over.data.current;
    if (!activeData || !overData) return;

    // Reorder categories
    if (activeData.type === "Category" && overData.type === "Category") {
      setCategories((prev) => {
        const oldIndex = prev.findIndex((c) => c.id === activeData.categoryId);
        const newIndex = prev.findIndex((c) => c.id === overData.categoryId);
        if (oldIndex < 0 || newIndex < 0) return prev;
        return arrayMove(prev, oldIndex, newIndex);
      });
      return;
    }

    // Reorder plugins within same category
    if (
      activeData.type === "Plugin" &&
      overData.type === "Plugin" &&
      activeData.categoryId === overData.categoryId
    ) {
      const catId = activeData.categoryId as string;
      const activePluginId = activeData.pluginId as string;
      const overPluginId = overData.pluginId as string;

      setCategories((prev) =>
        prev.map((cat) => {
          if (cat.id !== catId) return cat;
          const oldIndex = cat.pluginIds.indexOf(activePluginId);
          const newIndex = cat.pluginIds.indexOf(overPluginId);
          if (oldIndex < 0 || newIndex < 0) return cat;
          return { ...cat, pluginIds: arrayMove(cat.pluginIds, oldIndex, newIndex) };
        }),
      );
    }
  };

  const addPluginTargetCategory = categories.find(
    (c) => c.id === addPluginTargetCategoryId,
  );

  return (
    <div className="flex h-full flex-col bg-slate-50 text-slate-900 dark:bg-[#11131c] dark:text-slate-100">
      {/* Top Bar (matches reference screenshot layout) */}
      <header className="flex h-16 shrink-0 items-center justify-between gap-4 border-b border-slate-200 bg-white px-5 dark:border-slate-800 dark:bg-[#161923]">
        {/* Brand */}
        <div className="flex shrink-0 items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400">
            <LayoutGrid className="h-5 w-5" />
          </div>
          <span className="text-[17px] font-extrabold tracking-tight text-slate-900 dark:text-white">
            Work Efficiency Workspace
          </span>
        </div>

        {/* Center Search */}
        <div className="relative flex w-full max-w-md items-center">
          <Search className="pointer-events-none absolute left-3.5 h-4 w-4 text-slate-400" />
          <input
            ref={searchInputRef}
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="플러그인 검색 (이름 또는 설명)..."
            aria-label="플러그인 검색"
            className="h-10 w-full rounded-xl border border-transparent bg-slate-100/90 pr-16 pl-10 text-sm text-slate-800 placeholder-slate-400 transition-colors focus:border-blue-400 focus:bg-white focus:outline-none dark:bg-[#1e2230] dark:text-slate-100 dark:placeholder-slate-500 dark:focus:border-blue-500 dark:focus:bg-[#1a1d27]"
          />
          {searchQuery ? (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              aria-label="검색어 지우기"
              className="absolute right-2.5 rounded-md p-1 text-slate-400 hover:bg-slate-200/70 hover:text-slate-600 dark:hover:bg-slate-700"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : (
            <kbd className="pointer-events-none absolute right-3 hidden rounded border border-slate-200 bg-white px-1.5 py-0.5 font-sans text-[11px] font-medium text-slate-400 sm:inline-block dark:border-slate-700 dark:bg-[#161923]">
              {getModKeyLabel()}K
            </kbd>
          )}
        </div>

        {/* Right Controls */}
        <div className="flex shrink-0 items-center gap-2.5">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === "dark" ? "라이트 모드로 전환" : "다크 모드로 전환"}
            title={theme === "dark" ? "라이트 모드로 전환" : "다크 모드로 전환"}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:bg-[#1e2230] dark:text-slate-300 dark:hover:bg-slate-700"
          >
            {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={() => setIsEditing((prev) => !prev)}
            className={`flex h-9 items-center gap-2 rounded-xl border px-3.5 text-sm font-semibold transition-colors ${
              isEditing
                ? "border-blue-600 bg-blue-600 text-white hover:bg-blue-700"
                : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-[#1e2230] dark:text-slate-200 dark:hover:bg-slate-700"
            }`}
          >
            {isEditing ? (
              <>
                <Check className="h-4 w-4" />
                <span>Done Editing</span>
              </>
            ) : (
              <>
                <Pencil className="h-4 w-4" />
                <span>Edit Workspace</span>
              </>
            )}
          </button>
        </div>
      </header>

      {/* Body: Left Category Sidebar + Right Main Content */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* Left Sidebar */}
        <aside className="flex w-60 shrink-0 flex-col border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-[#161923]">
          <div className="flex items-center justify-between px-4 pt-4 pb-2.5">
            <span className="text-[11px] font-bold tracking-wider text-slate-400 uppercase dark:text-slate-500">
              CATEGORIES ({categories.length})
            </span>
            {isEditing && (
              <button
                type="button"
                onClick={() => setIsAddCategoryOpen(true)}
                title="새 카테고리 추가"
                className="rounded-md p-1 text-blue-600 transition-colors hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-500/15"
              >
                <FolderPlus className="h-4 w-4" />
              </button>
            )}
          </div>

          <nav aria-label="카테고리 목록" className="flex-1 space-y-1 overflow-y-auto px-3 pb-4">
            {/* 전체 보기 */}
            <button
              type="button"
              onClick={() => setSelectedCategoryId("all")}
              className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-sm transition-colors ${
                selectedCategoryId === "all"
                  ? "bg-blue-50 font-semibold text-blue-600 dark:bg-blue-500/15 dark:text-blue-400"
                  : "font-medium text-slate-600 hover:bg-slate-100/80 dark:text-slate-300 dark:hover:bg-slate-800/70"
              }`}
            >
              <span className="flex min-w-0 items-center gap-2.5">
                <Layers className="h-4 w-4 shrink-0" />
                <span className="truncate">전체 보기</span>
              </span>
              <span
                className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                  selectedCategoryId === "all"
                    ? "bg-blue-100 text-blue-700 dark:bg-blue-500/25 dark:text-blue-300"
                    : "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400"
                }`}
              >
                {totalPluginCount}
              </span>
            </button>

            <div className="my-2 border-t border-slate-100 dark:border-slate-800/80" />

            {/* Category Items */}
            {categories.map((cat) => {
              const isSelected = selectedCategoryId === cat.id;
              return (
                <div
                  key={cat.id}
                  className={`group flex w-full items-center gap-1 rounded-xl transition-colors ${
                    isSelected
                      ? "bg-blue-50 font-semibold text-blue-600 dark:bg-blue-500/15 dark:text-blue-400"
                      : "font-medium text-slate-600 hover:bg-slate-100/80 dark:text-slate-300 dark:hover:bg-slate-800/70"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setSelectedCategoryId(cat.id)}
                    className="flex min-w-0 flex-1 items-center justify-between px-3 py-2 text-left text-sm"
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <Folder className="h-4 w-4 shrink-0 opacity-75" />
                      <span className="truncate">{cat.name}</span>
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                        isSelected
                          ? "bg-blue-100 text-blue-700 dark:bg-blue-500/25 dark:text-blue-300"
                          : "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400"
                      }`}
                    >
                      {cat.pluginIds.length}
                    </span>
                  </button>
                  {isEditing && (
                    <button
                      type="button"
                      onClick={() => handleDeleteCategory(cat)}
                      aria-label={`${cat.name} 삭제`}
                      title={`${cat.name} 삭제`}
                      className="mr-1.5 rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-500/15"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              );
            })}
          </nav>

          {/* Bottom Edit Utilities */}
          {isEditing && (
            <div className="space-y-2 border-t border-slate-200 p-3 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setIsAddCategoryOpen(true)}
                className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-700"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>새 카테고리 추가</span>
              </button>
              <button
                type="button"
                onClick={handleResetWorkspace}
                className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-[#1e2230] dark:text-slate-300 dark:hover:bg-slate-700"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>기본 구성으로 초기화</span>
              </button>
            </div>
          )}
        </aside>

        {/* Main Workspace Canvas */}
        <main className="flex-1 overflow-y-auto px-7 py-6">
          {/* Edit Mode Banner */}
          {isEditing && (
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50/80 px-4 py-3 text-xs text-blue-800 dark:border-blue-500/30 dark:bg-blue-500/10 dark:text-blue-200">
              <p className="font-medium">
                편집 모드: 카드를 드래그해 순서를 바꾸거나 다른 카테고리로 이동할 수 있습니다.
                {unassignedCount > 0 && (
                  <span className="ml-2 rounded-full bg-blue-600 px-2 py-0.5 text-[11px] font-bold text-white">
                    미배치 플러그인 {unassignedCount}개
                  </span>
                )}
              </p>
              <button
                type="button"
                onClick={() => setIsAddCategoryOpen(true)}
                className="flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 font-semibold text-blue-700 shadow-xs transition-colors hover:bg-blue-100/60 dark:bg-[#1a1d27] dark:text-blue-300"
              >
                <FolderPlus className="h-3.5 w-3.5" />
                <span>카테고리 추가</span>
              </button>
            </div>
          )}

          {visibleCategories.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white/70 px-6 py-16 text-center dark:border-slate-700 dark:bg-[#1a1d27]/50">
              <Search className="mb-3 h-8 w-8 text-slate-400" />
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                {normalizedQuery
                  ? `"${searchQuery}"와 일치하는 플러그인이 없습니다.`
                  : "표시할 카테고리가 없습니다."}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {normalizedQuery
                  ? "다른 키워드로 검색하거나 검색어를 지워보세요."
                  : "우측 상단의 Edit Workspace에서 새 카테고리를 추가할 수 있습니다."}
              </p>
            </div>
          ) : (
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragStart={handleDragStart}
              onDragOver={handleDragOver}
              onDragEnd={handleDragEnd}
            >
              <SortableContext
                items={visibleCategories.map((entry) => `category::${entry.category.id}`)}
                strategy={verticalListSortingStrategy}
              >
                <div className="space-y-7">
                  {visibleCategories.map(({ category, plugins }) => {
                    const isCollapsed =
                      !normalizedQuery && collapsedIds.includes(category.id);

                    return (
                      <SortableCategorySection
                        key={category.id}
                        category={category}
                        isEditing={isEditing && !normalizedQuery}
                      >
                        {({ attributes, listeners }) => (
                          <>
                            {/* Category Header */}
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-1.5">
                                {isEditing && !normalizedQuery && (
                                  <button
                                    type="button"
                                    {...attributes}
                                    {...listeners}
                                    aria-label={`${category.name} 순서 이동`}
                                    className="cursor-grab rounded p-1 text-slate-400 hover:bg-slate-200/70 hover:text-slate-600 active:cursor-grabbing dark:hover:bg-slate-800"
                                  >
                                    <GripVertical className="h-4 w-4" />
                                  </button>
                                )}

                                <button
                                  type="button"
                                  onClick={() => toggleCollapse(category.id)}
                                  className="flex items-center gap-1.5 rounded-lg px-1 py-0.5 text-left transition-colors hover:bg-slate-200/50 dark:hover:bg-slate-800/70"
                                >
                                  {isCollapsed ? (
                                    <ChevronRight className="h-4 w-4 text-slate-500" />
                                  ) : (
                                    <ChevronDown className="h-4 w-4 text-slate-500" />
                                  )}
                                  <h2 className="text-[15px] font-bold text-slate-800 dark:text-slate-100">
                                    {category.name}
                                  </h2>
                                  <span className="ml-1 text-xs font-medium text-slate-400">
                                    ({plugins.length})
                                  </span>
                                </button>
                              </div>

                              {isEditing && (
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setAddPluginTargetCategoryId(category.id)
                                    }
                                    className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-blue-600 transition-colors hover:bg-blue-50 dark:border-slate-700 dark:bg-[#1a1d27] dark:text-blue-400 dark:hover:bg-blue-500/15"
                                  >
                                    <Plus className="h-3.5 w-3.5" />
                                    <span>플러그인 추가</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setRenamingCategory(category);
                                      setRenameCategoryName(category.name);
                                    }}
                                    aria-label={`${category.name} 이름 변경`}
                                    className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-200/70 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                                  >
                                    <Pencil className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteCategory(category)}
                                    aria-label={`${category.name} 삭제`}
                                    className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-500/15"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              )}
                            </div>

                            {/* Category Plugin Cards */}
                            {!isCollapsed && (
                              <SortableContext
                                items={plugins.map(
                                  (p) => `plugin::${category.id}::${p.id}`,
                                )}
                                strategy={rectSortingStrategy}
                              >
                                <DroppableCategoryGrid
                                  categoryId={category.id}
                                  isEditing={isEditing && !normalizedQuery}
                                >
                                  {plugins.length === 0 ? (
                                    <div className="col-span-full flex items-center justify-between rounded-xl border border-dashed border-slate-200 bg-white/50 px-4 py-4 text-xs text-slate-400 dark:border-slate-800 dark:bg-[#1a1d27]/40">
                                      <span>
                                        아직 배치된 플러그인이 없습니다. 새 업무 플러그인을 개발해 추가해보세요.
                                      </span>
                                      {isEditing && (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setAddPluginTargetCategoryId(category.id)
                                          }
                                          className="ml-3 shrink-0 font-semibold text-blue-600 hover:underline dark:text-blue-400"
                                        >
                                          + 플러그인 추가
                                        </button>
                                      )}
                                    </div>
                                  ) : (
                                    plugins.map((plugin) => (
                                      <SortablePluginCard
                                        key={`${category.id}-${plugin.id}`}
                                        plugin={plugin}
                                        categoryId={category.id}
                                        isEditing={isEditing && !normalizedQuery}
                                        onRemove={() =>
                                          handleRemovePluginFromCategory(
                                            category.id,
                                            plugin.id,
                                          )
                                        }
                                      />
                                    ))
                                  )}
                                </DroppableCategoryGrid>
                              </SortableContext>
                            )}
                          </>
                        )}
                      </SortableCategorySection>
                    );
                  })}
                </div>
              </SortableContext>

              <DragOverlay
                dropAnimation={{
                  sideEffects: defaultDropAnimationSideEffects({
                    styles: { active: { opacity: "0.4" } },
                  }),
                }}
              >
                {activeDragPlugin ? (
                  <div className="rounded-xl border border-blue-400 bg-white px-4 py-3.5 shadow-xl dark:border-blue-500 dark:bg-[#1a1d27]">
                    <PluginCardContent plugin={activeDragPlugin} />
                  </div>
                ) : activeDragCategory ? (
                  <div className="rounded-xl border border-blue-400 bg-white px-4 py-2.5 text-sm font-bold shadow-xl dark:border-blue-500 dark:bg-[#1a1d27]">
                    {activeDragCategory.name} ({activeDragCategory.pluginIds.length})
                  </div>
                ) : null}
              </DragOverlay>
            </DndContext>
          )}
        </main>
      </div>

      {/* Add Category Modal */}
      <ModalDialog
        open={isAddCategoryOpen}
        title="새 카테고리 추가"
        onClose={() => {
          setIsAddCategoryOpen(false);
          setNewCategoryName("");
        }}
        footer={
          <>
            <button
              type="button"
              onClick={() => setIsAddCategoryOpen(false)}
              className="rounded-lg px-3.5 py-2 text-sm font-medium text-slate-600 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              취소
            </button>
            <button
              type="button"
              onClick={handleAddCategory}
              disabled={!newCategoryName.trim()}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-50"
            >
              추가
            </button>
          </>
        }
      >
        <label className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300">
          카테고리 이름
        </label>
        <input
          type="text"
          value={newCategoryName}
          onChange={(e) => setNewCategoryName(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleAddCategory()}
          placeholder="예: 슬랙 아카이브, 리서치 도구"
          autoFocus
          className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-[#11131c] dark:text-slate-100"
        />
      </ModalDialog>

      {/* Rename Category Modal */}
      <ModalDialog
        open={Boolean(renamingCategory)}
        title="카테고리 이름 변경"
        onClose={() => {
          setRenamingCategory(null);
          setRenameCategoryName("");
        }}
        footer={
          <>
            <button
              type="button"
              onClick={() => setRenamingCategory(null)}
              className="rounded-lg px-3.5 py-2 text-sm font-medium text-slate-600 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              취소
            </button>
            <button
              type="button"
              onClick={handleRenameCategory}
              disabled={!renameCategoryName.trim()}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-50"
            >
              저장
            </button>
          </>
        }
      >
        <label className="mb-2 block text-sm font-medium text-slate-700 dark:text-slate-300">
          새 이름
        </label>
        <input
          type="text"
          value={renameCategoryName}
          onChange={(e) => setRenameCategoryName(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleRenameCategory()}
          autoFocus
          className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-[#11131c] dark:text-slate-100"
        />
      </ModalDialog>

      {/* Add Plugin to Category Modal */}
      <ModalDialog
        open={Boolean(addPluginTargetCategory)}
        title={`플러그인 추가 — ${addPluginTargetCategory?.name ?? ""}`}
        maxWidthClass="max-w-lg"
        onClose={() => setAddPluginTargetCategoryId(null)}
        footer={
          <button
            type="button"
            onClick={() => setAddPluginTargetCategoryId(null)}
            className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 dark:bg-slate-700 dark:hover:bg-slate-600"
          >
            닫기
          </button>
        }
      >
        <div className="max-h-80 space-y-2 overflow-y-auto">
          {ALL_PLUGINS.map((plugin) => {
            const alreadyInTarget =
              addPluginTargetCategory?.pluginIds.includes(plugin.id) ?? false;

            return (
              <div
                key={plugin.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-3 dark:border-slate-800"
              >
                <div className="min-w-0 flex-1">
                  <PluginCardContent plugin={plugin} />
                  <p className="mt-1.5 pl-12 text-xs text-slate-500 dark:text-slate-400">
                    {plugin.description}
                  </p>
                </div>

                {alreadyInTarget ? (
                  <span className="shrink-0 rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                    추가됨
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      if (addPluginTargetCategory) {
                        handleAddPluginToCategory(addPluginTargetCategory.id, plugin.id);
                      }
                    }}
                    className="shrink-0 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-blue-700"
                  >
                    추가
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </ModalDialog>

      {/* Delete Category Confirmation */}
      <ConfirmDialog
        open={Boolean(deletingCategory)}
        title="카테고리 삭제"
        description={
          deletingCategory
            ? `"${deletingCategory.name}" 카테고리를 삭제하시겠습니까? (카테고리에 배치된 플러그인은 삭제되지 않으며, 편집 모드에서 다시 추가할 수 있습니다.)`
            : ""
        }
        confirmLabel="삭제"
        destructive
        onConfirm={confirmDeleteCategory}
        onCancel={() => setDeletingCategory(null)}
      />

      {/* Reset Workspace Confirmation */}
      <ConfirmDialog
        open={isResetConfirmOpen}
        title="워크스페이스 초기화"
        description="워크스페이스 카테고리와 플러그인 배치를 기본 구성으로 초기화하시겠습니까?"
        confirmLabel="초기화"
        destructive
        onConfirm={confirmResetWorkspace}
        onCancel={() => setIsResetConfirmOpen(false)}
      />
    </div>
  );
}
