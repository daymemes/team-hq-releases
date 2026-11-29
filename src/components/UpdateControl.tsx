import { useEffect, useState } from 'react'
import { Download, RefreshCw, CheckCircle2, AlertCircle } from 'lucide-react'

type UpdateCheck = {
  status: 'available' | 'current' | 'unsupported' | 'not-configured' | 'error'
  currentVersion?: string
  latestVersion?: string
  message?: string
  assetName?: string
}
type UpdateProgress = { percent: number | null; received: number; total: number }
type UpdateApi = {
  check: () => Promise<UpdateCheck>
  download: () => Promise<{ ok: boolean; message?: string; version?: string }>
  install: () => Promise<{ ok: boolean; message?: string }>
  onProgress: (callback: (progress: UpdateProgress) => void) => () => void
}
declare global {
  interface Window { teamHqUpdates?: UpdateApi }
}

export default function UpdateControl() {
  const [result, setResult] = useState<UpdateCheck | null>(null)
  const [busy, setBusy] = useState(false)
  const [downloaded, setDownloaded] = useState(false)
  const [progress, setProgress] = useState<UpdateProgress | null>(null)

  async function check() {
    if (!window.teamHqUpdates) return
    setBusy(true)
    const next = await window.teamHqUpdates.check()
    setResult(next)
    setBusy(false)
  }

  useEffect(() => {
    if (!window.teamHqUpdates) return
    const unsubscribe = window.teamHqUpdates.onProgress(setProgress)
    void check()
    return unsubscribe
  }, [])

  async function download() {
    if (!window.teamHqUpdates) return
    setBusy(true)
    setProgress({ percent: 0, received: 0, total: 0 })
    const response = await window.teamHqUpdates.download()
    setBusy(false)
    if (response.ok) setDownloaded(true)
    else setResult({ status: 'error', message: response.message || 'Could not download the update.' })
  }

  async function install() {
    if (!window.teamHqUpdates) return
    setBusy(true)
    const response = await window.teamHqUpdates.install()
    if (!response.ok) {
      setResult({ status: 'error', message: response.message || 'Could not start the installer.' })
      setBusy(false)
    }
  }

  if (!window.teamHqUpdates) return null

  return (
    <div className="flex items-center gap-2 text-xs">
      {result?.status === 'available' ? (
        downloaded ? (
          <button onClick={() => void install()} disabled={busy} className="btn-primary flex items-center gap-2">
            <RefreshCw size={14} /> Restart to install v{result.latestVersion}
          </button>
        ) : (
          <button onClick={() => void download()} disabled={busy} className="btn-primary flex items-center gap-2">
            <Download size={14} /> {busy ? (progress?.percent == null ? 'Downloading…' : `Downloading ${progress.percent}%`) : `Update available · v${result.latestVersion}`}
          </button>
        )
      ) : (
        <button onClick={() => void check()} disabled={busy} className="btn-ghost flex items-center gap-2">
          {result?.status === 'current' ? <CheckCircle2 size={14} className="text-emerald-400" /> : <RefreshCw size={14} className={busy ? 'animate-spin' : ''} />}
          {busy ? 'Checking…' : result?.status === 'current' ? `Up to date · v${result.currentVersion}` : 'Check for updates'}
        </button>
      )}
      {result?.status === 'error' && <span className="text-red-400 max-w-xs">{result.message}</span>}
    </div>
  )
}
