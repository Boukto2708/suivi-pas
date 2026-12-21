"use client";

import { useState } from "react";
import { profileAvatar } from "@/lib/calculations";

interface ShareCardProps {
  profileName: string;
  year: number;
  walked: number;
  target: number;
  pct: number;
  goalsCompleted: number;
  goalsTotal: number;
  streak: number;
}

function formatSteps(n: number): string {
  return n.toLocaleString("fr-FR");
}

function getCssVar(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

function drawCard(canvas: HTMLCanvasElement, props: ShareCardProps) {
  const size = 1080;
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const background = getCssVar("--background") || "#fafaf9";
  const surface = getCssVar("--surface") || "#ffffff";
  const foreground = getCssVar("--foreground") || "#1c1917";
  const muted = getCssVar("--muted") || "#57534e";
  const accent = getCssVar("--accent") || "#15803d";
  const course = getCssVar("--course") || "#2563eb";
  const amber = getCssVar("--amber") || "#d97706";
  const border = getCssVar("--border") || "#e7e5e4";

  const fontStack =
    '"Apple Color Emoji", "Segoe UI Emoji", -apple-system, BlinkMacSystemFont, sans-serif';

  // Fond
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, size, size);

  // Bandeau dégradé en haut
  const headerGrad = ctx.createLinearGradient(0, 0, size, 0);
  headerGrad.addColorStop(0, accent);
  headerGrad.addColorStop(1, course);
  ctx.fillStyle = headerGrad;
  ctx.fillRect(0, 0, size, 16);

  let y = 110;
  ctx.textAlign = "center";

  // Titre app
  ctx.fillStyle = muted;
  ctx.font = `44px ${fontStack}`;
  ctx.fillText("🏃 Bastide summerbody", size / 2, y);

  y += 110;
  ctx.fillStyle = foreground;
  ctx.font = `bold 80px ${fontStack}`;
  ctx.fillText(`${profileAvatar(props.profileName)} ${props.profileName}`, size / 2, y);

  y += 60;
  ctx.fillStyle = muted;
  ctx.font = `36px ${fontStack}`;
  ctx.fillText(`Bilan ${props.year}`, size / 2, y);

  // Carte pas
  y += 70;
  const cardX = 90;
  const cardW = size - 180;
  ctx.fillStyle = surface;
  ctx.strokeStyle = border;
  ctx.lineWidth = 2;
  roundRect(ctx, cardX, y, cardW, 260, 32);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = accent;
  ctx.font = `bold 96px ${fontStack}`;
  ctx.fillText(formatSteps(props.walked), size / 2, y + 130);

  ctx.fillStyle = muted;
  ctx.font = `34px ${fontStack}`;
  ctx.fillText(`pas sur ${formatSteps(props.target)} (${props.pct.toFixed(0)} %)`, size / 2, y + 185);

  // barre de progression
  const barY = y + 215;
  const barW = cardW - 100;
  const barX = size / 2 - barW / 2;
  ctx.fillStyle = border;
  roundRect(ctx, barX, barY, barW, 20, 10);
  ctx.fill();
  const fillGrad = ctx.createLinearGradient(barX, 0, barX + barW, 0);
  fillGrad.addColorStop(0, accent);
  fillGrad.addColorStop(1, course);
  ctx.fillStyle = fillGrad;
  roundRect(ctx, barX, barY, Math.max(20, (barW * Math.min(100, props.pct)) / 100), 20, 10);
  ctx.fill();

  y += 340;

  // Deux cartes côte à côte : défis + streak
  const gap = 30;
  const smallCardW = (cardW - gap) / 2;
  ctx.fillStyle = surface;
  roundRect(ctx, cardX, y, smallCardW, 220, 28);
  ctx.fill();
  ctx.stroke();
  roundRect(ctx, cardX + smallCardW + gap, y, smallCardW, 220, 28);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = course;
  ctx.font = `bold 72px ${fontStack}`;
  ctx.fillText(`${props.goalsCompleted}/${props.goalsTotal}`, cardX + smallCardW / 2, y + 100);
  ctx.fillStyle = muted;
  ctx.font = `30px ${fontStack}`;
  ctx.fillText("défis complétés", cardX + smallCardW / 2, y + 150);

  ctx.fillStyle = amber;
  ctx.font = `bold 72px ${fontStack}`;
  ctx.fillText(`🔥 ${props.streak}`, cardX + smallCardW + gap + smallCardW / 2, y + 100);
  ctx.fillStyle = muted;
  ctx.font = `30px ${fontStack}`;
  ctx.fillText(
    props.streak > 1 ? "jours d'affilée" : "jour d'affilée",
    cardX + smallCardW + gap + smallCardW / 2,
    y + 150
  );

  y += 280;
  ctx.fillStyle = muted;
  ctx.font = `28px ${fontStack}`;
  ctx.fillText(
    new Date().toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }),
    size / 2,
    y
  );
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function ShareCard(props: ShareCardProps) {
  const [sharing, setSharing] = useState(false);
  const [error, setError] = useState("");

  async function handleShare() {
    setSharing(true);
    setError("");
    try {
      const canvas = document.createElement("canvas");
      drawCard(canvas, props);

      const blob: Blob | null = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
      if (!blob) throw new Error("Impossible de générer l'image.");

      const file = new File([blob], `bastide-summerbody-${props.year}.png`, { type: "image/png" });

      if (navigator.share && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: "Mes stats Bastide summerbody" });
      } else {
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = file.name;
        a.click();
        URL.revokeObjectURL(url);
      }
    } catch (err) {
      if (err instanceof Error && err.name !== "AbortError") {
        setError("Erreur lors du partage.");
      }
    } finally {
      setSharing(false);
    }
  }

  return (
    <div className="flex flex-col gap-2 items-center">
      <button
        onClick={handleShare}
        disabled={sharing}
        className="rounded-xl border border-border bg-background px-6 py-3 text-lg font-medium disabled:opacity-60"
      >
        {sharing ? "Génération..." : "📤 Partager mes stats"}
      </button>
      {error && <p className="text-lg text-red-600">{error}</p>}
    </div>
  );
}
