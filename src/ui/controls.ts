import { KeyTracker, type InputMode } from '@gfargo/tsoundkit/key-tracker'
import { normalizeKey, splitKeys, type KeyPress } from '@gfargo/tsoundkit/keys'
import { tooSmallAllows } from '@gfargo/tsoundkit/too-small'
import type { SharedAction } from '@gfargo/tsoundkit/keymap'
import type { Key } from 'ink'
import type { Guide } from '../guide.js'
import { KEYS, sharedAction } from '../keys.js'
import { COLUMNS, type Place } from '../pads.js'

export type ControlsState = {
  readonly showHelp: boolean
  readonly keyRelease: InputMode
}

export type ControlsOptions = {
  readonly guide: Guide
  readonly onQuit?: () => void
  readonly onSuspend?: () => void
}

/**
What Space is called where a held key is kept track of.
*/
const GOAL = 'goal'

const isChordKey = (char: string): boolean =>
  /^[1-9]$/v.test(char) && Number(char) <= COLUMNS

/**
Turns key presses into what tGuide does. The keys that play a chord go through
a key tracker, so a held key holds its chord where the terminal reports key
releases, and is estimated where it doesn't.
*/
export class Controls {
  private state: ControlsState
  private readonly listeners = new Set<() => void>()
  private readonly tracker: KeyTracker
  /**
  The chord each key was pressed for.
  */
  private readonly places = new Map<string, Place>()

  constructor(private readonly options: ControlsOptions) {
    const { places } = this
    const { guide } = options
    this.tracker = new KeyTracker({
      onDown(key) {
        const place = places.get(key)
        if (place !== undefined) {
          guide.play(place)
        }
      },
      onUp(key) {
        const place = places.get(key)
        if (place !== undefined) {
          guide.release(place)
        }
      },
    })
    this.state = { showHelp: false, keyRelease: this.tracker.mode }
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  getState = (): ControlsState => this.state

  dispose(): void {
    this.tracker.releaseAll()
    this.tracker.dispose()
    this.listeners.clear()
  }

  /**
  Ink's `useInput` arguments. Keys that reached the app in one read are taken
  one at a time.
  */
  handleInput(
    input: string,
    key: Key,
    { tooSmall = false }: { tooSmall?: boolean } = {}
  ): void {
    for (const [each, flags] of splitKeys(input, key)) {
      if (!tooSmall || tooSmallAllows(each, flags, KEYS)) {
        this.handle(normalizeKey(each, flags))
      }
    }
  }

  /**
  One key press, repeat or release.
  */
  handle(press: KeyPress): void {
    const shared = sharedAction(press)
    if (
      this.chordKey(press, shared) ||
      press.type === 'release' ||
      press.type === 'repeat'
    ) {
      return
    }

    if (press.type === undefined) {
      this.tracker.noteLegacyInput()
      this.syncMode()
    }

    if (shared !== undefined) {
      this.shared(shared)
      return
    }

    if (!this.state.showHelp && !press.ctrl && !press.meta) {
      this.appKey(press)
    }
  }

  /**
  A key that plays a chord. Its release always gets through, so that a chord
  held as the help opens still ends.
  */
  private chordKey(press: KeyPress, shared: SharedAction | undefined): boolean {
    const isGoal = shared === 'playStop'
    const isNumber =
      !press.ctrl &&
      !press.meta &&
      press.name === undefined &&
      isChordKey(press.char)
    if (!isGoal && !isNumber) {
      return false
    }

    const key = isGoal ? GOAL : press.char
    if (press.type !== 'release') {
      if (this.state.showHelp) {
        return true
      }

      if (!this.tracker.isHeld(key)) {
        this.places.set(key, this.placeFor(press, isGoal))
      }
    }

    this.tracker.handle(key, press.type)
    this.syncMode()
    return true
  }

  /**
  The first place when there is no chord to go to: the guide says why.
  */
  private placeFor({ char, shift }: KeyPress, isGoal: boolean): Place {
    return isGoal
      ? (this.options.guide.goal?.place ?? { row: 'plain', column: 0 })
      : { row: shift ? 'rich' : 'plain', column: Number(char) - 1 }
  }

  private shared(action: string): void {
    const { guide, onQuit, onSuspend } = this.options
    switch (action) {
      case 'help': {
        this.set({ showHelp: !this.state.showHelp })
        break
      }

      case 'suspend': {
        onSuspend?.()
        break
      }

      case 'quit': {
        onQuit?.()
        break
      }

      case 'silence': {
        if (this.state.showHelp) {
          this.set({ showHelp: false })
        } else if (!guide.silence() && !guide.messages.dismiss()) {
          guide.stopLooking()
        }

        break
      }

      // The other shared keys are for a loop, which tGuide doesn't have.
      default:
    }
  }

  private appKey({ name, char }: KeyPress): void {
    const { guide } = this.options
    if (name === 'left' || name === 'right') {
      guide.look(name === 'left' ? -1 : 1)
    } else if (name === 'up' || name === 'down') {
      guide.look('row')
    } else if (char === 'h') {
      guide.toggleHold()
    } else if (char === 'g') {
      guide.toggleKey()
    }
  }

  private syncMode(): void {
    if (this.tracker.mode !== this.state.keyRelease) {
      this.set({ keyRelease: this.tracker.mode })
    }
  }

  private set(change: Partial<ControlsState>): void {
    this.state = { ...this.state, ...change }
    for (const listener of this.listeners) {
      listener()
    }
  }
}
