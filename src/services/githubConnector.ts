import { ConnectorCatalogue, ConnectorModule } from '../types/zero';

export const DEFAULT_CONNECTOR_REPO =
  'https://github.com/kas021/Synthetic-Music-Connectors';

interface ParsedGitHubRepo {
  owner: string;
  repo: string;
  branch: string;
}

export function parseGitHubRepoUrl(rawInput: string): ParsedGitHubRepo {
  const cleaned = rawInput.trim().replace(/\/+$/, '').replace(/\.git$/, '');
  const match = cleaned.match(
    /github\.com\/([^/\s]+)\/([^/\s]+)(?:\/tree\/([^/\s]+))?/i
  );

  if (!match) {
    throw new Error(
      'Invalid GitHub URL. Paste a repository URL like https://github.com/owner/repo'
    );
  }

  return {
    owner: match[1],
    repo: match[2],
    branch: match[3] || 'main',
  };
}

function attachDownloadUrls(
  modules: ConnectorModule[] | undefined,
  owner: string,
  repo: string,
  branch: string,
  defaultAvailability: 'enabled' | 'disabled'
): ConnectorModule[] {
  if (!Array.isArray(modules)) return [];
  return modules.map((mod) => ({
    ...mod,
    availability: mod.availability || defaultAvailability,
    downloadUrl: mod.file
      ? `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${mod.file.replace(/^\/+/, '')}`
      : undefined,
  }));
}

export async function fetchConnectorCatalogue(
  repoUrl: string = DEFAULT_CONNECTOR_REPO
): Promise<ConnectorCatalogue> {
  const { owner, repo, branch } = parseGitHubRepoUrl(repoUrl);
  const catalogueUrl = `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/catalogue.json`;

  const response = await fetch(catalogueUrl, {
    headers: { Accept: 'application/json' },
  });

  if (!response.ok) {
    if (response.status === 404) {
      throw new Error(
        `No catalogue.json found in ${owner}/${repo} on branch "${branch}".`
      );
    }
    throw new Error(`Failed to fetch catalogue (HTTP ${response.status}).`);
  }

  const data = await response.json();

  return {
    schemaVersion: data.schemaVersion ?? 1,
    repository: data.repository ?? `${owner}/${repo}`,
    sourceUrl: `https://github.com/${owner}/${repo}`,
    owner,
    repo,
    branch,
    fetchedAt: new Date().toISOString(),
    modules: attachDownloadUrls(data.modules, owner, repo, branch, 'enabled'),
    disabledModules: attachDownloadUrls(
      data.disabledModules,
      owner,
      repo,
      branch,
      'disabled'
    ),
  };
}

export function formatDuration(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return '0:00';
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds < 10 ? '0' : ''}${seconds}`;
}

export function shortHash(hash: string): string {
  if (!hash) return '';
  return hash.length > 14 ? `${hash.slice(0, 8)}…${hash.slice(-6)}` : hash;
}
