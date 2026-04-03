import { buildBaseUrl } from './mediapire';
import type { StoredConnection } from '../storage/connectionCache';

export type GetMediaParams = {
  limit?: number;
  mediaType?: string;
  nodeId?: string;
  page?: number;
  sortBy?: string;
};

export type MediaItem = {
  extension: string;
  id: string;
  metadata: Record<string, unknown>;
  name: string;
};

export type MediaItemWithNodeId = MediaItem & {
  nodeId: string;
};

export type PaginationInfo = {
  currentPage: number;
  nextPage: number | null;
  previousPage: number | null;
};

export type PaginatedResponse<T> = {
  pagination: PaginationInfo;
  results: T[];
};

export const DEFAULT_SORTING_BY_TYPE: Record<string, string> = {
  mp3: 'asc(album)',
};

export async function getMedia(
  connection: Pick<StoredConnection, 'protocol' | 'host' | 'port'>,
  { limit, mediaType, nodeId, page, sortBy }: GetMediaParams
): Promise<PaginatedResponse<MediaItemWithNodeId>> {
  const queryParams = new URLSearchParams();

  if (page) {
    queryParams.set('page', page.toString());
  }

  if (limit) {
    queryParams.set('limit', limit.toString());
  }

  if (mediaType) {
    queryParams.set('mediaType', mediaType);
  }

  if (sortBy) {
    queryParams.set('sortBy', sortBy);
  }

  if (nodeId) {
    queryParams.set('nodeId', nodeId);
  }

  const serializedQuery = queryParams.toString();
  const query = serializedQuery ? `?${serializedQuery}` : '';
  const requestUrl = `${buildBaseUrl(connection)}/api/v1/media${query}`;

  console.debug('[media] getMedia request', {
    limit,
    mediaType,
    nodeId,
    page,
    requestUrl,
    sortBy,
  });

  const response = await fetch(requestUrl);

  if (!response.ok) {
    throw new Error(`Media request failed with HTTP ${response.status}.`);
  }

  return (await response.json()) as PaginatedResponse<MediaItemWithNodeId>;
}
