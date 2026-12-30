import type { MidiShow, PadColor } from '@gfargo/tsoundkit/midi-input'

/**
A chord's place: the plain chords are in one row and their richer versions in
the other, both in the order of the scale.
*/
export type Place = {
  readonly row: 'plain' | 'rich'
  /**
  From 0.
  */
  readonly column: number
}

export const COLUMNS = 8

/**
The note of the first pad, on nearly every controller.
*/
const FIRST_PAD = 36

/**
A Launchkey has two rows of eight, which send their notes in blocks of four:
the upper row is the plain chords, as it is under the screen.
*/
const LAUNCHKEY: ReadonlyMap<number, Place> = new Map(
  Array.from({ length: COLUMNS * 2 }, (_, index): [number, Place] => {
    const block = Math.floor(index / 4)
    return [
      FIRST_PAD + index,
      {
        row: block % 2 === 1 ? 'plain' : 'rich',
        column: (index % 4) + (block < 2 ? 0 : 4),
      },
    ]
  })
)

/**
Most others have rows of four, from the lower left: the plain chords are the
first eight pads and the richer ones the next.
*/
const BY_NUMBER: ReadonlyMap<number, Place> = new Map(
  Array.from({ length: COLUMNS * 2 }, (_, index): [number, Place] => [
    FIRST_PAD + index,
    {
      row: index < COLUMNS ? 'plain' : 'rich',
      column: index % COLUMNS,
    },
  ])
)

/**
Which chord a pad plays, by the note it sends. Undefined for a pad past the
last one used.
*/
export const placeOfPad = (note: number, device: string): Place | undefined =>
  (/launchkey/iv.test(device) ? LAUNCHKEY : BY_NUMBER).get(note)

/**
How a chord's place looks, on the screen and on the pads.
*/
export type Light = 'now' | 'best' | 'good' | 'fair'

/**
How well a chord follows the one sounding, from its strength, 0 to 1.
*/
export const lightOf = (strength: number): Light =>
  strength >= 0.75 ? 'best' : strength >= 0.45 ? 'good' : 'fair'

const PAD_COLORS: Readonly<Record<Light, PadColor>> = {
  now: 'white',
  best: 'green',
  good: 'blue',
  fair: 'gray',
}

/**
The colors of a controller's pads. Only a Launchkey's can be lit, so they are
at its places.
*/
export const padColors = (
  lightAt: (place: Place) => Light | undefined
): NonNullable<MidiShow['pads']> => {
  const colors = new Map<number, PadColor>()
  for (const [note, place] of LAUNCHKEY) {
    const light = lightAt(place)
    if (light !== undefined) {
      colors.set(note, PAD_COLORS[light])
    }
  }

  return colors
}
