"use client";

import { Plus, Search, Star } from "lucide-react";
import { Header } from "@/components/layout/Header";
import { PixelContainer, PixelMediaCard, PixelPage, pixelClass } from "@/components/ui/pixel-primitives";
import { cn } from "@/utils";

const tabs = ["编辑精选", "关注", "热门推荐", "最新发布"];
const categories = ["全部", "精选画布", "电视广告", "动画", "叙事短片", "MV", "创意", "教程", "其他"];
const items = [
  { title: "全AI世界杯广告 联想 × 阿迪达斯", author: "@studio_pixel", score: 20, image: "/images/auth/ai-neural-art.png" },
  { title: "MISFIT", author: "@STUDIO_TOZ", score: 58, image: "/images/auth/robot-glass-emerald.png" },
  { title: "Pixel", author: "@ossimonmeyer", score: 187, image: "/images/project-covers/default-project-cover.png" },
  { title: "What Comes After Curiosity?", author: "@DiDi_OK", score: 1979, image: "/images/auth/ai-neural-art.png" },
  { title: "辞职申请书", author: "@星川的AI指南", score: 25, image: "/images/project-covers/default-project-cover.png" },
  { title: "永远超级快乐！", author: "@kurorosai", score: 31, image: "/images/auth/robot-glass-emerald.png" },
  { title: "真人AI电影片花", author: "@圣马达", score: 36, image: "/images/auth/ai-neural-art.png" },
  { title: "被减肥逼疯的我", author: "@兔子鸦", score: 35, image: "/images/project-covers/default-project-cover.png" },
];

export default function TapTVPage() {
  return (
    <PixelPage>
      <Header />
      <PixelContainer as="main" className="pb-16 pt-10">
        <div className="mb-8 flex items-center justify-between gap-6">
          <div className="flex gap-8 text-base font-semibold text-zinc-500">
            {tabs.map((tab, index) => (
              <button key={tab} className={index === 0 ? "relative text-white after:absolute after:-bottom-3 after:left-0 after:h-0.5 after:w-full after:bg-white" : "hover:text-white"}>
                {tab}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-3">
            <div className={cn("flex h-11 w-64 items-center gap-2 rounded-xl px-4 text-zinc-500", pixelClass.control)}>
              <Search className="h-4 w-4" />
              搜索
            </div>
            <button className="flex h-11 items-center gap-2 rounded-xl bg-white px-5 text-sm font-semibold text-black">
              <Plus className="h-4 w-4" />
              发布作品
            </button>
          </div>
        </div>
        <div className="mb-8 flex flex-wrap gap-4 text-base font-semibold text-zinc-500">
          {categories.map((category, index) => (
            <button key={category} className={index === 0 ? "rounded-xl bg-white/10 px-4 py-2 text-white" : "px-2 py-2 hover:text-white"}>
              {category}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-4">
          {items.map((item) => (
            <PixelMediaCard key={item.title} className="group h-56">
              <img src={item.image} alt="" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]" />
              <div className={cn(pixelClass.mediaFade, "p-4")}>
                <p className="text-sm font-semibold text-zinc-300">{item.author}</p>
                <div className="mt-1 flex items-center justify-between gap-3">
                  <h3 className="truncate text-base font-semibold">{item.title}</h3>
                  <span className="flex items-center gap-1 text-sm text-zinc-400"><Star className="h-4 w-4" />{item.score}</span>
                </div>
              </div>
            </PixelMediaCard>
          ))}
        </div>
      </PixelContainer>
    </PixelPage>
  );
}
