import { SetMetadata } from '@nestjs/common';

/**
 * Metadata key used by the auto-discovery mechanism in `ProvidersModule`.
 * Any `@Injectable()` service decorated with `@AiProvider()` will be
 * automatically registered in the `ProviderRegistry` at bootstrap.
 */
export const AI_PROVIDER_KEY = 'ai:provider';

/**
 * Marks an injectable service as an AI generation provider.
 *
 * Usage:
 * ```ts
 * @Injectable()
 * @AiProvider()
 * export class DashscopeImageService implements Provider { ... }
 * ```
 *
 * Adding a new provider is now a single-file change — just create the
 * service class with this decorator and list it in the module's
 * `providers` array. No need to modify the module constructor or
 * `onApplicationBootstrap`.
 */
export const AiProvider = () => SetMetadata(AI_PROVIDER_KEY, true);
