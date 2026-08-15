"use client";

import { ArrowUpRight, Mic, SendHorizontal } from "lucide-react";
import Link from "next/link";
import { Header } from "@/components/layout/Header";
import { CreateProjectCard } from "@/components/project/CreateProjectCard";
import { PixelContainer, PixelMediaCard, PixelPage, PixelSurface, pixelClass } from "@/components/ui/pixel-primitives";
import { cn } from "@/utils";

const quickProjects = [
  { title: "Untitled", time: "编辑于 2 分钟前", color: "bg-[#537bbd]" },
  { title: "新手教学", time: "编辑于 12 小时前", color: "bg-[url('/images/project-covers/default-project-cover.png')] bg-cover bg-center" },
];

const recommendations = [
  { title: "36 Hour AI Anime Creation Sprint", meta: "SRS | Snake · Rat · Scorpion", image: "/images/auth/ai-neural-art.png" },
  { title: "Boundless Imagination", meta: "AI MV Contest", image: "/images/auth/robot-glass-emerald.png" },
  { title: "AI Animation Hackathon", meta: "Urban Glitch", image: "/images/project-covers/default-project-cover.png" },
];

export default function HomePage() {
  return (
    <PixelPage>
      <Header />
      <PixelContainer as="main" className="pixel-dot-grid pb-16 pt-16">
        <section className="mx-auto max-w-[960px]">
          <h1 className="mb-8 flex items-center gap-4 text-4xl font-semibold tracking-[-0.04em]">
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-black">P</span>
            今天要做点什么？
          </h1>

          <PixelSurface variant="strong" className="rounded-[22px] p-5">
            <textarea
              placeholder="开始一段灵感对话..."
              className="h-20 w-full resize-none bg-transparent text-base font-medium text-white outline-none placeholder:text-zinc-500"
            />
            <div className="flex items-center justify-end gap-3 border-t border-white/8 pt-3">
              <button className="flex h-9 w-9 items-center justify-center rounded-full text-zinc-400 hover:bg-white/10 hover:text-white">
                <Mic className="h-4 w-4" />
              </button>
              <button className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/15">
                <SendHorizontal className="h-4 w-4" />
              </button>
            </div>
          </PixelSurface>

          <div className="mt-6 grid grid-cols-[repeat(auto-fit,minmax(210px,1fr))] gap-3">
            <CreateProjectCard className="h-[188px]" onClick={() => {}} label="新建项目" />
            {quickProjects.map((project) => (
              <PixelSurface key={project.title} className="h-[188px] rounded-2xl p-2.5">
                <div className={`h-[104px] rounded-xl ${project.color}`} />
                <div className="mt-3 flex items-center justify-between gap-3 px-1">
                  <span className="truncate text-sm font-semibold">{project.title}</span>
                  <span className="shrink-0 text-xs text-zinc-500">{project.time}</span>
                </div>
                <div className="mt-2 flex h-8 items-center justify-between rounded-lg bg-black/45 px-3 text-xs font-semibold">
                  像哪一类片子
                  <ArrowUpRight className="h-4 w-4 text-zinc-400" />
                </div>
              </PixelSurface>
            ))}
            <Link href="/" className="flex items-end pb-3 text-sm font-semibold text-zinc-500 hover:text-white">
              所有项目 <ArrowUpRight className="ml-1 h-4 w-4" />
            </Link>
          </div>
        </section>

        <section className="mt-16">
          <h2 className="mb-5 text-xl font-semibold">精选推荐</h2>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            {recommendations.map((item) => (
              <PixelMediaCard key={item.title} className="h-64">
                <img src={item.image} alt="" className="h-full w-full object-cover opacity-75" />
                <div className={cn(pixelClass.mediaFade, "p-5")}>
                  <h3 className="text-lg font-semibold">{item.title}</h3>
                  <p className="mt-1 text-sm text-zinc-400">{item.meta}</p>
                </div>
              </PixelMediaCard>
            ))}
          </div>
        </section>
      </PixelContainer>
    </PixelPage>
  );
}
