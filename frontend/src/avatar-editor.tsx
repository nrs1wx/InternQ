import { useEffect, useRef, useState } from "react"
import { useApp } from "./api"
import { Modal } from "./ui"

export function AvatarEditor({ onClose }: { onClose: () => void }) {
  const { data, act, t } = useApp()
  const canvas = useRef<HTMLCanvasElement>(null)
  const [image, setImage] = useState<HTMLImageElement | null>(null)
  const [zoom, setZoom] = useState(1)
  const [horizontal, setHorizontal] = useState(50)
  const [vertical, setVertical] = useState(50)
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)
  const current = data.actor.links.avatar

  useEffect(() => {
    if (!image || !canvas.current) return
    const context = canvas.current.getContext("2d")
    if (!context) return
    const size = 320
    const side = Math.min(image.naturalWidth, image.naturalHeight) / zoom
    const x = (image.naturalWidth - side) * horizontal / 100
    const y = (image.naturalHeight - side) * vertical / 100
    context.clearRect(0, 0, size, size)
    context.drawImage(image, x, y, side, side, 0, 0, size, size)
  }, [image, zoom, horizontal, vertical])

  function select(file?: File) {
    if (!file) return
    setError("")
    if (file.size > 2 * 1024 * 1024) { setError(t("Choose an image up to 2 MB.")); return }
    const url = URL.createObjectURL(file)
    const next = new Image()
    next.onload = () => {
      URL.revokeObjectURL(url)
      setZoom(1); setHorizontal(50); setVertical(50); setImage(next)
    }
    next.onerror = () => { URL.revokeObjectURL(url); setError(t("Unable to open image.")) }
    next.src = url
  }

  async function save(remove = false) {
    setBusy(true); setError("")
    try {
      const avatar = remove ? "" : canvas.current?.toDataURL("image/jpeg", 0.85)
      if (avatar === undefined) return
      await act("profile", { links: { ...data.actor.links, avatar } })
      onClose()
    } catch (e) { setError(e instanceof Error ? e.message : t("Unable to save photo.")) }
    finally { setBusy(false) }
  }

  return <Modal title={t("Profile photo")} onClose={onClose}>
    <div className="form-stack">
      <label className="field"><span>{t("Choose JPG or PNG, up to 2 MB")}</span>
        <input type="file" accept="image/jpeg,image/png" onChange={e => select(e.target.files?.[0])}/></label>
      {image && <>
        <div className="avatar-editor-preview"><canvas ref={canvas} width={320} height={320}/></div>
        <label className="field"><span>{t("Zoom")}</span><input type="range" min="1" max="3" step="0.05" value={zoom} onChange={e => setZoom(Number(e.target.value))}/></label>
        <label className="field"><span>{t("Horizontal position")}</span><input type="range" min="0" max="100" value={horizontal} onChange={e => setHorizontal(Number(e.target.value))}/></label>
        <label className="field"><span>{t("Vertical position")}</span><input type="range" min="0" max="100" value={vertical} onChange={e => setVertical(Number(e.target.value))}/></label>
      </>}
      {error && <p role="alert">{error}</p>}
      <div className="modal-actions">
        {current && <button className="button secondary" disabled={busy} onClick={() => void save(true)}>{t("Remove photo")}</button>}
        <button className="button primary" disabled={!image || busy} onClick={() => void save()}>{t("Save photo")}</button>
      </div>
    </div>
  </Modal>
}
