import { classify, type Sample } from './classifier'
import { Dwell } from './dwell'
import type { SignDef } from './vocab'

export type Overlay = { label: string; progress: number; tone: 'idle' | 'sign' | 'done' }

export type FrameContext = {
  mode: 'chat' | 'teach'
  signs: SignDef[]
  samples: Sample[]
  /** Teach mode: the sign being recorded, or null when not recording. */
  recording: string | null
  /** Teach mode: the selected sign, shown on the overlay. */
  selected: string | null
  text: { noHand: string; noSamples: string; unknown: string }
}

export type FrameResult = { overlay: Overlay; accepted?: SignDef; sample?: Sample }

/** Minimum time between two recorded samples, so a 3 s take gives a few dozen varied poses. */
export const SAMPLE_EVERY_MS = 80

/**
 * Everything that happens on one camera frame, without React: recording samples in teach
 * mode, and recognising + confirming signs in conversation mode.
 */
export class SignSession {
  private dwell = new Dwell()
  private lastSample = -Infinity

  step(features: number[] | null, now: number, ctx: FrameContext): FrameResult {
    if (!features) {
      this.dwell.update(null, now)
      return { overlay: { label: ctx.text.noHand, progress: 0, tone: 'idle' } }
    }

    if (ctx.mode === 'teach') {
      const overlay: Overlay = { label: ctx.selected ?? '', progress: 0, tone: 'idle' }
      if (ctx.recording && now - this.lastSample >= SAMPLE_EVERY_MS) {
        this.lastSample = now
        return { overlay, sample: { gloss: ctx.recording, f: features } }
      }
      return { overlay }
    }

    if (ctx.samples.length === 0) {
      return { overlay: { label: ctx.text.noSamples, progress: 0, tone: 'idle' } }
    }
    const pred = classify(features, ctx.samples)
    const st = this.dwell.update(pred, now)
    const gloss = st.accepted ?? st.candidate ?? pred?.gloss
    const sign = ctx.signs.find((s) => s.gloss === gloss)
    return {
      overlay: {
        label: sign ? `${sign.ar} · ${sign.fr}` : ctx.text.unknown,
        progress: st.progress,
        tone: st.progress >= 1 ? 'done' : sign ? 'sign' : 'idle',
      },
      accepted: st.accepted && sign ? sign : undefined,
    }
  }

  /** Forget the current hold (e.g. when switching tabs). */
  reset() {
    this.dwell.reset()
  }
}
