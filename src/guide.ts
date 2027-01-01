import {
  chordsIn,
  chordTones,
  nextChords,
  soundingChord,
  voiceChord,
  type Chord,
  type NextChord,
} from '@gfargo/tsoundkit/harmony'
import { guessScales } from '@gfargo/tsoundkit/hear'
import { readCopyName } from '@gfargo/tsoundkit/copies'
import type { JamPort } from '@gfargo/tsoundkit/jam'
import { MessageBoard } from '@gfargo/tsoundkit/messages'
import {
  inScale,
  noteSpelling,
  playKey,
  type PlayKey,
  type Scale,
} from '@gfargo/tsoundkit/scales'
import { COLUMNS, lightOf, type Light, type Place } from './pads.js'

/**
What the guide needs of the link to the other apps.
*/
export type GuideJam = Pick<
  JamPort,
  'activeApp' | 'onNotes' | 'playNotes' | 'setKey'
>

export type GuideOptions = {
  /**
  Without it the guide hears nothing and plays nothing.
  */
  readonly jam?: GuideJam | undefined
  /**
  Seconds on a steady clock.
  */
  readonly now?: () => number
  /**
  The key what is played is kept to. Only for tests: it is `playKey`.
  */
  readonly key?: PlayKey
}

/**
How fast a note that ended is forgotten, in seconds until half of it is: long
enough to hear a chord played one note at a time, short enough to follow a
change within a beat or so.
*/
const HALF_LIFE = 0.5
/**
The most a note counts once it ended, and while it sounds, in seconds. A held
chord counts for more than the short notes of a tune over it.
*/
const MOST_ENDED = 0.3
const MOST_SOUNDING = 1
/**
With this many different notes sounding at once, they are the chord on their
own, whatever came before.
*/
const FULL_CHORD = 3
/**
A new lowest note under this one, the F# below middle C, is taken for the
bass going to another chord.
*/
const BASS_BELOW = 54
/**
After this long without a note, the next one starts a new chord.
*/
const FRESH_AFTER = 0.8
/**
How long a new chord has to be there before it counts, so that a passing note
doesn't make the screen flicker.
*/
const SETTLED = 0.15
/**
How many of the last notes played the key is guessed from.
*/
const MOST_PLAYED = 64
/**
How few it is guessed from.
*/
const LEAST_PLAYED = 8
/**
A key that has this much of what was played in it is a fair guess, and stays
the guess.
*/
const LEAST_FIT = 0.9

/**
How hard a chord played from the computer's keys is struck.
*/
const KEY_VELOCITY = 84

/**
The apps that make a chord of other notes than it has: tDrums plays drums.
*/
const NOT_CHORDS: ReadonlySet<string> = new Set(['tdrums'])

/**
An app's name as it is written, from the one it joins with.
*/
export const appName = (name: string): string => {
  const { app, number } = readCopyName(name)
  const title = /^t[a-z]/v.test(app)
    ? `t${app[1]!.toUpperCase()}${app.slice(2)}`
    : app
  return number === 1 ? title : `${title} ${number}`
}

/**
A chord in its place, with how well it follows what sounds now.
*/
export type PlacedChord = NextChord & {
  readonly place: Place
  readonly light: Light
}

export type Now = {
  readonly chord: Chord
  /**
  Whether it sounds now, or is the last that did.
  */
  readonly sounding: boolean
}

const samePlace = (a: Place | undefined, b: Place | undefined): boolean =>
  a !== undefined && a.row === b?.row && a.column === b.column

const isSame = (a: Chord | undefined, b: Chord | undefined): boolean =>
  a?.name === b?.name

/**
Hears which notes the other apps sound, names the chord they make, says which
chords go well after it, and plays one of those on the app being played.
*/
export class Guide {
  readonly messages = new MessageBoard()
  /**
  Whether a chord goes on after its key is let go, until the next one.
  */
  hold = false
  private readonly jam: GuideJam | undefined
  private readonly now: () => number
  private readonly key: PlayKey
  private readonly listeners = new Set<() => void>()
  private readonly stops: Array<(() => void) | undefined>
  /**
  The apps that sound, with their notes.
  */
  private readonly notes = new Map<
    string,
    { readonly app: string; readonly notes: readonly number[] }
  >()

  /**
  How much of each note there was lately.
  */
  private readonly amounts = new Map<number, number>()
  private readonly played: number[] = []
  private guessed: Scale | undefined
  private heard: Chord | undefined
  private coming: { chord: Chord; since: number } | undefined
  private tickedAt: number
  private soundedAt = -Infinity
  private playing:
    { place: Place; chord: Chord; notes: readonly number[] } | undefined

  private lastNotes: readonly number[] = []
  private placed: PlacedChord[] | undefined
  private pickedPlace: Place | undefined

  constructor({
    jam,
    now = () => performance.now() / 1000,
    key = playKey,
  }: GuideOptions = {}) {
    this.jam = jam
    this.now = now
    this.key = key
    this.tickedAt = now()
    this.stops = [
      jam?.onNotes?.(({ id, app, notes }) => {
        this.hear(id, app, notes)
      }),
      key.listen(() => {
        this.pickedPlace = undefined
        this.guessKey()
        this.changed()
      }),
    ]
  }

  /**
  The key the chords are from: the jam's, or without one the likeliest from
  what was played.
  */
  get scale(): Scale | undefined {
    return this.key.scale ?? this.guessed
  }

  /**
  Whether the key is only a guess.
  */
  get isGuess(): boolean {
    return this.key.scale === undefined && this.guessed !== undefined
  }

  /**
  The chord sounding now, or the last one. The chord you play counts at once.
  */
  get current(): Now | undefined {
    return this.playing === undefined
      ? this.heard && { chord: this.heard, sounding: this.isSounding }
      : { chord: this.playing.chord, sounding: true }
  }

  get isSounding(): boolean {
    return this.notes.size > 0
  }

  /**
  The apps whose notes sound now, by name.
  */
  get sources(): string[] {
    const names = new Set<string>()
    for (const { app } of this.notes.values()) {
      names.add(appName(app))
    }

    return [...names]
  }

  /**
  The app a chord plays on, by name. Undefined when none takes one.
  */
  get target(): string | undefined {
    const app = this.jam?.playNotes && this.jam.activeApp
    return app === undefined || NOT_CHORDS.has(readCopyName(app).app)
      ? undefined
      : appName(app)
  }

  /**
  Every chord of the key in its place, from the root up.
  */
  get chords(): readonly PlacedChord[] {
    this.placed ??= this.place()
    return this.placed
  }

  /**
  The chords that go well next, the best first, without the one sounding.
  Each note of the scale is there once, in its plain version.
  */
  get next(): PlacedChord[] {
    const now = this.current?.chord
    return this.chords
      .filter(
        ({ place, chord }) => place.row === 'plain' && !isSame(chord, now)
      )
      .toSorted((a, b) => b.strength - a.strength)
  }

  /**
  The chord looked at: the one picked with the arrows, or else the one you
  play, or else the best next.
  */
  get picked(): PlacedChord | undefined {
    return (
      this.at(this.pickedPlace) ?? this.at(this.playing?.place) ?? this.next[0]
    )
  }

  /**
  The chord to go to: the one picked with the arrows, or else the best next.
  */
  get goal(): PlacedChord | undefined {
    return this.at(this.pickedPlace) ?? this.next[0]
  }

  /**
  The chord in a place. Undefined for an empty one.
  */
  at(place: Place | undefined): PlacedChord | undefined {
    return this.chords.find((each) => samePlace(each.place, place))
  }

  /**
  The notes of a chord, by name, as its key spells them.
  */
  notesOf(chord: Chord): string[] {
    const spell = noteSpelling(this.scale)
    return chordTones(chord).map((note) => spell(note))
  }

  /**
  Look at the next chord in the row, or the one in the other row.
  */
  look(step: -1 | 1 | 'row'): void {
    const from = this.picked?.place
    if (from === undefined) {
      return
    }

    const places = this.chords.map(({ place }) => place)
    if (step === 'row') {
      const other = {
        row: from.row === 'plain' ? 'rich' : 'plain',
        column: from.column,
      } as const
      if (places.some((place) => samePlace(place, other))) {
        this.pickedPlace = other
      }
    } else {
      const row = places.filter((place) => place.row === from.row)
      const index = row.findIndex((place) => samePlace(place, from))
      this.pickedPlace = row[(index + step + row.length) % row.length]
    }

    this.changed()
  }

  /**
  Go back to showing the best next chord.
  */
  stopLooking(): void {
    if (this.pickedPlace === undefined) {
      return
    }

    this.pickedPlace = undefined
    this.changed()
  }

  /**
  Play the chord in a place, on the app being played. With `hold`, the same
  one again lets go of it.
  */
  play(place: Place, velocity = KEY_VELOCITY): void {
    const found = this.at(place)
    if (found === undefined) {
      if (this.scale === undefined) {
        this.say('No key yet: play a few notes, or start with --key "D minor"')
      }

      return
    }

    if (this.hold && samePlace(this.playing?.place, place)) {
      this.silence()
      return
    }

    if (this.target === undefined) {
      this.say(this.whyNot())
      return
    }

    const notes = voiceChord(found.chord, this.lastNotes)
    this.jam?.playNotes?.(notes, velocity)
    this.playing = { place, chord: found.chord, notes }
    if (!samePlace(place, this.pickedPlace)) {
      this.pickedPlace = undefined
    }

    this.lastNotes = notes
    this.changed()
  }

  /**
  The key or pad of a place was let go.
  */
  release(place: Place): void {
    if (!this.hold && samePlace(this.playing?.place, place)) {
      this.silence()
    }
  }

  /**
  Let go of the chord played from here. Returns whether there was one.
  */
  silence(): boolean {
    if (this.playing === undefined) {
      return false
    }

    this.jam?.playNotes?.([])
    // What was played is what the ear goes on from.
    this.heard = this.playing.chord
    this.coming = undefined
    this.playing = undefined
    this.changed()
    return true
  }

  toggleHold(): void {
    this.hold = !this.hold
    if (!this.hold) {
      this.silence()
    }

    this.say(
      this.hold
        ? 'Hold on: a chord goes on until the next, or the same key again'
        : 'Hold off: a chord ends as you let go'
    )
  }

  /**
  Put the jam in the key it seems to be in, or take the key off again.
  */
  toggleKey(): void {
    const { guessed } = this
    const text = this.key.scale === undefined ? guessed?.name : ''
    if (text === undefined) {
      this.say('No key heard yet: play a few notes in any app')
      return
    }

    if (this.jam?.setKey === undefined) {
      this.key.set(text)
    } else {
      this.jam.setKey(text)
    }

    this.say(
      text === ''
        ? 'Every note plays again in every app'
        : `The jam plays in ${text}. G takes the key off again`
    )
  }

  /**
  Time went by: weigh what sounds. Called many times a second.
  */
  tick(): void {
    const time = this.now()
    const passed = Math.min(0.5, Math.max(0, time - this.tickedAt))
    this.tickedAt = time
    const sounding = this.soundingNotes()
    if (sounding.size === 0) {
      return
    }

    if (time - this.soundedAt > FRESH_AFTER) {
      this.amounts.clear()
    }

    this.soundedAt = time
    const left = 0.5 ** (passed / HALF_LIFE)
    for (const [note, amount] of this.amounts) {
      if (sounding.has(note)) {
        continue
      }

      const rest = Math.min(MOST_ENDED, amount) * left
      if (rest < 0.005) {
        this.amounts.delete(note)
      } else {
        this.amounts.set(note, rest)
      }
    }

    for (const note of sounding) {
      this.amounts.set(
        note,
        Math.min(MOST_SOUNDING, (this.amounts.get(note) ?? 0) + passed)
      )
    }

    this.settle(this.nameChord(sounding), time)
  }

  say(text: string): void {
    this.messages.notice(text)
  }

  listen(listener: () => void): () => void {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  /**
  Something it shows changed.
  */
  changed(): void {
    this.placed = undefined
    for (const listener of this.listeners) {
      listener()
    }
  }

  close(): void {
    this.silence()
    for (const stop of this.stops) {
      stop?.()
    }

    this.listeners.clear()
  }

  private hear(id: string, app: string, notes: readonly number[]): void {
    const before = this.notes.get(id)?.notes ?? []
    this.tick()
    if (notes.length === 0) {
      this.notes.delete(id)
    } else {
      this.notes.set(id, { app, notes })
    }

    // The chords played from here say nothing about the key.
    const own = new Set(this.playing?.notes)
    const struck = notes.filter(
      (note) => !before.includes(note) && !own.has(note)
    )
    if (struck.length > 0) {
      this.forgetBefore(struck)
      this.played.push(...struck)
      this.played.splice(0, this.played.length - MOST_PLAYED)
      this.guessKey()
    }

    this.changed()
  }

  private soundingNotes(): Set<number> {
    const sounding = new Set<number>()
    for (const { notes } of this.notes.values()) {
      for (const note of notes) {
        sounding.add(note)
      }
    }

    return sounding
  }

  /**
  Forget the notes that ended when the bass goes to another note than the
  chord's root.
  */
  private forgetBefore(struck: readonly number[]): void {
    const low = Math.min(...struck)
    const sounding = this.soundingNotes()
    if (
      low >= BASS_BELOW ||
      low > Math.min(...sounding) ||
      this.heard?.root === low % 12
    ) {
      return
    }

    for (const note of this.amounts.keys()) {
      if (!sounding.has(note)) {
        this.amounts.delete(note)
      }
    }
  }

  /**
  Guess the key again, once the last guess no longer fits: chords that move
  about under your fingers are no use.
  */
  private guessKey(): void {
    const { played, guessed } = this
    const fits = (scale: Scale) =>
      played.filter((note) => inScale(note, scale)).length / played.length
    if (
      this.key.scale !== undefined ||
      played.length < LEAST_PLAYED ||
      (guessed !== undefined && fits(guessed) >= LEAST_FIT)
    ) {
      return
    }

    const best = guessScales(played, 1)[0]
    if (best === undefined || best.fit < LEAST_FIT) {
      return
    }

    this.guessed = best.scale
    this.pickedPlace = undefined
  }

  /**
  The chord of what sounds: of those notes alone when there are enough, and
  else with the ones just before.
  */
  private nameChord(sounding: ReadonlySet<number>): Chord | undefined {
    const classes = new Set([...sounding].map((note) => note % 12))
    if (classes.size >= FULL_CHORD) {
      const own = new Map(
        [...sounding].map((note) => [note, this.amounts.get(note) ?? 0])
      )
      const chord = soundingChord(own, this.scale)
      if (chord !== undefined) {
        return chord
      }
    }

    return soundingChord(this.amounts, this.scale)
  }

  private settle(chord: Chord | undefined, time: number): void {
    if (chord === undefined || isSame(chord, this.heard)) {
      this.coming = undefined
      return
    }

    if (this.coming === undefined || !isSame(this.coming.chord, chord)) {
      this.coming = { chord, since: time }
      return
    }

    if (time - this.coming.since < SETTLED) {
      return
    }

    this.heard = chord
    this.coming = undefined
    this.changed()
  }

  private place(): PlacedChord[] {
    const { scale } = this
    if (scale === undefined) {
      return []
    }

    const from = this.current?.chord
    const rows = chordsIn(scale).slice(0, COLUMNS)
    return (['plain', 'rich'] as const).flatMap((row) => {
      const chords = rows.map((each) => each[row])
      const strengths = nextChords(
        from,
        scale,
        chords.filter((chord) => chord !== undefined)
      )
      const placed: PlacedChord[] = []
      for (const [column, chord] of chords.entries()) {
        const next = strengths.find((each) => isSame(each.chord, chord))
        if (next !== undefined) {
          placed.push({
            ...next,
            place: { row, column },
            light: isSame(from, chord) ? 'now' : lightOf(next.strength),
          })
        }
      }

      return placed
    })
  }

  private whyNot(): string {
    const app = this.jam?.activeApp
    return app !== undefined && NOT_CHORDS.has(readCopyName(app).app)
      ? `${appName(app)} can't play a chord: go to another app first`
      : 'No app here takes chords: start the jam with tmusic, such as tmusic piano bass guide'
  }
}
