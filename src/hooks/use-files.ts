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

export type CreateFolderData = Pick<Folder, "name" | "parent_id">;

const FILE_TYPE_MAP: Record<string, FileItem["type"]> = {
  "image/jpeg": "image",
  "image/png": "image",
  "image/webp": "image",
  "image/gif": "image",
  "video/mp4": "video",
  "video/quicktime": "video",
  "video/webm": "video",
  "application/pdf": "document",
  "application/msword": "document",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "document",
  "application/vnd.ms-excel": "document",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": "document",
  "text/plain": "document",
  "text/csv": "document",
};

const BUCKET = "arquivos";

export function useFiles() {
  const [files, setFiles] = useState<FileItem[]>([]);
  const [folders, setFolders] = useState<Folder[]>([]);
  const [currentFolder, setCurrentFolder] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);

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

  const uploadFile = useCallback(async (
    file: File,
    options?: { folderId?: string | null; weddingId?: string; clientId?: string }
  ) => {
    setUploading(true);
    try {
      const timestamp = Date.now();
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      const storagePath = `${timestamp}_${safeName}`;

      const { error: uploadError } = await supabase.storage
        .from(BUCKET)
        .upload(storagePath, file, {
          cacheControl: "3600",
          upsert: false,
        });

      if (uploadError) {
        console.error("Upload error:", uploadError);
        return null;
      }

      const { data: urlData } = supabase.storage
        .from(BUCKET)
        .getPublicUrl(storagePath);

      const signedUrl = urlData?.publicUrl || storagePath;

      const fileType = FILE_TYPE_MAP[file.type] || "other";
      const entityType = options?.weddingId ? "wedding" : options?.clientId ? "client" : "file";
      const entityId = options?.weddingId || options?.clientId || "00000000-0000-0000-0000-000000000000";

      const { data: row, error: dbError } = await supabase
        .from("attachments")
        .insert({
          entity_type: entityType,
          entity_id: entityId,
          file_name: file.name,
          file_url: storagePath,
          file_size: file.size,
          mime_type: file.type,
          file_type: fileType,
          folder_id: options?.folderId || null,
        })
        .select()
        .single();

      if (dbError || !row) {
        console.error("DB error:", dbError);
        return null;
      }

      const newFile: FileItem = {
        id: row.id,
        name: file.name,
        type: fileType,
        size: file.size,
        folder: row.folder_id || "",
        mime_type: file.type,
        url: row.file_url,
        uploaded_at: row.created_at,
      };
      setFiles((prev) => [newFile, ...prev]);
      return newFile;
    } finally {
      setUploading(false);
    }
  }, [supabase]);

  const deleteFile = useCallback(async (id: string) => {
    const file = files.find((f) => f.id === id);
    if (!file) return;

    if (file.url && file.url !== "#") {
      await supabase.storage.from(BUCKET).remove([file.url]);
    }

    const { error } = await supabase.from("attachments").delete().eq("id", id);
    if (!error) {
      setFiles((prev) => prev.filter((f) => f.id !== id));
    }
  }, [supabase, files]);

  const getFileUrl = useCallback(async (storagePath: string) => {
    const { data, error } = await supabase.storage
      .from(BUCKET)
      .createSignedUrl(storagePath, 3600);

    if (!error && data) return data.signedUrl;
    return null;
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
    const folderFiles = files.filter((f) => f.folder === id);
    for (const f of folderFiles) {
      if (f.url && f.url !== "#") {
        await supabase.storage.from(BUCKET).remove([f.url]);
      }
    }

    const { error } = await supabase.from("folders").delete().eq("id", id);
    if (!error) {
      setFolders((prev) => prev.filter((f) => f.id !== id));
      setFiles((prev) => prev.filter((f) => f.folder !== id));
    }
  }, [supabase, files]);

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

  const addExternalLink = useCallback(async (data: {
    name: string;
    url: string;
    fileType?: FileItem["type"];
    folderId?: string | null;
  }) => {
    const { data: row, error } = await supabase
      .from("attachments")
      .insert({
        entity_type: "file",
        entity_id: "00000000-0000-0000-0000-000000000000",
        file_name: data.name,
        file_url: data.url,
        file_size: 0,
        mime_type: "text/x-uri",
        file_type: data.fileType || "other",
        folder_id: data.folderId || null,
      })
      .select()
      .single();

    if (error || !row) {
      console.error("External link error:", error);
      return null;
    }

    const newFile: FileItem = {
      id: row.id,
      name: data.name,
      type: data.fileType || "other",
      size: 0,
      folder: row.folder_id || "",
      mime_type: "text/x-uri",
      url: row.file_url,
      uploaded_at: row.created_at,
    };
    setFiles((prev) => [newFile, ...prev]);
    return newFile;
  }, [supabase]);

  return {
    files,
    folders,
    loading,
    uploading,
    currentFiles,
    currentSubfolders,
    currentFolder,
    currentFolderObj,
    breadcrumbs,
    setCurrentFolder,
    uploadFile,
    addExternalLink,
    deleteFile,
    getFileUrl,
    addFolder,
    deleteFolder,
    formatSize,
    refetch: () => Promise.all([fetchFolders(), fetchFiles()]),
  };
}
