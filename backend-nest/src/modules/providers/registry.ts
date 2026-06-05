import { Injectable, NotFoundException } from '@nestjs/common';
import { Provider, ProviderId, parseModel } from './types';

/**
 * ProviderRegistry — DI-injected map of all registered providers. Looks up
 * a provider for a composite `provider/model` string.
 *
 * Adding a new provider is a 2-line change: register the service in
 * `providers.module.ts` and add a `supports()` match here.
 */
@Injectable()
export class ProviderRegistry {
  private readonly byId = new Map<ProviderId, Provider[]>();

  register(provider: Provider): void {
    const list = this.byId.get(provider.id) ?? [];
    list.push(provider);
    this.byId.set(provider.id, list);
  }

  /**
   * Resolve a composite "provider/model_key" to a concrete Provider +
   * model key. Throws 404 if no provider supports it.
   */
  lookup(composite: string): { provider: Provider; modelKey: string } {
    const { provider, modelKey } = parseModel(composite);
    const candidates = this.byId.get(provider) ?? [];
    const match = candidates.find((p) => p.supports(modelKey));
    if (!match) {
      throw new NotFoundException({
        code: '4040',
        message: `No provider for ${composite}`,
      });
    }
    return { provider: match, modelKey };
  }
}
