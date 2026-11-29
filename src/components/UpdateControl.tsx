import { useEffect, useState } from 'react'
import { Download, RefreshCw, CheckCircle2 } from 'lucide-react'

type UpdateApi = NonNullable<typeof window.teamHqUpdates>
type UpdateCheck = Awaited<ReturnType<UpdateApi['check']>>
type UpdateProgress = Parameters<UpdateApi['onProgress']>[0] extends (progress: infer P) => void ? P : never

export default function UpdateControl() {
  const [result, setResult] = useState<UpdateCheck | null>(null)
  const [busy, setBusy] = useState(false)
  const [downloaded, setDownloaded] = useState(false)
  const [progress, setProgress] = useState<UpdateProgress | null>(null)

  async function check() {
    if (!window.teamHqUpdates) return
    setBusy(true)
    try {
      const next = await window.teamHqUpdates.check()
      setResult(next)
    } catch (error) {
      setResult({ status: 'error', message: error instanceof Error ? error.message : 'Could not check for updates.' })
    } finally {
      setBusy(false)
    }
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
    try {
      const response = await window.teamHqUpdates.download()
      if (response.ok) setDownloaded(true)
      else setResult({ status: 'error', message: response.message || 'Could not download the update.' })
    } catch (error) {
      setResult({ status: 'error', message: error instanceof Error ? error.message : 'Could not download the update.' })
    } finally {
      setBusy(false)
    }
  }

  async function install() {
    if (!window.teamHqUpdates) return
    setBusy(true)
    try {
      const response = await window.teamHqUpdates.install()
      if (!response.ok) {
        setResult({ status: 'error', message: response.message || 'Could not start the installer.' })
        setBusy(false)
      }
    } catch (error) {
      setResult({ status: 'error', message: error instanceof Error ? error.message : 'Could not start the installer.' })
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
