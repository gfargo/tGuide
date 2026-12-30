import { chordsIn, type Chord } from '@gfargo/tsoundkit/harmony'
import { noteSpelling, scaleNotes, type Scale } from '@gfargo/tsoundkit/scales'

/**
What `tguide chords` prints: every chord of a key, with its notes.
*/
export const chordsText = (scale: Scale): string => {
  const spell = noteSpelling(scale)
  const line = ({ name, root, steps }: Chord) =>
    `${name.padEnd(9)}${steps.map((step) => spell(root + step)).join(' ')}`
  return [
    `${scale.name}: ${scaleNotes(scale).join(' ')}`,
    '',
    ...chordsIn(scale).map(({ plain, rich }) =>
      `  ${line(plain).padEnd(22)}${rich === undefined ? '' : line(rich)}`.trimEnd()
    ),
  ].join('\n')
}
