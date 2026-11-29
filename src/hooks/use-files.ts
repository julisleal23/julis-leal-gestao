"use client";

import { useState, useCallback } from "react";

export interface FileItem {
  id: string;
  name: string;
  type: "image" | "video" | "document" | "contract" | "receipt" | "other";
  size: number;
  folder: string;
  mime_type: string;
  url: string;
  uploaded_at: string;
  wedding_id?: string;
  client_id?: string;
}

export interface Folder {
  id: string;
  name: string;
  parent_id: string | null;
  created_at: string;
}

export type CreateFileData = Omit<FileItem, "id" | "uploaded_at">;
export type CreateFolderData = Pick<Folder, "name" | "parent_id">;

const FILE_TYPE_MAP: Record<string, FileItem["type"]> = {
  "image/jpeg": "image",
  "image/png": "image",
  "image/webp": "image",
  "video/mp4": "video",
  "video/quicktime": "video",
  "application/pdf": "document",
};

export function useFiles() {
  const [files, setFiles] = useState<FileItem[]>([]);
  const [folders, setFolders] = useState<Folder[]>([
    { id: "root", name: "Raiz", parent_id: null, created_at: "2024-01-01T00:00:00Z" },
    { id: "contratos", name: "Contratos", parent_id: "root", created_at: "2024-01-01T00:00:00Z" },
    { id: "propostas", name: "Propostas", parent_id: "root", created_at: "2024-01-01T00:00:00Z" },
    { id: "comprovantes", name: "Comprovantes", parent_id: "root", created_at: "2024-01-01T00:00:00Z" },
    { id: "casamentos", name: "Casamentos", parent_id: "root", created_at: "2024-01-01T00:00:00Z" },
  ]);
  const [currentFolder, setCurrentFolder] = useState("root");

  const addFile = useCallback((data: CreateFileData) => {
    const file: FileItem = {
      ...data,
      id: crypto.randomUUID(),
      uploaded_at: new Date().toISOString(),
    };
    setFiles((prev) => [file, ...prev]);
    return file;
  }, []);

  const deleteFile = useCallback((id: string) => {
    setFiles((prev) => prev.filter((f) => f.id !== id));
  }, []);

  const addFolder = useCallback((data: CreateFolderData) => {
    const folder: Folder = {
      ...data,
      id: crypto.randomUUID(),
      created_at: new Date().toISOString(),
    };
    setFolders((prev) => [...prev, folder]);
    return folder;
  }, []);

  const deleteFolder = useCallback((id: string) => {
    setFolders((prev) => prev.filter((f) => f.id !== id));
    setFiles((prev) => prev.filter((f) => f.folder !== id));
  }, []);

  const currentFiles = files.filter((f) => f.folder === currentFolder);
  const currentSubfolders = folders.filter((f) => f.parent_id === currentFolder);
  const currentFolderObj = folders.find((f) => f.id === currentFolder);

  const breadcrumbs: Folder[] = [];
  let walk: Folder | undefined = currentFolderObj;
  while (walk) {
    breadcrumbs.unshift(walk);
    walk = folders.find((f) => f.id === walk!.parent_id);
  }

  function formatSize(bytes: number) {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  return {
    files,
    folders,
    currentFiles,
    currentSubfolders,
    currentFolder,
    currentFolderObj,
    breadcrumbs,
    setCurrentFolder,
    addFile,
    deleteFile,
    addFolder,
    deleteFolder,
    formatSize,
  };
}
