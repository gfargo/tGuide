import React from 'react'
import { Box, Text } from '@gfargo/tsoundkit/ink'

const WHITE = [0, 2, 4, 5, 7, 9, 11] as const
const CELL = 3

/**
How many octaves of the keyboard fit in `width` columns: two, one, or none.
*/
export const octavesIn = (width: number): number =>
  Math.min(2, Math.floor((width - 2) / (WHITE.length * CELL)))

export type KeyboardProps = {
  /**
  The pitch classes to light, 0 = C.
  */
  readonly lit: readonly number[]
  /**
  The one the chord is built on.
  */
  readonly root: number
  readonly nameOf: (note: number) => string
  /**
  Whether a note is in the key. One that isn't has no name on it.
  */
  readonly isIn: (note: number) => boolean
  readonly octaves: number
  readonly color: string | undefined
}

/**
A piano's keys with the notes of a chord lit and named, so that you can find
them on your own. Only its lowest root is lit in full: it goes in the left
hand or at the bottom.
*/
export default function Keyboard({
  lit,
  root,
  nameOf,
  isIn,
  octaves,
  color,
}: KeyboardProps) {
  const whites = Array.from({ length: octaves }, (_, octave) =>
    WHITE.map((note) => note + octave * 12)
  ).flat()
  // From its root up, each note of the chord once: the shape a hand plays.
  const shape = new Set(
    lit.map((note) => {
      const above = root + ((note - root + 12) % 12)
      return above < octaves * 12 ? above : above - 12
    })
  )
  const look = (note: number, text: string, plain: string) =>
    shape.has(note) ? (
      <Text inverse bold color={color}>
        {text}
      </Text>
    ) : (
      <Text dimColor>{plain}</Text>
    )

  return (
    <Box flexDirection="column">
      <Text>
        {'  '}
        {whites.map((white) => {
          const black = white + 1
          return (
            <Text key={white}>
              {WHITE.includes((black % 12) as 0)
                ? '  '
                : look(
                    black,
                    nameOf(black).padEnd(2),
                    isIn(black) ? nameOf(black).padEnd(2) : '▄▄'
                  )}{' '}
            </Text>
          )
        })}
      </Text>
      <Text>
        {whites.map((white) => (
          <Text key={white}>
            {look(
              white,
              ` ${nameOf(white)} `,
              isIn(white) ? ` ${nameOf(white)} ` : ' · '
            )}
          </Text>
        ))}
      </Text>
    </Box>
  )
}
