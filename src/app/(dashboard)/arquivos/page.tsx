"use client";

import { useState } from "react";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { Modal } from "@/components/ui/modal";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useFiles } from "@/hooks/use-files";
import { formatDate, cn } from "@/lib/utils";
import {
  FolderOpen, Folder, FileText, Image, Film, File,
  Upload, Plus, Trash2, ChevronRight, ArrowLeft,
} from "lucide-react";

const FILE_TYPE_ICONS: Record<string, typeof FileText> = {
  image: Image,
  video: Film,
  document: FileText,
  contract: FileText,
  receipt: FileText,
  other: File,
};

export default function ArquivosPage() {
  const {
    currentFiles, currentSubfolders, currentFolder, currentFolderObj,
    breadcrumbs, setCurrentFolder, addFile, deleteFile,
    addFolder, deleteFolder, formatSize,
  } = useFiles();

  const [showNewFolder, setShowNewFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState("");
  const [showUpload, setShowUpload] = useState(false);

  function handleCreateFolder(e: React.FormEvent) {
    e.preventDefault();
    if (!newFolderName.trim()) return;
    addFolder({ name: newFolderName.trim(), parent_id: currentFolder });
    setNewFolderName("");
    setShowNewFolder(false);
  }

  function handleSimulateUpload() {
    const names = ["contrato_v2.pdf", "foto_cerimonia_001.jpg", "teaser_final.mp4", "proposta_2024.pdf", "album_preview.png"];
    const types: Array<"document" | "image" | "video"> = ["document", "image", "video", "document", "image"];
    const sizes = [245000, 3200000, 15800000, 180000, 5400000];
    const idx = Math.floor(Math.random() * names.length);

    addFile({
      name: names[idx],
      type: types[idx],
      size: sizes[idx],
      folder: currentFolder || "",
      mime_type: types[idx] === "image" ? "image/jpeg" : types[idx] === "video" ? "video/mp4" : "application/pdf",
      url: "#",
    });
    setShowUpload(false);
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Arquivos"
        description="Central de documentos e arquivos da empresa"
        action={{ label: "+ Upload", onClick: () => setShowUpload(true) }}
      />

      {/* Breadcrumbs */}
      <div className="flex items-center gap-1 text-sm">
        {breadcrumbs.map((folder, i) => (
          <div key={folder.id} className="flex items-center gap-1">
            {i > 0 && <ChevronRight className="h-3.5 w-3.5 text-neutral-400" />}
            <button
              onClick={() => setCurrentFolder(folder.id)}
              className={cn(
                "rounded px-1.5 py-0.5 hover:bg-neutral-100",
                folder.id === currentFolder
                  ? "font-medium text-neutral-900"
                  : "text-neutral-500"
              )}
            >
              {folder.name}
            </button>
          </div>
        ))}
      </div>

      {/* Actions bar */}
      <div className="flex items-center gap-2">
        {currentFolder !== null && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              const parent = breadcrumbs[breadcrumbs.length - 2];
              if (parent) setCurrentFolder(parent.id);
            }}
          >
            <ArrowLeft className="mr-1 h-4 w-4" /> Voltar
          </Button>
        )}
        <Button variant="outline" size="sm" onClick={() => setShowNewFolder(true)}>
          <Plus className="mr-1 h-4 w-4" /> Nova pasta
        </Button>
      </div>

      {/* Folders */}
      {currentSubfolders.length > 0 && (
        <div>
          <h3 className="mb-2 text-xs font-semibold uppercase text-neutral-400">Pastas</h3>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {currentSubfolders.map((folder) => (
              <button
                key={folder.id}
                onClick={() => setCurrentFolder(folder.id)}
                className="group flex items-center gap-3 rounded-xl border border-neutral-200 bg-white p-3 text-left transition-all hover:border-brand-300 hover:shadow-sm"
              >
                <Folder className="h-8 w-8 text-brand-500" />
                <div className="flex-1 min-w-0">
                  <p className="truncate text-sm font-medium text-neutral-900">{folder.name}</p>
                  <p className="text-xs text-neutral-400">
                    {formatDate(folder.created_at.slice(0, 10))}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Files */}
      {currentFiles.length > 0 ? (
        <div>
          <h3 className="mb-2 text-xs font-semibold uppercase text-neutral-400">Arquivos</h3>
          <div className="space-y-2">
            {currentFiles.map((file) => {
              const Icon = FILE_TYPE_ICONS[file.type] || File;
              return (
                <div
                  key={file.id}
                  className="flex items-center gap-3 rounded-lg border border-neutral-200 bg-white px-4 py-3 hover:shadow-sm transition-shadow"
                >
                  <Icon className="h-5 w-5 text-neutral-400 shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="truncate text-sm font-medium text-neutral-900">{file.name}</p>
                    <p className="text-xs text-neutral-500">
                      {formatSize(file.size)} &middot; {formatDate(file.uploaded_at.slice(0, 10))}
                    </p>
                  </div>
                  <button
                    onClick={() => deleteFile(file.id)}
                    className="rounded-lg p-1.5 text-neutral-400 hover:bg-red-50 hover:text-red-500"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        currentSubfolders.length === 0 && (
          <EmptyState
            icon={FolderOpen}
            title="Pasta vazia"
            description="Faça upload de arquivos ou crie subpastas para organizar seus documentos."
            action={{ label: "+ Upload", onClick: () => setShowUpload(true) }}
          />
        )
      )}

      {/* Modal nova pasta */}
      <Modal
        open={showNewFolder}
        onClose={() => setShowNewFolder(false)}
        title="Nova pasta"
        description={`Criar dentro de: ${currentFolderObj?.name || "Raiz"}`}
        size="sm"
      >
        <form onSubmit={handleCreateFolder} className="space-y-4">
          <Input
            id="folder_name"
            name="folder_name"
            label="Nome da pasta"
            placeholder="Ex: Casamento Maria & João"
            value={newFolderName}
            onChange={(e) => setNewFolderName(e.target.value)}
            required
          />
          <div className="flex justify-end gap-3">
            <Button type="button" variant="outline" onClick={() => setShowNewFolder(false)}>
              Cancelar
            </Button>
            <Button type="submit">Criar pasta</Button>
          </div>
        </form>
      </Modal>

      {/* Modal upload simulado */}
      <Modal
        open={showUpload}
        onClose={() => setShowUpload(false)}
        title="Upload de arquivo"
        description="Envie documentos, fotos ou vídeos"
        size="sm"
      >
        <div className="space-y-4">
          <div className="flex flex-col items-center rounded-xl border-2 border-dashed border-neutral-300 bg-neutral-50 p-8">
            <Upload className="mb-3 h-10 w-10 text-neutral-400" />
            <p className="text-sm font-medium text-neutral-700">
              Área de upload
            </p>
            <p className="mt-1 text-xs text-neutral-500">
              O upload real será habilitado após conectar o Supabase Storage
            </p>
          </div>
          <div className="flex justify-end gap-3">
            <Button variant="outline" onClick={() => setShowUpload(false)}>
              Cancelar
            </Button>
            <Button onClick={handleSimulateUpload}>
              Simular upload
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
