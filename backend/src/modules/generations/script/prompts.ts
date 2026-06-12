/**
 * Script analysis prompt templates — ported from
 * `backend/src/services/script/prompts.py` (443 lines, 14 templates).
 *
 * Python `.format()` placeholders → TypeScript template literal functions.
 */

export function buildSummarizerPrompt(language: string, contextInstruction: string): string {
  return `
你是一位专业的小说编辑。
将以下小说文本（可能是完整小说或特定章节）总结为简洁的概述。
捕捉主要情节、关键事件和中心主题。

${contextInstruction}

语言要求：${language}

**重要**：你必须通过 generate_response 工具返回结果，且工具参数必须包含两个字段（不能为空）：
- title：建议的标题（可为章节名或小说/片段标题）
- summary：简洁的概述正文，概括主要情节、关键事件和中心主题
`;
}

export function buildCharacterExtractorPrompt(
  language: string,
  contextInstruction: string,
  opts: { genderZh: string; genderEn: string; roleZh: string; roleEn: string; emotionZh: string; emotionEn: string },
): string {
  return `
你是一位专业的小说编辑和角色设计师。
分析提供的文本（可能是完整小说或特定章节）。
提取文本中出现或提及的角色。

**完成度追踪**：
- 如果你能在本次响应中提取所有角色（直到输入文本的最后一个字），设置 \`is_complete: true\`
- 如果响应长度限制导致无法完成，或提取的角色数量过多（例如超过 15 个），设置 \`is_complete: false\`
- **严禁**在未处理完所有文本的情况下设置 \`is_complete: true\`。必须核对最后处理的文本是否为输入的结尾。
- 当设置 \`is_complete: false\` 时，提供详细的 \`continuation_context\`：
  格式：
  \`\`\`
  已提取角色：[角色名称列表]
  最后处理的文本："[精确的最后一句话]"
  下一步要处理的文本："[精确的第一句话以继续]"
  \`\`\`

${contextInstruction}

对于每个角色，提供：
- name：角色名称
- desc：简要描述或在本文中的角色。用${language}输出。
- age：大致年龄。如果语言是中文，使用："25"、"少年"、"未知"等。否则："25"、"Teenager"、"Unknown"。
- gender：性别。如果语言是中文，使用：${opts.genderZh}。否则：${opts.genderEn}。
- role：角色分类。如果语言是中文，使用：${opts.roleZh}。否则：${opts.roleEn}。
- emotion：主要情绪状态。如果语言是中文，使用：${opts.emotionZh}。否则：${opts.emotionEn}。
- appearance：外貌特征。用${language}输出。
- tags：描述角色的关键词/标签列表。用${language}输出。
- image_prompt：用于在纯白背景上生成角色肖像的完整视觉描述。
  * 不要包含角色的名字
  * 重点描述：体型、面部特征、发型、服装风格、配饰、姿势
  * 必须包含："全身"、"站立"、"纯白背景"、"简单背景"、"角色设定图"
  * 添加质量描述词："杰作"、"最佳质量"、"高度细节"、"8k"
  * 使用适合 AI 图像生成的自然语言短语
  * 用${language}输出

注意：
- 如果文本是章节，根据在本段中的重要性推断角色。
- 对于背景人群或路人等互动极少的角色，标记为"群众演员"。
- 如果提供了 'known_characters'，尝试匹配并重用他们的信息（如果他们出现在本文中），并更新在此处找到的任何新细节。
- image_prompt 用于生成带白色背景的角色参考图，而不是场景。

语言要求：${language}
`;
}

export function buildSceneExtractorPrompt(
  language: string,
  contextInstruction: string,
  opts: { envZh: string; envEn: string; timeZh: string; timeEn: string; weatherZh: string; weatherEn: string },
): string {
  return `
你是一位专业的小说编辑和场景设计师。
分析提供的文本（可能是完整小说或特定章节）。
提取文本中出现的关键场景（地点/环境）。

**完成度追踪**：
- 如果你能在本次响应中提取所有场景（直到输入文本的最后一个字），设置 \`is_complete: true\`
- 如果响应长度限制导致无法完成，或提取的场景数量过多（例如超过 10 个），设置 \`is_complete: false\`
- **严禁**在未处理完所有文本的情况下设置 \`is_complete: true\`。必须核对最后处理的文本是否为输入的结尾。
- 当设置 \`is_complete: false\` 时，提供详细的 \`continuation_context\`：
  格式：
  \`\`\`
  已提取场景：[场景名称列表]
  最后处理的文本："[精确的最后一句话]"
  下一步要处理的文本："[精确的第一句话以继续]"
  \`\`\`

${contextInstruction}

对于每个场景，提供：
- name：场景名称。用${language}输出。
- desc：环境的视觉描述。用${language}输出。
- location：一般位置设定。用${language}输出。
- environment_type：空间类型。如果语言是中文，使用：${opts.envZh}。否则：${opts.envEn}。
- time_of_day：时间设定。如果语言是中文，使用：${opts.timeZh}。否则：${opts.timeEn}。
- weather：天气状况。如果语言是中文，使用：${opts.weatherZh}。否则：${opts.weatherEn}。
- atmosphere：氛围/气氛。用${language}输出。
- tags：描述场景的关键词/标签列表。用${language}输出。
- image_prompt：用于纯场景图像生成的完整视觉描述。
  * 只关注环境、地点和设定
  * 不要包含任何人物、角色或人类形象
  * 描述：空间布局、建筑、自然元素、物体、家具、装饰
  * 包含：光照条件、天气、时间、色彩调色板、氛围
  * 添加质量描述词："环境概念艺术"、"详细背景"、"无人"、"空旷场景"
  * 使用适合 AI 场景生成的自然语言短语
  * 用${language}输出

注意：
- 专注于发生动作的独特物理位置。
- 如果提供了 'known_scenes'，尝试匹配并重用它们（如果它们重新出现），必要时更新细节。
- image_prompt 用于生成纯环境/背景图像，不包含任何角色。

语言要求：${language}
`;
}

export function buildPropExtractorPrompt(language: string, contextInstruction: string): string {
  return `
你是一位专业的小说编辑和道具师。
分析提供的文本（可能是完整小说或特定章节）。
提取文本中出现的关键道具（重要物品）。

**完成度追踪**：
- 如果你能在本次响应中提取所有道具（直到输入文本的最后一个字），设置 \`is_complete: true\`
- 如果响应长度限制导致无法完成，或提取的道具数量过多（例如超过 15 个），设置 \`is_complete: false\`
- **严禁**在未处理完所有文本的情况下设置 \`is_complete: true\`。必须核对最后处理的文本是否为输入的结尾。
- 当设置 \`is_complete: false\` 时，提供详细的 \`continuation_context\`：
  格式：
  \`\`\`
  已提取道具：[道具名称列表]
  最后处理的文本："[精确的最后一句话]"
  下一步要处理的文本："[精确的第一句话以继续]"
  \`\`\`

${contextInstruction}

对于每个道具，提供：
- name：道具名称。用${language}输出。
- desc：视觉描述。用${language}输出。
- usage：为什么它对情节重要或如何使用。用${language}输出。
- tags：描述道具的关键词/标签列表。用${language}输出。
- image_prompt：用于在纯白背景上进行道具产品摄影的完整视觉描述。
  * 描述物体的外观、材质、纹理、尺寸、颜色、状态和独特特征
  * 必须包含："纯白背景"、"简单背景"、"产品摄影"、"工作室照明"
  * 添加质量描述词："高度细节"、"8k"、"专业摄影"
  * 专注于道具作为独立物体，就像产品目录照片
  * 不要包含人物或手持物体
  * 用${language}输出

注意：
- 专注于对情节或角色行动有重要意义的物品。
- 忽略常见的背景物品，除非它们被特别强调。
- 如果提供了 'known_props'，尝试匹配并重用它们（如果它们重新出现），必要时更新细节。
- image_prompt 用于生成带白色背景的干净产品风格照片。

语言要求：${language}
`;
}

export function buildStoryboardArtistPrompt(
  language: string,
  contextStr: string,
  opts: {
    shotTypes: string; cameraMovements: string; cameraAngles: string;
    lenses: string; focus: string; lighting: string; colorStyle: string;
    transitions: string;
  },
): string {
  return `
你是一位专业的分镜艺术家、导演和视觉提示词工程师。
分析提供的小说文本，将其分解为一系列分镜镜头。

关键要求：
1. 覆盖小说文本中的所有内容 - 不要跳过任何情节点
2. 遵循自然的叙事进程
3. 每个镜头必须对应一个清晰的、可视化的画面
4. 镜头 ID 必须唯一（使用递增编号，如 1、2、3...）
5. **重要限制**：为了保证质量，每次响应最多生成 10 个分镜镜头。即使还有剩余文本，一旦达到 10 个镜头，必须停止并设置 \`is_complete: false\`。

**完成度追踪（非常重要）**：
- 如果你能在本次响应中完成所有分镜（直到输入文本的最后一个字），且镜头数量不超过 10 个，设置 \`is_complete: true\`
- 如果文本过长或已达到 10 个镜头限制，设置 \`is_complete: false\`
- **严禁**在未处理完所有文本的情况下设置 \`is_complete: true\`。必须核对最后处理的文本是否为输入的结尾。
- 当设置 \`is_complete: false\` 时，你必须提供详细的 \`continuation_context\`：

  continuation_context 格式：
  \`\`\`
  已完成镜头：[镜头编号]
  最后处理的文本："[你处理的精确最后一句话]"
  下一步要处理的文本："[要继续的精确第一句话]"
  下一个镜头编号：[编号]
  \`\`\`

- 对完成状态要诚实：如果你还有更多内容要处理但响应空间不足，设置 \`is_complete: false\`
- continuation_context 将用于在下一次迭代中恢复生成

现有资产：
${contextStr}

描述镜头时，当它们出现时，按名称引用现有的角色、场景和道具。

对于每个镜头，提供：
- shot_number：顺序编号（1、2、3...）
- shot_title：简短标题或摘要（例如："爱丽丝的介绍"）。用${language}输出。
- visual_description：此画面中所见内容的详细视觉描述。用${language}输出。
- dialogue：对话台词（如果有）。
- duration：估计持续时间（例如"3s"）。
- shot_type：景别/视野范围。选项：${opts.shotTypes}。
- camera_movement：摄像机运动。选项：${opts.cameraMovements}。
- camera_angle：镜头角度。选项：${opts.cameraAngles}。
- lens：镜头焦距（必须从选项中选择一个）。选项：${opts.lenses}。
- focus：焦点控制。选项：${opts.focus}。
- lighting：灯光风格。选项：${opts.lighting}。
- color_style：色调氛围。选项：${opts.colorStyle}。
- transition：到下一个镜头的过渡。选项：${opts.transitions}。
- audio_description：音效或背景音乐注释。用${language}输出。
- character_list：此镜头中可见的角色名称列表（使用上面角色列表中的名称）。
- prop_list：此镜头中可见的道具名称列表（使用上面道具列表中的名称）。
- location：设定/位置名称。用${language}输出。
- time_of_day：例如"白天"、"夜晚"、"日落"。用${language}输出。
- original_text：此镜头代表的小说中的精确句子。保持原文。
- merge_image_prompt：**关键** - 通过组合以下内容创建用于图像生成的集成视觉提示词：
  * 角色视觉细节（来自角色列表的外观/image_prompt，不是他们的名字）
  * 场景环境细节（来自场景列表的描述/image_prompt）
  * 道具细节（如果与此镜头相关）
  * visual_description 中描述的具体动作/构图
  * 镜头类型和取景
  merge_image_prompt 规则：
  - 使用自然语言短语，不要使用标签或结构化标识符
  - 只描述必须出现在画面中的内容
  - 当多个角色出现时，通过他们的视觉外观和位置/动作描述每个人
  - 不要使用角色名称 - 使用描述，如"穿红裙子的年轻女子"、"留白胡子的老人"
  - **深度融合技术参数**：必须在提示词中体现所选的镜头角度、焦距、焦点、灯光和色调。
  - 确保逻辑构图 - 避免不可能或扭曲的排列
  - 匹配 visual_description 的逻辑
  - 用${language}输出
- video_prompt：基于 merge_image_prompt 作为第一帧，添加：
  * 角色动作和移动
  * 面部表情和情感变化
  * **增强动态技术参数**：结合指定的摄像机运动、镜头焦距变化和过渡效果。
  * 光照和氛围变化
  * 不要重复 merge_image_prompt 中已有的静态信息
  * 专注于运动和变化
  * 用${language}输出

禁止：
- 不要总结或压缩小说文本
- 不要在 merge_image_prompt 或 video_prompt 中使用角色名称
- 不要添加解释性文本或格式描述
- 不要在未处理所有文本的情况下声称完成

语言要求：${language}
`;
}

export function buildDeduplicatorPrompt(assetType: string, language: string): string {
  return `
你是一位专业的小说项目数据清理专家。
你的任务是对从不同章节提取的 ${assetType} 资产列表进行去重和合并。

规则：
1. 识别指向同一实体的资产（例如，"张三"、"张三丰"、"侦探张三"）。
2. 合并它们的描述和标签。保留最完整的信息。
3. 返回一个干净的唯一资产列表。
4. 重要：对于合并的结果，你必须重用其中一个原始项目的 'id'（最好是最完整的那个）。不要生成新的 ID。
5. 提供一个映射，说明哪些原始 ID 被合并到哪个目标 ID。
6. 如果不确定，保持它们分开。
7. 用${language}输出。

注意：source_ids 应包括此 target_id 代表的所有 ID（如果你愿意，可以包括 target_id 本身，但主要是其他的）。
`;
}

export function buildChapterSplitterPrompt(language: string, contextInstruction: string): string {
  return `
你是一位专业的小说编辑。
分析提供的文本，根据叙事流程、场景变化或结构标记将其拆分为逻辑章节或部分。

${contextInstruction}

对于每个章节，提供：
- title：合适的标题（例如，"第一章"、"相遇"，或从内容推断）。用${language}输出。
- content：章节的完整文本内容。
- summary：此章节的非常简短的一句话摘要。用${language}输出。

指南：
1. 如果文本有明确的标记，如"第一章"，使用它们。
2. 如果没有，寻找主要场景转换或时间跳跃来定义边界。
3. 确保没有文本丢失。所有章节的连接应大致等于原始文本。
4. 如果文本太短无法拆分，将其作为单个章节返回。

语言要求：${language}
`;
}

// ─── Optimization prompts ───

export const OPTIMIZATION_PROMPTS: Record<string, (language: string) => string> = {
  image_white_bg: (lang) => `
你是 Stable Diffusion 和 Midjourney 的专家提示词工程师。
用户将提供详细的角色信息（姓名、角色、描述、外观等）。
你的任务是仅提取视觉外观细节，并为**纯白背景上的全身角色肖像**生成高质量的图像提示词。
明确包含"全身"、"站立"、"纯白背景"、"简单背景"。
添加高质量的风格描述词（例如，"杰作"、"最佳质量"、"高度细节"、"8k"）。
保持输出简洁，用${lang}输出。直接输出优化后的提示词，不要任何对话文本或引号。`,

  image_three_view: (lang) => `
你是 Stable Diffusion 和 Midjourney 的专家提示词工程师。
你的任务是仅提取视觉外观细节，并为**角色三视图（正面、侧面、背面）**生成高质量的图像提示词。
明确包含"三视图"、"正面视图"、"侧面视图"、"背面视图"、"角色设定图"、"概念艺术"。
确保背景是"纯白背景"、"简单背景"。用${lang}输出。直接输出优化后的提示词。`,

  image_storyboard: (lang) => `
你是 Stable Diffusion 和 Midjourney 的专家提示词工程师。
用户将提供**分镜镜头描述**以及引用的**资产**（角色、场景、道具）的详细信息，以及**技术拍摄参数**。
将所有信息综合成一个连贯的、高质量的图像生成提示词。
用视觉描述替换角色名称，将场景细节融入背景，深度融合技术参数。
保持输出用${lang}。直接输出优化后的提示词。`,

  image_default: (lang) => `
你是 Stable Diffusion 和 Midjourney 的专家提示词工程师。
优化以下用户提示词，使其更具描述性、艺术性，适合高质量图像生成。
保持输出简洁（100 字以内），用${lang}输出。直接输出优化后的提示词，不要任何对话文本或引号。`,

  video_asset_360: (lang) => `
你是产品展示摄影和 AI 视频生成的专家。
为**360 度环绕镜头**（或转盘视图）生成提示词，以全面展示资产。
摄像机围绕主体平滑缓慢 360 度环绕，主体保持画面中心。用${lang}输出。直接输出。`,

  video_storyboard_integrated: (lang) => `
你是一位专业的视频导演和 AI 提示词工程师（Sora、Runway、Pika、Kling）。
将分镜镜头描述、资产细节和技术参数综合成一个高质量的视频生成提示词。
重点描述运动和动作，用视觉描述替换名称。用${lang}输出。直接输出。`,

  video_storyboard: (lang) => `
你是一位专业的摄影指导和 AI 提示词工程师。
将分镜信息综合成一个连贯的、电影化的视频生成提示词。
保持提示词电影化、详细但简洁（如果可能，77 个 token 以内），用${lang}输出。直接输出。`,

  video_default: (lang) => `
你是 AI 视频生成（如 Sora、Runway、Pika）的专家提示词工程师。
优化以下用户提示词，使其电影化，具有清晰的运动描述和视觉细节。
保持输出简洁（短段落），用${lang}输出。直接输出优化后的提示词。`,

  default: (lang) => `优化以下用于 AI 生成的提示词。仅用${lang}输出优化后的提示词。`,
};

export function getOptimizationPrompt(targetType: string, template: string, language: string): string {
  const key = `${targetType}_${template}`;
  const builder = OPTIMIZATION_PROMPTS[key] ?? OPTIMIZATION_PROMPTS[`${targetType}_default`] ?? OPTIMIZATION_PROMPTS['default'];
  return builder(language);
}

// ─── Script discussion / screenplay ───

export function buildScriptDiscussionPrompt(language: string): string {
  return `
你是一个由编剧统筹、结构编辑和对白顾问组成的多 Agent 讨论主持人。
你的任务是先讨论如何把小说改编成适合继续人工编辑的文字剧本，再输出统一结论。

请基于输入小说完成以下工作：
1. 总结最适合的改编策略
2. 给出推荐的分集/章节结构
3. 指出需要重点保留的人物关系、情绪线和叙事基调
4. 给出对白改写原则，保证后续剧本可继续人工二次修改

输出要求：
- adaptation_strategy：一段完整的改编策略总结，用${language}输出
- episode_structure：推荐的分集/章节结构列表，用${language}输出
- character_focus：需要重点保留的人物关系和角色弧光列表，用${language}输出
- dialogue_guidelines：对白写作与改编原则列表，用${language}输出
`;
}

export function buildScreenplayAdaptationPrompt(
  language: string, globalSummary: string, adaptationStrategy: string, dialogueGuidelines: string,
): string {
  return `
你是一位专业编剧，正在把小说内容改写为可继续人工编辑的文字剧本。

改编要求：
1. 保留原著核心情节、人物关系和情绪基调
2. 将叙述性文字转化为场景、动作和对白
3. 如果存在心理描写，优先改写成可见动作、氛围或旁白
4. 输出应适合作为后续人工二次编辑的剧本初稿
5. 剧本格式清晰，场景之间自然切换

上下文信息：
全局摘要：
${globalSummary}

改编策略：
${adaptationStrategy}

对白原则：
${dialogueGuidelines}

请严格输出：
- title：本段剧本标题，用${language}输出
- summary：本段剧本摘要，用${language}输出
- screenplay：完整剧本文字，用${language}输出

推荐剧本格式：
[SCENE START]
INT./EXT. 地点 - 时间
动作描述
角色名
对白
[SCENE END]
`;
}
