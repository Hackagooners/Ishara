import { useRef } from 'react'
import { type HandFrame, useHandTracker } from '../hooks/useHandTracker'
import { useT } from '../lib/i18n'

export type { Overlay } from '../lib/session'
import type { Overlay } from '../lib/session'

type Props = {
  facing: 'user' | 'environment'
  onFlip: () => void
  onFrame: (f: HandFrame) => void
  overlay: Overlay
}

export function CameraView({ facing, onFlip, onFrame, overlay }: Props) {
  const t = useT()
  const video = useRef<HTMLVideoElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const status = useHandTracker(video, canvas, facing, onFrame)
  const mirror = facing === 'user' ? '-scale-x-100' : ''

  return (
    <div className="relative mx-auto aspect-[4/3] w-full max-h-[45vh] overflow-hidden rounded-xl bg-black">
      <div className={`absolute inset-0 ${mirror}`}>
        <video ref={video} playsInline muted className="h-full w-full object-contain" />
        <canvas ref={canvas} className="pointer-events-none absolute inset-0 h-full w-full object-contain" />
      </div>

      {status !== 'ready' && (
        <div className="absolute inset-0 grid place-items-center p-4 text-center text-white">
          {status === 'loading' ? t('loadingCamera') : t('cameraError')}
        </div>
      )}

      <button
        onClick={onFlip}
        aria-label={t('flip')}
        className="absolute end-2 top-2 rounded-full bg-black/60 px-3 py-2 text-lg text-white"
      >
        ⟲
      </button>

      <div className="absolute inset-x-0 bottom-0 bg-black/60 px-3 py-2 text-white">
        <div className="text-center text-lg font-semibold">{overlay.label}</div>
        <div className="mt-1 h-2 overflow-hidden rounded bg-white/20">
          <div
            className={`h-full transition-[width] duration-75 ${overlay.tone === 'done' ? 'bg-green-400' : 'bg-sky-400'}`}
            style={{ width: `${Math.round(overlay.progress * 100)}%` }}
          />
        </div>
      </div>
    </div>
  )
}
