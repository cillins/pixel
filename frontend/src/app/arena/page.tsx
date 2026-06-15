"use client";

import { Trophy } from "lucide-react";
import { Header } from "@/components/layout/Header";
import { PixelContainer, PixelMediaCard, PixelPage, pixelClass } from "@/components/ui/pixel-primitives";
import { cn } from "@/utils";

const contests = [
  { title: "一万个平行宇宙 全球创作大赛", desc: "这是全球最大规模的 AI 创作比赛，每一帧都是通往另一个维度的传送门。", prize: "激励总额超 ¥3,000,000", status: "进行中，预计 30 天后结束", image: "/images/project-covers/default-project-cover.png" },
  { title: "全球创作巡回赛 · 36 小时 AI 动画黑客松", desc: "杭州站 · 艺创小镇", prize: "超 ¥600,000 奖励 + 海量积分池", status: "评审中", image: "/images/auth/ai-neural-art.png" },
  { title: "主题挑战赛", desc: "开启家的奇妙万象", prize: "送百万积分 | 赢十万现金", status: "评审中", image: "/images/auth/robot-glass-emerald.png" },
  { title: "AI 共创漫游计划", desc: "用故事和影像把城市重新点亮。", prize: "赢积分兑换联展荣誉", status: "即将开始", image: "/images/project-covers/default-project-cover.png" },
  { title: "东京 36 小时 AI 动画极速创作赛", desc: "在 36 小时内，用 AI 生成一部属于东京的动画短片。", prize: "$12,900 + 海量积分池", status: "即将开始", image: "/images/auth/ai-neural-art.png" },
  { title: "MV 造梦大赛", desc: "没有年龄的界限，只有梦。", prize: "20w 奖金池 + 超1000w 积分", status: "评审中", image: "/images/auth/robot-glass-emerald.png" },
];

export default function ArenaPage() {
  return (
    <PixelPage>
      <Header />
      <PixelContainer as="main" className="pb-16 pt-12">
        <h1 className="mb-8 text-3xl font-semibold tracking-[-0.03em]">竞技场</h1>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {contests.map((contest) => (
            <PixelMediaCard key={contest.title} className="h-[320px]">
              <img src={contest.image} alt="" className="h-full w-full object-cover opacity-85" />
              <div className="absolute left-4 top-4 rounded-lg bg-black/45 px-3 py-2 text-sm font-semibold text-white backdrop-blur-md">
                <Trophy className="mr-1 inline h-4 w-4" />
                {contest.status}
              </div>
              <div className={cn(pixelClass.mediaFade, "p-5")}>
                <h2 className="text-lg font-semibold">{contest.title}</h2>
                <p className="mt-1 line-clamp-2 text-sm font-medium text-zinc-300">{contest.desc}</p>
                <span className="mt-4 inline-flex rounded-lg bg-white/10 px-3 py-2 text-sm font-semibold text-sky-300">{contest.prize}</span>
              </div>
            </PixelMediaCard>
          ))}
        </div>
      </PixelContainer>
    </PixelPage>
  );
}
