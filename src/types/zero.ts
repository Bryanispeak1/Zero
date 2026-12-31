export interface ConnectorPresentation {
  category: string;
  purpose: string;
  recommended: boolean;
  language: string;
}

export interface ConnectorModule {
  moduleId: string;
  moduleFamilyId: string;
  moduleIdentity: string;
  moduleIdentityNumber: number;
  contentType: string;
  version: string;
  releaseTrack: string;
  file: string;
  sha256: string;
  publishedAt: string;
  availability?: 'enabled' | 'disabled';
  changelog: string[];
  presentation: ConnectorPresentation;
  downloadUrl?: string;
}

export interface ConnectorCatalogue {
  schemaVersion: number;
  repository: string;
  sourceUrl: string;
  owner: string;
  repo: string;
  branch: string;
  fetchedAt: string;
  modules: ConnectorModule[];
  disabledModules: ConnectorModule[];
}

export interface Track {
  id: string;
  title: string;
  artist: string;
  album?: string;
  durationMs: number;
  streamUrl: string;
  sourceModuleId?: string;
  artworkUrl?: string;
}

export interface DownloadedTrack extends Track {
  localUri: string;
  downloadedAt: string;
}

export interface Playlist {
  id: string;
  name: string;
  tracks: Track[];
  createdAt: string;
}

export type RepeatMode = 'off' | 'all' | 'one';
export type TabId = 'home' | 'search' | 'library' | 'sources';
