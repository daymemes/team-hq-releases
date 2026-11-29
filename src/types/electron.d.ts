export {}

declare global {
  interface Window {
    teamHqDiscord?: {
      getStatus: () => Promise<{ enabled: boolean; connected: boolean; applicationId: string }>
      configure: (applicationId: string) => Promise<{ ok: boolean; enabled?: boolean; connected?: boolean; applicationId?: string; message?: string }>
      setContext: (context: { page: string; teamName: string; playerName: string }) => Promise<{ enabled: boolean; connected: boolean; applicationId: string }>
    }
  }
}
