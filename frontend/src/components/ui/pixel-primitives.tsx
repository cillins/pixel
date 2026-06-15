"use client";

import * as React from "react";
import { cn } from "@/utils";

export const pixelClass = {
  page: "min-h-screen bg-background text-white",
  dottedPage: "pixel-dot-grid min-h-screen bg-background text-white",
  appContainer: "mx-auto w-full max-w-[1760px] px-8",
  surface: "border border-white/10 bg-[#202020] shadow-[inset_0_1px_0_rgba(255,255,255,0.035)]",
  surfaceStrong: "border border-white/12 bg-[#1f1f20] shadow-2xl",
  surfaceOverlay: "border border-white/15 bg-[#1e1e1f]/95 shadow-2xl backdrop-blur-xl",
  modal: "h-[calc(100vh-132px)] max-h-[820px] w-[calc(100vw-132px)] max-w-[1280px] overflow-hidden rounded-[22px] border border-white/12 bg-[#0f0f10] shadow-2xl",
  modalSidebar: "w-[236px] border-r border-white/8 bg-[#1f1f20]",
  modalContent: "bg-[#0f0f10]",
  control: "border border-white/10 bg-white/[0.055] text-zinc-200 transition-colors hover:bg-white/[0.08] hover:text-white",
  controlActive: "border border-white/10 bg-white/[0.075] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]",
  mutedText: "text-zinc-500",
  tooltip: "border border-white/10 bg-black/85 px-2 py-1 text-[10px] font-medium text-white shadow-xl backdrop-blur-md",
  mediaFade: "absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/35 to-transparent",
  defaultCover: "bg-[radial-gradient(circle_at_34%_36%,rgba(255,255,255,0.18),transparent_33%),linear-gradient(135deg,#426cab,#5a86c9_58%,#4d75af)]",
};

type PixelLogoProps = {
  showText?: boolean;
  className?: string;
  markClassName?: string;
  textClassName?: string;
};

export function PixelLogo({ showText = true, className, markClassName, textClassName }: PixelLogoProps) {
  return (
    <div className={cn("flex items-center gap-3", className)}>
      <div className={cn("relative h-8 w-8 shrink-0", markClassName)}>
        <span className="absolute left-1 top-2 h-6 w-4 rounded-full bg-cyan-300/90 blur-[0.2px]" />
        <span className="absolute left-3 top-1 h-7 w-4 rotate-45 rounded-full bg-lime-300/90 blur-[0.2px]" />
        <span className="absolute left-4 top-2 h-7 w-4 rotate-[105deg] rounded-full bg-violet-400/90 blur-[0.2px]" />
        <span className="absolute left-2 top-4 h-6 w-4 rotate-[150deg] rounded-full bg-fuchsia-400/90 blur-[0.2px]" />
      </div>
      {showText && (
        <span className={cn("text-lg font-semibold tracking-[-0.02em] text-white", textClassName)}>
          Pixel
        </span>
      )}
    </div>
  );
}

type PixelPageProps = React.HTMLAttributes<HTMLDivElement> & {
  dotted?: boolean;
};

export function PixelPage({ dotted = false, className, ...props }: PixelPageProps) {
  return <div className={cn(dotted ? pixelClass.dottedPage : pixelClass.page, className)} {...props} />;
}

type PixelContainerProps = React.HTMLAttributes<HTMLElement> & {
  as?: "div" | "main" | "section";
};

export function PixelContainer({ as = "div", className, ...props }: PixelContainerProps) {
  const Component = as;
  return <Component className={cn(pixelClass.appContainer, className)} {...props} />;
}

type PixelSurfaceProps = React.HTMLAttributes<HTMLDivElement> & {
  variant?: "base" | "strong" | "overlay";
};

export function PixelSurface({ variant = "base", className, ...props }: PixelSurfaceProps) {
  const variantClass = variant === "strong" ? pixelClass.surfaceStrong : variant === "overlay" ? pixelClass.surfaceOverlay : pixelClass.surface;
  return <div className={cn(variantClass, className)} {...props} />;
}

type PixelIconButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  active?: boolean;
};

export const PixelIconButton = React.forwardRef<HTMLButtonElement, PixelIconButtonProps>(
  ({ active = false, className, ...props }, ref) => (
    <button
      ref={ref}
      className={cn(
        "inline-flex items-center justify-center rounded-full transition-colors active:scale-95",
        active ? "bg-white text-black" : "text-zinc-300 hover:bg-white/10 hover:text-white",
        className
      )}
      {...props}
    />
  )
);
PixelIconButton.displayName = "PixelIconButton";

type PixelMediaCardProps = React.HTMLAttributes<HTMLElement> & {
  as?: "article" | "div";
};

export function PixelMediaCard({ as = "article", className, ...props }: PixelMediaCardProps) {
  const Component = as;
  return <Component className={cn("relative overflow-hidden rounded-2xl bg-[#202020]", className)} {...props} />;
}
