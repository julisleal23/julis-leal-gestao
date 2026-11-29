"use client";

import { useState, useRef, useCallback } from "react";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useFiles } from "@/hooks/use-files";
import { formatDate, cn } from "@/lib/utils";
import {
  FolderOpen, Folder, FileText, Image, Film, File,
  Upload, Plus, Trash2, ChevronRight, ArrowLeft,
  Download, Loader2, Link, ExternalLink,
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
    breadcrumbs, setCurrentFolder, uploadFile, addExternalLink, deleteFile, getFileUrl,
    addFolder, deleteFolder, formatSize, uploading,
  } = useFiles();

  const [showNewFolder, setShowNewFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState("");
  const [showUpload, setShowUpload] = useState(false);
  const [showLinkModal, setShowLinkModal] = useState(false);
  const [linkName, setLinkName] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [linkType, setLinkType] = useState<"video" | "image" | "document" | "other">("video");
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  function handleCreateFolder(e: React.FormEvent) {
    e.preventDefault();
    if (!newFolderName.trim()) return;
    addFolder({ name: newFolderName.trim(), parent_id: currentFolder });
    setNewFolderName("");
    setShowNewFolder(false);
  }

  const handleFiles = useCallback(async (fileList: FileList) => {
    const arr = Array.from(fileList);
    for (const file of arr) {
      await uploadFile(file, { folderId: currentFolder });
    }
    setShowUpload(false);
  }, [uploadFile, currentFolder]);

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragOver(false);
    if (e.dataTransfer.files.length > 0) {
      handleFiles(e.dataTransfer.files);
    }
  }

  function isExternalLink(file: { mime_type: string; size: number }) {
    return file.mime_type === "text/x-uri" && file.size === 0;
  }

  async function handleSaveLink(e: React.FormEvent) {
    e.preventDefault();
    if (!linkName.trim() || !linkUrl.trim()) return;
    await addExternalLink({
      name: linkName.trim(),
      url: linkUrl.trim(),
      fileType: linkType,
      folderId: currentFolder,
    });
    setLinkName("");
    setLinkUrl("");
    setLinkType("video");
    setShowLinkModal(false);
  }

  async function handleDownload(file: { url: string; name: string }) {
    const signedUrl = await getFileUrl(file.url);
    if (signedUrl) {
      window.open(signedUrl, "_blank");
    }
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
        <button
          onClick={() => setCurrentFolder(null)}
          className={cn(
            "rounded px-1.5 py-0.5 hover:bg-neutral-100",
            currentFolder === null ? "font-medium text-neutral-900" : "text-neutral-500"
          )}
        >
          Raiz
        </button>
        {breadcrumbs.map((folder) => (
          <div key={folder.id} className="flex items-center gap-1">
            <ChevronRight className="h-3.5 w-3.5 text-neutral-400" />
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
              const parent = breadcrumbs.length >= 2
                ? breadcrumbs[breadcrumbs.length - 2]
                : null;
              setCurrentFolder(parent?.id ?? null);
            }}
          >
            <ArrowLeft className="mr-1 h-4 w-4" /> Voltar
          </Button>
        )}
        <Button variant="outline" size="sm" onClick={() => setShowNewFolder(true)}>
          <Plus className="mr-1 h-4 w-4" /> Nova pasta
        </Button>
        <Button variant="outline" size="sm" onClick={() => setShowLinkModal(true)}>
          <Link className="mr-1 h-4 w-4" /> Salvar link externo
        </Button>
      </div>

      {/* Drop zone overlay */}
      <div
        className={cn(
          "relative rounded-xl border-2 border-dashed p-1 transition-colors",
          dragOver ? "border-brand-400 bg-brand-50/50" : "border-transparent"
        )}
        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
      >
        {dragOver && (
          <div className="absolute inset-0 z-10 flex items-center justify-center rounded-xl bg-brand-50/80">
            <div className="text-center">
              <Upload className="mx-auto h-10 w-10 text-brand-500" />
              <p className="mt-2 text-sm font-medium text-brand-700">Solte os arquivos aqui</p>
            </div>
          </div>
        )}

        {/* Folders */}
        {currentSubfolders.length > 0 && (
          <div className="mb-4">
            <h3 className="mb-2 text-xs font-semibold uppercase text-neutral-400">Pastas</h3>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
              {currentSubfolders.map((folder) => (
                <div key={folder.id} className="group relative">
                  <button
                    onClick={() => setCurrentFolder(folder.id)}
                    className="flex w-full items-center gap-3 rounded-xl border border-neutral-200 bg-white p-3 text-left transition-all hover:border-brand-300 hover:shadow-sm"
                  >
                    <Folder className="h-8 w-8 text-brand-500" />
                    <div className="flex-1 min-w-0">
                      <p className="truncate text-sm font-medium text-neutral-900">{folder.name}</p>
                      <p className="text-xs text-neutral-400">
                        {formatDate(folder.created_at.slice(0, 10))}
                      </p>
                    </div>
                  </button>
                  <button
                    onClick={() => deleteFolder(folder.id)}
                    className="absolute top-2 right-2 hidden rounded-lg p-1 text-neutral-400 hover:bg-red-50 hover:text-red-500 group-hover:block"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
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
                const external = isExternalLink(file);
                const Icon = external ? ExternalLink : (FILE_TYPE_ICONS[file.type] || File);
                return (
                  <div
                    key={file.id}
                    className="flex items-center gap-3 rounded-lg border border-neutral-200 bg-white px-4 py-3 hover:shadow-sm transition-shadow"
                  >
                    <Icon className={cn("h-5 w-5 shrink-0", external ? "text-brand-500" : "text-neutral-400")} />
                    <div className="flex-1 min-w-0">
                      <p className="truncate text-sm font-medium text-neutral-900">{file.name}</p>
                      <p className="text-xs text-neutral-500">
                        {external ? (
                          <span className="text-brand-600 truncate">{file.url}</span>
                        ) : (
                          <>{formatSize(file.size)} &middot; {formatDate(file.uploaded_at.slice(0, 10))}</>
                        )}
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      {external ? (
                        <a
                          href={file.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="rounded-lg p-1.5 text-neutral-400 hover:bg-blue-50 hover:text-blue-500"
                          title="Abrir link externo"
                        >
                          <ExternalLink className="h-4 w-4" />
                        </a>
                      ) : file.url && file.url !== "#" ? (
                        <button
                          onClick={() => handleDownload(file)}
                          className="rounded-lg p-1.5 text-neutral-400 hover:bg-blue-50 hover:text-blue-500"
                        >
                          <Download className="h-4 w-4" />
                        </button>
                      ) : null}
                      <button
                        onClick={() => deleteFile(file.id)}
                        className="rounded-lg p-1.5 text-neutral-400 hover:bg-red-50 hover:text-red-500"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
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
              description="Arraste arquivos para cá ou clique em Upload para enviar documentos."
              action={{ label: "+ Upload", onClick: () => setShowUpload(true) }}
            />
          )
        )}
      </div>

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

      {/* Modal upload real */}
      <Modal
        open={showUpload}
        onClose={() => !uploading && setShowUpload(false)}
        title="Upload de arquivo"
        description={`Enviar para: ${currentFolderObj?.name || "Raiz"}`}
        size="sm"
      >
        <div className="space-y-4">
          <div
            className={cn(
              "flex flex-col items-center rounded-xl border-2 border-dashed p-8 cursor-pointer transition-colors",
              uploading
                ? "border-neutral-200 bg-neutral-50"
                : "border-neutral-300 bg-neutral-50 hover:border-brand-400 hover:bg-brand-50/30"
            )}
            onClick={() => !uploading && fileInputRef.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              if (e.dataTransfer.files.length > 0) handleFiles(e.dataTransfer.files);
            }}
          >
            {uploading ? (
              <>
                <Loader2 className="mb-3 h-10 w-10 text-brand-500 animate-spin" />
                <p className="text-sm font-medium text-neutral-700">Enviando...</p>
              </>
            ) : (
              <>
                <Upload className="mb-3 h-10 w-10 text-neutral-400" />
                <p className="text-sm font-medium text-neutral-700">
                  Clique ou arraste arquivos aqui
                </p>
                <p className="mt-1 text-xs text-neutral-500">
                  Imagens, vídeos, PDFs, documentos (máx. 50 MB)
                </p>
              </>
            )}
            <input
              ref={fileInputRef}
              type="file"
              multiple
              className="hidden"
              accept="image/*,video/*,.pdf,.doc,.docx,.xls,.xlsx,.csv,.txt"
              onChange={(e) => {
                if (e.target.files && e.target.files.length > 0) {
                  handleFiles(e.target.files);
                }
              }}
            />
          </div>
          <div className="flex justify-end">
            <Button variant="outline" onClick={() => setShowUpload(false)} disabled={uploading}>
              Fechar
            </Button>
          </div>
        </div>
      </Modal>

      {/* Modal link externo */}
      <Modal
        open={showLinkModal}
        onClose={() => setShowLinkModal(false)}
        title="Salvar link externo"
        description="Para arquivos grandes (vídeos de casamento, etc.) hospedados no Drive, Frame.io ou outro serviço"
        size="sm"
      >
        <form onSubmit={handleSaveLink} className="space-y-4">
          <Input
            id="link_name"
            name="link_name"
            label="Nome do arquivo *"
            placeholder="Ex: Vídeo Casamento Maria & João"
            value={linkName}
            onChange={(e) => setLinkName(e.target.value)}
            required
          />
          <Input
            id="link_url"
            name="link_url"
            label="URL do arquivo *"
            placeholder="https://drive.google.com/... ou https://app.frame.io/..."
            value={linkUrl}
            onChange={(e) => setLinkUrl(e.target.value)}
            required
          />
          <div>
            <label className="mb-1.5 block text-sm font-medium text-neutral-700">Tipo</label>
            <select
              value={linkType}
              onChange={(e) => setLinkType(e.target.value as typeof linkType)}
              className="w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm"
            >
              <option value="video">Video</option>
              <option value="image">Imagem</option>
              <option value="document">Documento</option>
              <option value="other">Outro</option>
            </select>
          </div>
          <div className="flex justify-end gap-3">
            <Button type="button" variant="outline" onClick={() => setShowLinkModal(false)}>
              Cancelar
            </Button>
            <Button type="submit">Salvar link</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
