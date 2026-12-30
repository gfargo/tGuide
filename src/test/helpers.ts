import type { JamNotes } from '@gfargo/tsoundkit/jam'
import { PlayKey } from '@gfargo/tsoundkit/scales'
import { Guide, type GuideJam } from '../guide.js'

/**
A jam that keeps what it is told, with apps a test plays.
*/
export class FakeJam {
  activeApp: string | undefined = 'tpiano'
  readonly played: Array<readonly number[]> = []
  readonly velocities: Array<number | undefined> = []
  private listener: ((heard: JamNotes) => void) | undefined

  constructor(private readonly key: PlayKey) {}

  setKey(text: string): boolean {
    return this.key.set(text)
  }

  onNotes(listener: (heard: JamNotes) => void): () => void {
    this.listener = listener
    return () => {
      this.listener = undefined
    }
  }

  playNotes(notes: readonly number[], velocity?: number): void {
    this.played.push(notes)
    this.velocities.push(velocity)
  }

  sound(app: string, ...notes: number[]): void {
    this.listener?.({ id: app, app, notes })
  }
}

export const makeGuide = (key = '') => {
  const playKey = new PlayKey(key)
  const jam = new FakeJam(playKey)
  let time = 0
  const guide = new Guide({
    jam: jam satisfies GuideJam,
    now: () => time,
    key: playKey,
  })
  return {
    guide,
    jam,
    key: playKey,
    /**
    Let time go by, as the app does.
    */
    pass(seconds: number) {
      const until = time + seconds
      while (time < until - 1e-9) {
        time = Math.min(until, time + 0.05)
        guide.tick()
      }
    },
  }
}
