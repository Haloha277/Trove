import {
  extractStream,
  extractStreamCandidates,
  type AudioVariant,
  type StreamResult,
} from '../stream-extractor.ts';

export type ProviderKind = 'library';

export interface StreamProviderEntry {
  id: 'qtme';
  name: string;
  type: ProviderKind;
  enabled: boolean;
}

export const Registry = {
  getProviders(): StreamProviderEntry[] {
    return [
      {
        id: 'qtme',
        name: '@iamglitch404/qtme (Yomi)',
        type: 'library',
        enabled: true,
      },
    ];
  },

  async getStream(
    anilistId: number,
    episode: number,
    type: AudioVariant = 'sub'
  ): Promise<StreamResult | null> {
    return extractStream(anilistId, episode, type);
  },

  async getStreams(
    anilistId: number,
    episode: number,
    type: AudioVariant = 'sub'
  ): Promise<StreamResult[]> {
    return extractStreamCandidates(anilistId, episode, type);
  },
};
