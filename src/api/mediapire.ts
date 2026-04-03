import type { StoredConnection } from "../storage/connectionCache";

export type ConnectionProbeResult = {
  ok: boolean;
  message: string;
  status?: number;
};

export function buildBaseUrl({
  protocol,
  host,
  port,
}: Pick<StoredConnection, "protocol" | "host" | "port">): string {
  return `${protocol}://${host.trim()}:${port.trim()}`;
}

export async function probeMediapireInstance(
  connection: Pick<StoredConnection, "protocol" | "host" | "port">,
): Promise<ConnectionProbeResult> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4000);
  const baseUrl = `${buildBaseUrl(connection)}/api/v1/health`;

  try {
    const response = await fetch(baseUrl, {
      method: "GET",
      signal: controller.signal,
    });

    if (!response.ok) {
      return {
        ok: false,
        message: `Server responded with HTTP ${response.status}.`,
        status: response.status,
      };
    }

    return {
      ok: true,
      message: `Connected to ${baseUrl}`,
      status: response.status,
    };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unable to reach the instance.";

    return {
      ok: false,
      message,
    };
  } finally {
    clearTimeout(timeout);
  }
}
