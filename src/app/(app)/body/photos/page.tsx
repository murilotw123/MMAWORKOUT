"use client";
import { Camera, Columns2, ImagePlus, Rows3, Upload } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { PageHeader, SubTabs } from "@/components/layout/page-header";
import { Input, Label, Select, Textarea } from "@/components/ui/form";
import { Sheet, useUi } from "@/components/ui/overlay";
import { Badge, Button, Card, EmptyState, ErrorState, InfoNote, PageLoading, Segmented, cn } from "@/components/ui/primitives";
import { useDataset, useMutate } from "@/lib/data/hooks";
import { MONTHS, formatDate, today } from "@/lib/dates";
import { PHOTO_BUCKET } from "@/lib/env";
import { POSE_LABELS } from "@/lib/labels";
import { compressImage, useSignedUrls } from "@/lib/photos";
import { getSupabase } from "@/lib/supabase/client";
import type { Pose, ProgressPhoto } from "@/lib/types";

const POSES: Pose[] = ["front", "back", "left", "right", "free"];

export default function PhotosPage() {
  const { data: ds, isLoading, error, refetch } = useDataset();
  const [view, setView] = useState<"timeline" | "compare">("timeline");
  const [poseFilter, setPoseFilter] = useState<Pose | "all">("all");
  const [uploadOpen, setUploadOpen] = useState(false);
  const [detail, setDetail] = useState<ProgressPhoto | null>(null);

  const photos = useMemo(() => [...(ds?.photos ?? [])].sort((a, b) => b.taken_on.localeCompare(a.taken_on) || b.created_at.localeCompare(a.created_at)), [ds]);
  const filtered = poseFilter === "all" ? photos : photos.filter((p) => p.pose === poseFilter);
  const signed = useSignedUrls(photos.map((p) => p.storage_path));

  if (isLoading) return <PageLoading />;
  if (error || !ds) return <ErrorState error={error} onRetry={refetch} />;

  const byMonth = new Map<string, ProgressPhoto[]>();
  filtered.forEach((p) => {
    const k = p.taken_on.slice(0, 7);
    byMonth.set(k, [...(byMonth.get(k) ?? []), p]);
  });

  return (
    <div>
      <PageHeader
        title="Evolução corporal"
        subtitle="Fotos privadas — só você tem acesso."
        action={
          <Button size="sm" onClick={() => setUploadOpen(true)}>
            <ImagePlus className="h-4 w-4" /> Foto
          </Button>
        }
      />
      <SubTabs tabs={[{ href: "/body", label: "Medidas" }, { href: "/body/photos", label: "Fotos" }]} />

      <div className="mb-4 flex flex-col gap-2 sm:flex-row">
        <Segmented
          value={view}
          onChange={setView}
          options={[
            { value: "timeline", label: "Linha do tempo" },
            { value: "compare", label: "Comparar" },
          ]}
          className="sm:w-72"
        />
        {view === "timeline" && (
          <Select value={poseFilter} onChange={(e) => setPoseFilter(e.target.value as Pose | "all")} className="sm:w-48">
            <option value="all">Todas as poses</option>
            {POSES.map((p) => (
              <option key={p} value={p}>
                {POSE_LABELS[p]}
              </option>
            ))}
          </Select>
        )}
      </div>

      {photos.length === 0 ? (
        <EmptyState
          icon={<Camera className="h-8 w-8" />}
          title="Nenhuma foto ainda"
          description="Tire fotos de frente, costas e perfis, com a mesma luz, distância e horário, a cada 15–30 dias."
          action={<Button size="sm" onClick={() => setUploadOpen(true)}>Enviar primeira foto</Button>}
        />
      ) : view === "timeline" ? (
        <div className="space-y-6">
          {[...byMonth.entries()].map(([month, list]) => (
            <section key={month}>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-subtle">
                {MONTHS[Number(month.slice(5)) - 1]} {month.slice(0, 4)} · {list.length} foto(s)
              </h3>
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6">
                {list.map((p) => (
                  <button key={p.id} onClick={() => setDetail(p)} className="group overflow-hidden rounded-xl bg-surface-2 text-left">
                    <div className="aspect-[3/4] bg-surface-3">
                      {signed.data?.[p.storage_path] && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={signed.data[p.storage_path]} alt={`${POSE_LABELS[p.pose]} em ${p.taken_on}`} loading="lazy" className="h-full w-full object-cover transition-transform group-hover:scale-105" />
                      )}
                    </div>
                    <div className="px-2 py-1.5">
                      <p className="text-[11px] font-medium">{POSE_LABELS[p.pose]}</p>
                      <p className="text-[10px] text-subtle">{formatDate(p.taken_on)}</p>
                    </div>
                  </button>
                ))}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <Compare photos={photos} urls={signed.data ?? {}} />
      )}

      <div className="mt-6">
        <InfoNote>
          O app não faz avaliação corporal automática a partir das fotos. Fotos servem para comparação visual sua; não são medições. Armazenamento privado (Supabase Storage com acesso restrito à sua conta e links temporários).
        </InfoNote>
      </div>

      <UploadSheet open={uploadOpen} onClose={() => setUploadOpen(false)} />
      <PhotoDetail photo={detail} url={detail ? signed.data?.[detail.storage_path] : undefined} onClose={() => setDetail(null)} />
    </div>
  );
}

function Compare({ photos, urls }: { photos: ProgressPhoto[]; urls: Record<string, string> }) {
  const [pose, setPose] = useState<Pose>("front");
  const [layout, setLayout] = useState<"side" | "slider">("side");
  const list = photos.filter((p) => p.pose === pose).sort((a, b) => a.taken_on.localeCompare(b.taken_on));
  const [aId, setA] = useState<string>("");
  const [bId, setB] = useState<string>("");
  const a = list.find((p) => p.id === aId) ?? list[0];
  const b = list.find((p) => p.id === bId) ?? list[list.length - 1];
  const [pos, setPos] = useState(50);

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <div className="col-span-2 sm:col-span-1">
          <Label>Pose</Label>
          <Select value={pose} onChange={(e) => { setPose(e.target.value as Pose); setA(""); setB(""); }}>
            {POSES.map((p) => (
              <option key={p} value={p}>
                {POSE_LABELS[p]}
              </option>
            ))}
          </Select>
        </div>
        <div>
          <Label>Antes</Label>
          <Select value={a?.id ?? ""} onChange={(e) => setA(e.target.value)} disabled={!list.length}>
            {list.map((p) => (
              <option key={p.id} value={p.id}>
                {formatDate(p.taken_on, { withYear: true })}
              </option>
            ))}
          </Select>
        </div>
        <div>
          <Label>Depois</Label>
          <Select value={b?.id ?? ""} onChange={(e) => setB(e.target.value)} disabled={!list.length}>
            {list.map((p) => (
              <option key={p.id} value={p.id}>
                {formatDate(p.taken_on, { withYear: true })}
              </option>
            ))}
          </Select>
        </div>
        <div className="col-span-2 flex items-end gap-1 sm:col-span-1">
          <Button variant={layout === "side" ? "secondary" : "ghost"} size="icon" onClick={() => setLayout("side")} aria-label="Lado a lado">
            <Columns2 className="h-4 w-4" />
          </Button>
          <Button variant={layout === "slider" ? "secondary" : "ghost"} size="icon" onClick={() => setLayout("slider")} aria-label="Sobreposição">
            <Rows3 className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {list.length < 2 ? (
        <EmptyState title={`São necessárias ao menos 2 fotos de ${POSE_LABELS[pose].toLowerCase()} para comparar.`} />
      ) : layout === "side" ? (
        <div className="grid grid-cols-2 gap-2">
          {[a, b].map((p, i) => (
            <figure key={i} className="overflow-hidden rounded-2xl bg-surface-2">
              <div className="aspect-[3/4] bg-surface-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {urls[p.storage_path] && <img src={urls[p.storage_path]} alt="" className="h-full w-full object-cover" />}
              </div>
              <figcaption className="px-3 py-2 text-xs">
                <Badge tone={i === 0 ? "neutral" : "green"}>{i === 0 ? "Antes" : "Depois"}</Badge>
                <span className="ml-2 text-muted">{formatDate(p.taken_on, { withYear: true })}</span>
                {p.notes && <p className="mt-1 text-subtle">{p.notes}</p>}
              </figcaption>
            </figure>
          ))}
        </div>
      ) : (
        <div className="mx-auto max-w-md">
          <div className="relative aspect-[3/4] select-none overflow-hidden rounded-2xl bg-surface-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {urls[b.storage_path] && <img src={urls[b.storage_path]} alt="Depois" className="absolute inset-0 h-full w-full object-cover" />}
            <div className="absolute inset-0 overflow-hidden" style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {urls[a.storage_path] && <img src={urls[a.storage_path]} alt="Antes" className="absolute inset-0 h-full w-full object-cover" />}
            </div>
            <div className="absolute inset-y-0 w-0.5 bg-white/80" style={{ left: `${pos}%` }} />
            <span className="absolute left-2 top-2 rounded-full bg-black/60 px-2 py-0.5 text-[11px]">{formatDate(a.taken_on)}</span>
            <span className="absolute right-2 top-2 rounded-full bg-black/60 px-2 py-0.5 text-[11px]">{formatDate(b.taken_on)}</span>
          </div>
          <input type="range" min={0} max={100} value={pos} onChange={(e) => setPos(Number(e.target.value))} className="mt-3 w-full accent-[var(--color-accent)]" aria-label="Posição da comparação" />
        </div>
      )}
    </div>
  );
}

function UploadSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const m = useMutate();
  const { toast } = useUi();
  const fileRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [pose, setPose] = useState<Pose>("front");
  const [date, setDate] = useState(today());
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);

  const reset = () => {
    setFile(null);
    if (preview) URL.revokeObjectURL(preview);
    setPreview(null);
    setNotes("");
  };

  const submit = async () => {
    if (!file) return toast("Selecione uma imagem.", "error");
    if (!file.type.startsWith("image/")) return toast("Arquivo precisa ser uma imagem.", "error");
    setBusy(true);
    try {
      const sb = getSupabase();
      const { data: u } = await sb.auth.getUser();
      if (!u.user) throw new Error("Sessão expirada.");
      const { blob, width, height } = await compressImage(file);
      const path = `${u.user.id}/${date}_${pose}_${crypto.randomUUID()}.jpg`;
      const up = await sb.storage.from(PHOTO_BUCKET).upload(path, blob, { contentType: "image/jpeg", upsert: false });
      if (up.error) throw new Error(`Falha no upload: ${up.error.message}`);
      try {
        await m.insert("progress_photos", { taken_on: date, pose, storage_path: path, width: width || null, height: height || null, notes: notes.trim() || null });
      } catch (e) {
        await sb.storage.from(PHOTO_BUCKET).remove([path]);
        throw e;
      }
      toast("Foto enviada");
      reset();
      onClose();
    } catch (e) {
      toast(e instanceof Error ? e.message : "Erro no upload", "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet
      open={open}
      onClose={() => {
        reset();
        onClose();
      }}
      title="Nova foto de evolução"
      footer={
        <Button className="w-full" onClick={submit} loading={busy} disabled={!file}>
          <Upload className="h-4 w-4" /> Enviar
        </Button>
      }
    >
      <div className="space-y-4">
        <button type="button" onClick={() => fileRef.current?.click()} className="flex aspect-[3/4] max-h-72 w-full items-center justify-center overflow-hidden rounded-2xl border border-dashed border-line bg-surface-2">
          {preview ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={preview} alt="Pré-visualização" className="h-full w-full object-contain" />
          ) : (
            <span className="flex flex-col items-center gap-2 text-sm text-muted">
              <Camera className="h-8 w-8" /> Tirar foto ou escolher da galeria
            </span>
          )}
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/heic,image/*"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0] ?? null;
            setFile(f);
            if (preview) URL.revokeObjectURL(preview);
            setPreview(f ? URL.createObjectURL(f) : null);
          }}
        />
        <div>
          <Label>Pose</Label>
          <div className="grid grid-cols-5 gap-1">
            {POSES.map((p) => (
              <button key={p} type="button" onClick={() => setPose(p)} className={cn("rounded-lg py-2 text-[11px] font-medium", pose === p ? "bg-accent text-black" : "bg-surface-2 text-muted")}>
                {POSE_LABELS[p].replace("Perfil ", "")}
              </button>
            ))}
          </div>
        </div>
        <div>
          <Label htmlFor="photo-date">Data</Label>
          <Input id="photo-date" type="date" value={date} max={today()} onChange={(e) => setDate(e.target.value)} />
        </div>
        <div>
          <Label htmlFor="photo-notes">Observações</Label>
          <Textarea id="photo-notes" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Horário, iluminação, jejum, pump..." />
        </div>
        <p className="text-[11px] text-subtle">A imagem é redimensionada (máx. 1600 px) antes do envio para economizar dados.</p>
      </div>
    </Sheet>
  );
}

function PhotoDetail({ photo, url, onClose }: { photo: ProgressPhoto | null; url?: string; onClose: () => void }) {
  const m = useMutate();
  const { toast, confirm } = useUi();
  const [notes, setNotes] = useState("");
  const [date, setDate] = useState("");
  const [pose, setPose] = useState<Pose>("front");
  const [busy, setBusy] = useState(false);
  const [loadedId, setLoadedId] = useState<string | null>(null);
  if (photo && loadedId !== photo.id) {
    setLoadedId(photo.id);
    setNotes(photo.notes ?? "");
    setDate(photo.taken_on);
    setPose(photo.pose);
  }
  if (!photo) return null;

  const save = async () => {
    setBusy(true);
    try {
      await m.update("progress_photos", photo.id, { notes: notes.trim() || null, taken_on: date, pose });
      toast("Foto atualizada");
      onClose();
    } catch (e) {
      toast(e instanceof Error ? e.message : "Erro", "error");
    } finally {
      setBusy(false);
    }
  };
  const del = async () => {
    if (!(await confirm({ title: "Excluir foto?", message: "A imagem será removida do armazenamento permanentemente.", confirmLabel: "Excluir", danger: true }))) return;
    setBusy(true);
    try {
      const { error } = await getSupabase().storage.from(PHOTO_BUCKET).remove([photo.storage_path]);
      if (error) throw new Error(error.message);
      await m.remove("progress_photos", photo.id);
      toast("Foto excluída");
      onClose();
    } catch (e) {
      toast(e instanceof Error ? e.message : "Erro", "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet
      open={!!photo}
      onClose={onClose}
      title={`${POSE_LABELS[photo.pose]} · ${formatDate(photo.taken_on, { withYear: true })}`}
      wide
      footer={
        <div className="flex gap-2">
          <Button variant="danger" onClick={del} disabled={busy}>
            Excluir
          </Button>
          <Button className="flex-1" onClick={save} loading={busy}>
            Salvar
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="overflow-hidden rounded-2xl bg-surface-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {url ? <img src={url} alt="" className="mx-auto max-h-[55dvh] object-contain" /> : <div className="aspect-[3/4]" />}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label>Data</Label>
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div>
            <Label>Pose</Label>
            <Select value={pose} onChange={(e) => setPose(e.target.value as Pose)}>
              {POSES.map((p) => (
                <option key={p} value={p}>
                  {POSE_LABELS[p]}
                </option>
              ))}
            </Select>
          </div>
        </div>
        <Card className="p-0">
          <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Observações" className="border-0 bg-transparent" />
        </Card>
      </div>
    </Sheet>
  );
}
