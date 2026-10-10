import { Video, Radio, FileText, ClipboardCheck } from "lucide-react";

export const KIND_META = {
  video: { label: "Vídeo", icon: Video },
  live: { label: "Live no Meet", icon: Radio },
  file: { label: "Arquivo", icon: FileText },
  assignment: { label: "Tarefa", icon: ClipboardCheck },
} as const;

export type ActivityKind = keyof typeof KIND_META;

export function youtubeId(url: string | null | undefined): string | null {
  if (!url) return null;
  const m = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/|live\/)|youtu\.be\/)([\w-]{11})/);
  return m ? m[1] : null;
}

export function vimeoId(url: string | null | undefined): string | null {
  const m = url?.match(/vimeo\.com\/(?:video\/)?(\d+)/);
  return m ? m[1] : null;
}

export function VideoEmbed({ url, fileUrl, title }: { url?: string | null; fileUrl?: string | null; title: string }) {
  const yt = youtubeId(url);
  const vm = vimeoId(url);
  const src = yt ? `https://www.youtube-nocookie.com/embed/${yt}` : vm ? `https://player.vimeo.com/video/${vm}` : null;
  if (src) {
    return (
      <div className="aspect-video w-full overflow-hidden rounded-xl bg-muted">
        <iframe src={src} title={title} className="h-full w-full" allow="accelerometer; autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen />
      </div>
    );
  }
  if (fileUrl) {
    return <video src={fileUrl} controls className="aspect-video w-full rounded-xl bg-muted" />;
  }
  if (url) {
    return (
      <a href={url} target="_blank" rel="noopener noreferrer" className="text-sm font-medium text-primary underline">
        Assistir vídeo
      </a>
    );
  }
  return null;
}

export function formatDateTime(iso: string | null | undefined) {
  if (!iso) return "";
  return new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
}
