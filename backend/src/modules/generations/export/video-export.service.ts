/**
 * Video export service — ports Python `export_service.py` (199 lines).
 *
 * Uses ffmpeg via `child_process.execFile` to stitch storyboard
 * images/videos into a single MP4.  The flow:
 *   1. Fetch storyboards for the project (Prisma).
 *   2. Filter to those with visual content (image_urls or video_urls).
 *   3. Per segment: ffmpeg → .ts (MPEG-TS for lossless concat).
 *   4. Concat all .ts segments → final .mp4.
 *   5. Clean up temp files.
 */
import { Injectable, Logger } from '@nestjs/common';
import { execFile } from 'child_process';
import { existsSync, mkdirSync, unlinkSync } from 'fs';
import { join } from 'path';
import { promisify } from 'util';
import { randomUUID } from 'crypto';
import { PrismaClient } from '@prisma/client';
import { PrismaService } from '../../../common/prisma/prisma.service';

const execFileAsync = promisify(execFile);

interface Segment {
  visual: string;
  audio: string | null;
  isVideo: boolean;
  duration: number;
}

@Injectable()
export class VideoExportService {
  private readonly logger = new Logger(VideoExportService.name);
  private readonly outputDir: string;

  constructor(private readonly prisma: PrismaService) {
    const base = process.env.LOCAL_STORAGE_DIR ?? './uploads';
    this.outputDir = join(base, 'exports');
    if (!existsSync(this.outputDir)) {
      mkdirSync(this.outputDir, { recursive: true });
    }
  }

  /**
   * Export a project's storyboards to a single MP4 video.
   * Returns `{ status, video_url }` on success, throws on failure.
   */
  async exportProject(projectId: string, _format = 'mp4'): Promise<{ status: string; video_url: string }> {
    this.logger.log(`Starting export for project ${projectId}`);

    const project = await this.prisma.projects.findUnique({
      where: { id: projectId },
      include: { storyboards: { where: { deleted_at: null }, orderBy: { order_index: 'asc' } } },
    });

    if (!project) throw new Error(`Project ${projectId} not found`);
    if (!project.storyboards?.length) throw new Error('No storyboards to export');

    // Filter to storyboards with visual content
    const validSb = project.storyboards.filter((sb) => {
      const vids = sb.video_urls as string[] | null;
      const imgs = sb.image_urls as string[] | null;
      return (vids?.length && vids[0]) || (imgs?.length && imgs[0]);
    });

    if (!validSb.length) throw new Error('No valid visual content found in storyboards');

    // Build segment list
    const segments: Segment[] = validSb.map((sb) => {
      const vids = sb.video_urls as string[] | null;
      const imgs = sb.image_urls as string[] | null;
      const isVideo = !!(vids?.length && vids[0]);
      const source = isVideo ? vids![0] : imgs![0];

      const audioPath = sb.audio_url ? this.resolvePath(sb.audio_url) : null;

      let duration = 5.0;
      if (sb.duration) {
        const d = parseFloat(sb.duration.toLowerCase().replace('s', ''));
        if (!isNaN(d)) duration = d;
      }

      return { visual: this.resolvePath(source), audio: audioPath, isVideo, duration };
    });

    // Process each segment → .ts
    const tempFiles: string[] = [];
    try {
      for (let i = 0; i < segments.length; i++) {
        const seg = segments[i]!;
        const tempOutput = join(this.outputDir, `${projectId}_seg_${i}.ts`);
        const cmd = this.buildSegmentCmd(seg, tempOutput);

        this.logger.log(`Processing segment ${i}/${segments.length}`);
        try {
          await execFileAsync('ffmpeg', cmd, { timeout: 120_000 });
        } catch (err) {
          this.logger.error(`FFmpeg failed for segment ${i}: ${(err as Error).message}`);
          throw new Error(`Failed to process segment ${i}`);
        }
        tempFiles.push(tempOutput);
      }

      // Concat all .ts → .mp4
      const concatStr = tempFiles.join('|');
      const finalName = `${projectId}_${randomUUID().toString().slice(0, 8)}.mp4`;
      const finalPath = join(this.outputDir, finalName);

      const concatCmd = [
        '-y',
        '-i', `concat:${concatStr}`,
        '-c', 'copy',
        '-bsf:a', 'aac_adtstoasc',
        finalPath,
      ];

      this.logger.log('Concatenating segments…');
      try {
        await execFileAsync('ffmpeg', concatCmd, { timeout: 300_000 });
      } catch (err) {
        this.logger.error(`FFmpeg concat failed: ${(err as Error).message}`);
        throw new Error('Failed to stitch video');
      }

      this.logger.log(`Export complete: ${finalName}`);
      return { status: 'SUCCEEDED', video_url: `/files/exports/${finalName}` };
    } finally {
      // Cleanup temp files
      for (const tf of tempFiles) {
        try { unlinkSync(tf); } catch { /* ignore */ }
      }
    }
  }

  /** Build the ffmpeg argument array for a single segment. */
  private buildSegmentCmd(seg: Segment, outputPath: string): string[] {
    const cmd: string[] = ['-y'];

    // Visual input
    if (seg.isVideo) {
      cmd.push('-i', seg.visual);
    } else {
      cmd.push('-loop', '1', '-i', seg.visual);
    }

    // Audio input (or silent generator)
    if (seg.audio) {
      cmd.push('-i', seg.audio);
    } else {
      cmd.push('-f', 'lavfi', '-i', 'anullsrc=channel_layout=stereo:sample_rate=44100');
    }

    // Duration for image inputs
    if (!seg.isVideo) {
      cmd.push('-t', String(seg.duration));
    }

    const videoFilter =
      'scale=1280:720:force_original_aspect_ratio=decrease,pad=1280:720:(ow-iw)/2:(oh-ih)/2,setsar=1';

    cmd.push(
      '-vf', videoFilter,
      '-c:v', 'libx264',
      '-pix_fmt', 'yuv420p',
      '-c:a', 'aac',
      '-bsf:v', 'h264_mp4toannexb',
      '-f', 'mpegts',
      outputPath,
    );

    return cmd;
  }

  /** Resolve a relative URL to an absolute filesystem path. */
  private resolvePath(url: string): string {
    if (url.startsWith('/uploads')) {
      return join(process.cwd(), url.replace(/^\//, ''));
    }
    if (url.startsWith('/files')) {
      const base = process.env.LOCAL_STORAGE_DIR ?? './uploads';
      return join(base, url.slice(7));
    }
    // Already absolute or remote — return as-is
    return url;
  }
}
