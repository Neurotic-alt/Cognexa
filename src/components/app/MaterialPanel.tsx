import {preparePhoto} from "@/lib/prepare-photo";
import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Link } from "@tanstack/react-router";
import { Camera, Paperclip, X, Trash2, FileText, Loader2, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { FILE_ACCEPT, MAX_SELECTED_FILES, NOTES_ACTIONS, validateMaterial, type StudyMaterial } from "@/lib/materials";
import { uploadMaterialFn, listMaterialsFn, removeMaterialFn } from "@/lib/materials.functions";
import { useSyncStatus } from "@/lib/data/cloud-sync";
import { backend } from "@/lib/data/backend";
import { MATERIAL_BUCKET } from "@/lib/materials";

export function MaterialPanel({ selected, onSelect, onAction, disabled, onBusy }: {
  selected: string[]; onSelect: (paths: string[]) => void; onAction: (prompt: string) => void;
  disabled: boolean; onBusy: (busy: boolean) => void;
}) {
  const upload = useServerFn(uploadMaterialFn);
  const list = useServerFn(listMaterialsFn);
  const remove = useServerFn(removeMaterialFn);
  const status = useSyncStatus();
  const signedIn = status.state !== "guest" && !!status.email;
  const [files, setFiles] = useState<StudyMaterial[]>([]);
  const [busy, setBusy] = useState(false);
  const [message,setMessage]=useState("");
  const [progress, setProgress] = useState("");
  const [previews, setPreviews] = useState<Record<string,string>>({});
  const urls = useRef<string[]>([]);
  const picker = useRef<HTMLInputElement>(null);
  const camera = useRef<HTMLInputElement>(null);
  const refresh = async () => { try { setFiles(await list()); } catch { toast.error("Couldn't load your materials. Try refreshing the list."); } };
  useEffect(() => { if (signedIn) void refresh(); else { setFiles([]); onSelect([]); } }, [signedIn]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => urls.current.forEach(url => URL.revokeObjectURL(url)), []);
  const choose = async (incoming: FileList | null) => {
    if (!incoming?.length || busy) return;
    setMessage("");
    const next = [...selected];
    if (incoming.length + selected.length > MAX_SELECTED_FILES) { toast.error("Attach up to 3 files per question."); return; }
    const batch=Array.from(incoming);
    setBusy(true); onBusy(true);
    try {
      for (const [i,original] of batch.entries()) {
        setProgress("Preparing "+original.name);
        const file=original.type.startsWith("image/")&&(original.size>1500000||!/[.](jpe?g|png|webp)$/i.test(original.name))?await preparePhoto(original):original;
        const issue = validateMaterial(file.name, file.size);
        if (issue) { setMessage(issue); toast.error(issue); continue; }
        setProgress(`Uploading ${i+1}/${incoming.length}: ${file.name}`);
        const form = new FormData(); form.set("file", file);
        const saved = await upload({ data: form });
        setFiles(prev => [saved, ...prev]); next.push(saved.path); onSelect([...next]);
        if (file.type.startsWith("image/")) { const url = URL.createObjectURL(file); urls.current.push(url); setPreviews(p => ({ ...p, [saved.path]: url })); }
      }
      if(next.length>selected.length)toast.success("Saved "+(next.length-selected.length)+" file(s) privately.");
    } catch(e){const msg=e instanceof Error?e.message:"Upload failed. Try a smaller JPG.";setMessage(msg);toast.error(msg)}
    finally { setBusy(false); onBusy(false); setProgress(""); if(picker.current) picker.current.value = ""; if(camera.current) camera.current.value = ""; }
  };
  const preview = async (file: StudyMaterial) => {
    if (previews[file.path] || !/\.(png|jpe?g|webp)$/i.test(file.name)) return;
    const db = backend(); if (!db) return;
    const result = await db.storage.from(MATERIAL_BUCKET).download(file.path);
    if (result.data) { const url = URL.createObjectURL(result.data); urls.current.push(url); setPreviews(p => ({ ...p, [file.path]: url })); }
  };
  const toggle = (f: StudyMaterial) => {
    if (selected.includes(f.path)) onSelect(selected.filter(p => p !== f.path));
    else if (selected.length < MAX_SELECTED_FILES) { onSelect([...selected, f.path]); void preview(f); }
    else toast.error("Attach up to 3 files per question.");
  };
  return <div className="space-y-3 border-b pb-4">
    <div className="flex flex-wrap items-center gap-2">
      <h2 className="mr-auto text-sm font-semibold">Study materials</h2>
      {signedIn && <>
        <Button size="icon" variant="ghost" type="button" title="Refresh materials" aria-label="Refresh materials" onClick={() => void refresh()} disabled={busy || disabled}><RefreshCw /></Button>
        <Button size="sm" variant="outline" type="button" onClick={() => picker.current?.click()} disabled={busy || disabled}><Paperclip /> Attach files</Button>
        <Button size="icon" variant="outline" type="button" title="Save a photo to study materials" aria-label="Save a photo to study materials" onClick={() => camera.current?.click()} disabled={busy || disabled}><Camera /></Button>
      </>}
    </div>
    <p className="text-xs text-muted-foreground">Attachments are for storage. For physics problems, enter the values in the <a href="#quick-calculator" className="underline">quick calculator</a>.</p>
    {message&&<p role="alert">{message}</p>}
    {!signedIn ? <Link to="/auth" className="text-sm text-primary-glow underline">Sign in to attach and save study materials</Link> : <>
      <input ref={picker} type="file" multiple accept={FILE_ACCEPT} className="hidden" onChange={e => void choose(e.target.files)} aria-label="Attach study files" />
      <input ref={camera} type="file" accept="image/jpeg,image/png,image/webp" capture="environment" className="hidden" onChange={e => void choose(e.target.files)} aria-label="Camera photo" />
      {busy && <p role="status" className="flex items-center gap-2 text-xs"><Loader2 className="size-4 animate-spin" />{progress}</p>}
      {files.length > 0 && <div className="max-h-48 space-y-1 overflow-auto">
        {files.map(f => <div key={f.path} className="flex items-center gap-2 py-1 text-xs">
          <input type="checkbox" checked={selected.includes(f.path)} onChange={() => toggle(f)} disabled={busy || disabled} aria-label={`Use ${f.name}`} />
          <FileText className="size-4 shrink-0 text-muted-foreground" /><span className="min-w-0 flex-1 truncate" title={f.name}>{f.name}</span>
          <span className="shrink-0 text-muted-foreground">{(f.size / 1024).toFixed(0)} KB</span>
          <Button variant="ghost" size="icon" className="size-7" type="button" disabled={disabled || busy} title={`Delete ${f.name}`} aria-label={`Delete ${f.name}`} onClick={async () => {
            if (!window.confirm(`Permanently delete ${f.name}?`)) return;
            try { await remove({ data: f.path }); setFiles(p => p.filter(x => x.path !== f.path)); onSelect(selected.filter(p => p !== f.path)); } catch { toast.error("Couldn't delete this file."); }
          }}><Trash2 className="size-3" /></Button>
        </div>)}
      </div>}
      {selected.length > 0 && <>
        <div className="flex flex-wrap gap-2">
          {selected.map(path => <div key={path} className="relative max-w-36 rounded-md border bg-surface p-2">
            {previews[path] && <img src={previews[path]} alt={files.find(f => f.path === path)?.name ?? "Attached image"} className="mb-1 h-24 w-28 object-contain" />}
            <p className="truncate pr-4 text-xs">{files.find(f => f.path === path)?.name ?? "Material"}</p>
            <Button size="icon" variant="ghost" className="absolute right-0 top-0 size-6" type="button" aria-label="Detach material" disabled={disabled} onClick={() => onSelect(selected.filter(p => p !== path))}><X className="size-3" /></Button>
          </div>)}
        </div>
        <select aria-label="Notes action" defaultValue="" className="w-full rounded-md border border-input bg-card px-3 py-2 text-sm" disabled={disabled || busy} onChange={e => { if(e.target.value) onAction(e.target.value); e.target.value = ""; }}>
          <option value="">Revise selected materials…</option>
          {NOTES_ACTIONS.map(([label,prompt]) => <option key={label} value={prompt}>{label}</option>)}
        </select>
        <Link to="/quiz" search={{ materials: selected }} className="inline-block text-sm text-primary-glow underline">Generate a quiz from these notes</Link>
      </>}
    </>}
  </div>;
}
