import { Injectable, Logger, NotFoundException, OnApplicationBootstrap } from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import { CreateStyleDto, StyleDto, UpdateStyleDto } from './dto/config.dto';

/**
 * Read/write `src/config/styles.json` — the user-editable style list
 * shown in the canvas style picker. Mirrors
 * `backend/src/api/config/styles.py`.
 */
@Injectable()
export class StylesService implements OnApplicationBootstrap {
  private readonly logger = new Logger(StylesService.name);
  private readonly filePath = path.join(process.cwd(), 'src', 'config', 'styles.json');

  onApplicationBootstrap(): void {
    fs.mkdirSync(path.dirname(this.filePath), { recursive: true });
    if (!fs.existsSync(this.filePath)) {
      fs.writeFileSync(this.filePath, JSON.stringify({ styles: [] }, null, 2), 'utf-8');
      this.logger.log(`initialized empty styles.json`);
    }
  }

  list(): StyleDto[] {
    const data = this.readFile();
    return data.styles;
  }

  /** Also returns the bundled generation options for the canvas UI. */
  listWithOptions(): { styles: StyleDto[]; options: unknown } {
    const styles = this.list();
    const optsPath = path.join(__dirname, '..', '..', '..', 'config', 'generation_options.json');
    let options: unknown = null;
    if (fs.existsSync(optsPath)) {
      try {
        options = JSON.parse(fs.readFileSync(optsPath, 'utf-8'));
      } catch (err) {
        this.logger.warn(`bad generation_options.json: ${(err as Error).message}`);
      }
    }
    return { styles, options };
  }

  create(dto: CreateStyleDto): StyleDto {
    const data = this.readFile();
    if (data.styles.find((s) => s.id === dto.id)) {
      // Idempotent: return existing rather than 409. Matches Python's lenient write.
      return data.styles.find((s) => s.id === dto.id)!;
    }
    const style: StyleDto = {
      id: dto.id,
      name: dto.name,
      type: dto.type,
      desc: dto.desc,
      prompt: dto.prompt,
      color: dto.color ?? null,
    };
    data.styles.push(style);
    this.writeFile(data);
    return style;
  }

  update(id: string, dto: UpdateStyleDto): StyleDto {
    const data = this.readFile();
    const idx = data.styles.findIndex((s) => s.id === id);
    if (idx < 0) {
      throw new NotFoundException({ code: '4040', message: `Style not found: ${id}` });
    }
    const cur = data.styles[idx];
    data.styles[idx] = {
      ...cur,
      ...(dto.name !== undefined ? { name: dto.name } : {}),
      ...(dto.type !== undefined ? { type: dto.type } : {}),
      ...(dto.desc !== undefined ? { desc: dto.desc } : {}),
      ...(dto.prompt !== undefined ? { prompt: dto.prompt } : {}),
      ...(dto.color !== undefined ? { color: dto.color } : {}),
    };
    this.writeFile(data);
    return data.styles[idx];
  }

  remove(id: string): void {
    const data = this.readFile();
    const before = data.styles.length;
    data.styles = data.styles.filter((s) => s.id !== id);
    if (data.styles.length === before) {
      throw new NotFoundException({ code: '4040', message: `Style not found: ${id}` });
    }
    this.writeFile(data);
  }

  private readFile(): { styles: StyleDto[] } {
    try {
      return JSON.parse(fs.readFileSync(this.filePath, 'utf-8')) as { styles: StyleDto[] };
    } catch (err) {
      this.logger.error(`failed to read styles.json: ${(err as Error).message}`);
      return { styles: [] };
    }
  }

  private writeFile(data: { styles: StyleDto[] }): void {
    fs.writeFileSync(this.filePath, JSON.stringify(data, null, 2), 'utf-8');
  }
}
