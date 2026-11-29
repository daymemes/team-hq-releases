export {}

declare global {
  interface ReplayImportStatus {
    folder: string
    folderExists: boolean
    tokenConfigured: boolean
    connected: boolean
    pending: number
    imported: number
    failed: number
    lastError: string | null
    recent: Array<{ id: string; filename: string; status: string; replayUrl: string | null; error: string | null; updatedAt: string }>
  }
  interface Window {
    teamHqReplays?: {
      getStatus: () => Promise<ReplayImportStatus>
      setToken: (token: string) => Promise<{ ok: boolean; message?: string }>
      chooseFolder: () => Promise<{ ok: boolean; folder?: string; canceled?: boolean }>
      setSession: (session: { supabaseUrl: string; anonKey: string; accessToken: string; teamId: string; userId: string; playerNames: string[] } | null) => Promise<{ ok: boolean; message?: string }>
      retryFailed: () => Promise<{ ok: boolean }>
      scanNow: () => Promise<ReplayImportStatus>
      onStatus: (callback: (status: ReplayImportStatus) => void) => () => void
    }
    teamHqDiscord?: {
      getStatus: () => Promise<{ enabled: boolean; connected: boolean; applicationId: string }>
      configure: (applicationId: string) => Promise<{ ok: boolean; enabled?: boolean; connected?: boolean; applicationId?: string; message?: string }>
      setContext: (context: { page: string; teamName: string; playerName: string }) => Promise<{ enabled: boolean; connected: boolean; applicationId: string }>
    }
  }
}
