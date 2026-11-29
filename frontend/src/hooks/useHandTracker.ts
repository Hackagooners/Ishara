import { DrawingUtils, FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision'
import { type RefObject, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Point } from '../lib/features'

export type HandFrame = { points: Point[]; handedness: string; aspect: number } | null
export type TrackerStatus = 'loading' | 'ready' | 'error'

let landmarkerPromise: Promise<HandLandmarker> | null = null

/** True when WebGL is emulated in software, where MediaPipe's GPU path is far slower than its CPU path. */
function softwareWebGL(): boolean {
  const gl = document.createElement('canvas').getContext('webgl2') ?? document.createElement('canvas').getContext('webgl')
  if (!gl) return true
  const info = gl.getExtension('WEBGL_debug_renderer_info')
  const renderer = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER))
  return /swiftshader|llvmpipe|softpipe|software/i.test(renderer)
}

function getLandmarker(): Promise<HandLandmarker> {
  landmarkerPromise ??= (async () => {
    const fileset = await FilesetResolver.forVisionTasks('./mediapipe')
    const make = (delegate: 'GPU' | 'CPU') =>
      HandLandmarker.createFromOptions(fileset, {
        baseOptions: { modelAssetPath: './models/hand_landmarker.task', delegate },
        runningMode: 'VIDEO',
        numHands: 1,
        minHandDetectionConfidence: 0.6,
        minHandPresenceConfidence: 0.6,
        minTrackingConfidence: 0.5,
      })
    const forced = localStorage.getItem('ishara.delegate')
    if (forced === 'CPU' || (forced !== 'GPU' && softwareWebGL())) return make('CPU')
    try {
      return await make('GPU')
    } catch {
      return await make('CPU')
    }
  })()
  return landmarkerPromise
}

/** Runs the camera and MediaPipe Hands, draws the hand skeleton, and reports each frame. */
export function useHandTracker(
  video: RefObject<HTMLVideoElement | null>,
  canvas: RefObject<HTMLCanvasElement | null>,
  facing: 'user' | 'environment',
  onFrame: (frame: HandFrame) => void,
) {
  const [status, setStatus] = useState<TrackerStatus>('loading')
  const callback = useRef(onFrame)
  useLayoutEffect(() => {
    callback.current = onFrame
  })

  useEffect(() => {
    let stream: MediaStream | null = null
    let raf = 0
    let stopped = false

    ;(async () => {
      try {
        setStatus('loading')
        const [landmarker, media] = await Promise.all([
          getLandmarker(),
          navigator.mediaDevices.getUserMedia({
            video: { facingMode: facing, width: { ideal: 640 }, height: { ideal: 480 } },
            audio: false,
          }),
        ])
        stream = media
        const v = video.current
        const c = canvas.current
        if (stopped || !v || !c) return
        v.srcObject = media
        await v.play()
        setStatus('ready')

        const ctx = c.getContext('2d')!
        const draw = new DrawingUtils(ctx)
        let last = -1
        let nextAt = 0
        const loop = () => {
          if (stopped) return
          const now = performance.now()
          // At most ~15 detections a second, fewer on slow devices, so the page stays responsive.
          if (v.readyState >= 2 && v.currentTime !== last && now >= nextAt) {
            last = v.currentTime
            if (c.width !== v.videoWidth) c.width = v.videoWidth
            if (c.height !== v.videoHeight) c.height = v.videoHeight
            const res = landmarker.detectForVideo(v, now)
            const took = performance.now() - now
            nextAt = now + Math.max(66, took * 2)
            ctx.clearRect(0, 0, c.width, c.height)
            const hand = res.landmarks[0]
            if (hand) {
              draw.drawConnectors(hand, HandLandmarker.HAND_CONNECTIONS, { color: '#22c55e', lineWidth: 4 })
              draw.drawLandmarks(hand, { color: '#f8fafc', lineWidth: 1, radius: 3 })
              callback.current({
                points: hand,
                handedness: res.handedness[0]?.[0]?.categoryName ?? 'Right',
                aspect: v.videoWidth / v.videoHeight,
              })
            } else {
              callback.current(null)
            }
          }
          raf = requestAnimationFrame(loop)
        }
        loop()
      } catch (e) {
        console.error(e)
        if (!stopped) setStatus('error')
      }
    })()

    return () => {
      stopped = true
      cancelAnimationFrame(raf)
      stream?.getTracks().forEach((t) => t.stop())
    }
  }, [facing, video, canvas])

  return status
}
