"use client";

import { useState, useCallback, useMemo, useEffect } from "react";
import { createClient } from "@/lib/supabase/client";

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
  const [folders, setFolders] = useState<Folder[]>([]);
  const [currentFolder, setCurrentFolder] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const supabase = createClient();

  const fetchFolders = useCallback(async () => {
    const { data, error } = await supabase
      .from("folders")
      .select("*")
      .order("name");

    if (!error && data) {
      setFolders(data as Folder[]);
    }
  }, [supabase]);

  const fetchFiles = useCallback(async () => {
    const { data, error } = await supabase
      .from("attachments")
      .select("*")
      .order("created_at", { ascending: false });

    if (!error && data) {
      const mapped: FileItem[] = data.map((row) => ({
        id: row.id,
        name: row.file_name,
        type: (row.file_type as FileItem["type"]) || FILE_TYPE_MAP[row.mime_type || ""] || "other",
        size: row.file_size || 0,
        folder: row.folder_id || "",
        mime_type: row.mime_type || "",
        url: row.file_url,
        uploaded_at: row.created_at,
        wedding_id: row.entity_type === "wedding" ? row.entity_id : undefined,
        client_id: row.entity_type === "client" ? row.entity_id : undefined,
      }));
      setFiles(mapped);
    }
  }, [supabase]);

  useEffect(() => {
    setLoading(true);
    Promise.all([fetchFolders(), fetchFiles()]).finally(() => setLoading(false));
  }, [fetchFolders, fetchFiles]);

  const addFile = useCallback(async (data: CreateFileData) => {
    const fileType = FILE_TYPE_MAP[data.mime_type] || data.type || "other";
    const { data: row, error } = await supabase
      .from("attachments")
      .insert({
        entity_type: data.wedding_id ? "wedding" : data.client_id ? "client" : "file",
        entity_id: data.wedding_id || data.client_id || "00000000-0000-0000-0000-000000000000",
        file_name: data.name,
        file_url: data.url,
        file_size: data.size,
        mime_type: data.mime_type,
        file_type: fileType,
        folder_id: data.folder || null,
      })
      .select()
      .single();

    if (!error && row) {
      const file: FileItem = {
        id: row.id,
        name: row.file_name,
        type: fileType,
        size: row.file_size || 0,
        folder: row.folder_id || "",
        mime_type: row.mime_type || "",
        url: row.file_url,
        uploaded_at: row.created_at,
      };
      setFiles((prev) => [file, ...prev]);
      return file;
    }
    return null;
  }, [supabase]);

  const deleteFile = useCallback(async (id: string) => {
    const { error } = await supabase.from("attachments").delete().eq("id", id);
    if (!error) {
      setFiles((prev) => prev.filter((f) => f.id !== id));
    }
  }, [supabase]);

  const addFolder = useCallback(async (data: CreateFolderData) => {
    const { data: row, error } = await supabase
      .from("folders")
      .insert({ name: data.name, parent_id: data.parent_id })
      .select()
      .single();

    if (!error && row) {
      const folder = row as Folder;
      setFolders((prev) => [...prev, folder]);
      return folder;
    }
    return null;
  }, [supabase]);

  const deleteFolder = useCallback(async (id: string) => {
    const { error } = await supabase.from("folders").delete().eq("id", id);
    if (!error) {
      setFolders((prev) => prev.filter((f) => f.id !== id));
      setFiles((prev) => prev.filter((f) => f.folder !== id));
    }
  }, [supabase]);

  const rootFolders = useMemo(() => folders.filter((f) => !f.parent_id), [folders]);

  const currentFiles = useMemo(
    () => (currentFolder ? files.filter((f) => f.folder === currentFolder) : files.filter((f) => !f.folder)),
    [files, currentFolder]
  );

  const currentSubfolders = useMemo(
    () => (currentFolder ? folders.filter((f) => f.parent_id === currentFolder) : rootFolders),
    [folders, currentFolder, rootFolders]
  );

  const currentFolderObj = useMemo(
    () => folders.find((f) => f.id === currentFolder) || null,
    [folders, currentFolder]
  );

  const breadcrumbs = useMemo(() => {
    const crumbs: Folder[] = [];
    let walk = currentFolderObj;
    while (walk) {
      crumbs.unshift(walk);
      walk = folders.find((f) => f.id === walk!.parent_id) || null;
    }
    return crumbs;
  }, [currentFolderObj, folders]);

  function formatSize(bytes: number) {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  return {
    files,
    folders,
    loading,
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
    refetch: () => Promise.all([fetchFolders(), fetchFiles()]),
  };
}
