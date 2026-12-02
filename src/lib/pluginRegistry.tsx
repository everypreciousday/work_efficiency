import React from "react";
import { FileEdit } from "lucide-react";
import MarkdownEditor from "../pages/MarkdownEditor";

export type PluginColorTone =
  | "blue"
  | "emerald"
  | "violet"
  | "amber"
  | "rose"
  | "cyan"
  | "slate";

export interface PluginDefinition {
  id: string;
  name: string;
  description: string;
  path: string;
  tone: PluginColorTone;
  icon: React.ComponentType<{ className?: string }>;
  component: React.ComponentType;
  keywords?: string[];
}

export interface WorkspaceCategory {
  id: string;
  name: string;
  pluginIds: string[];
}

export const TONE_STYLES: Record<
  PluginColorTone,
  { badgeBg: string; iconColor: string }
> = {
  blue: {
    badgeBg: "bg-blue-50 dark:bg-blue-500/15",
    iconColor: "text-blue-600 dark:text-blue-400",
  },
  emerald: {
    badgeBg: "bg-emerald-50 dark:bg-emerald-500/15",
    iconColor: "text-emerald-600 dark:text-emerald-400",
  },
  violet: {
    badgeBg: "bg-violet-50 dark:bg-violet-500/15",
    iconColor: "text-violet-600 dark:text-violet-400",
  },
  amber: {
    badgeBg: "bg-amber-50 dark:bg-amber-500/15",
    iconColor: "text-amber-600 dark:text-amber-400",
  },
  rose: {
    badgeBg: "bg-rose-50 dark:bg-rose-500/15",
    iconColor: "text-rose-600 dark:text-rose-400",
  },
  cyan: {
    badgeBg: "bg-cyan-50 dark:bg-cyan-500/15",
    iconColor: "text-cyan-600 dark:text-cyan-400",
  },
  slate: {
    badgeBg: "bg-slate-100 dark:bg-slate-700/50",
    iconColor: "text-slate-600 dark:text-slate-300",
  },
};

/**
 * Central plugin registry.
 * Adding a new workplace efficiency plugin only requires registering it here
 * (App routes and the Workspace Dashboard pick it up automatically).
 */
export const PLUGIN_REGISTRY: Record<string, PluginDefinition> = {
  markdown_editor: {
    id: "markdown_editor",
    name: "Markdown Editor",
    description: "마크다운 기반 업무 노트, 회의록, 문서 작성 및 폴더 관리 에디터",
    path: "/plugins/markdown-editor",
    tone: "blue",
    icon: FileEdit,
    component: MarkdownEditor,
    keywords: ["markdown", "note", "memo", "문서", "노트", "회의록", "마크다운"],
  },
};

export const ALL_PLUGINS: PluginDefinition[] = Object.values(PLUGIN_REGISTRY);

export const DEFAULT_WORKSPACE_CATEGORIES: WorkspaceCategory[] = [
  {
    id: "notes_docs",
    name: "문서 · 노트",
    pluginIds: ["markdown_editor"],
  },
  {
    id: "links_archive",
    name: "링크 · 슬랙 보관함",
    pluginIds: [],
  },
  {
    id: "research_search",
    name: "자료 조사 · 검색",
    pluginIds: [],
  },
  {
    id: "utilities",
    name: "업무 유틸리티",
    pluginIds: [],
  },
];
