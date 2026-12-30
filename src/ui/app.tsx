import { useApp, useInput, useWindowSize } from 'ink'
import React, {
  useEffect,
  useMemo,
  useReducer,
  useState,
  useSyncExternalStore,
} from 'react'
import { syncNote, useHelp } from '@gfargo/tsoundkit/app-help'
import { chordTones } from '@gfargo/tsoundkit/harmony'
import {
  headerParts as sharedHeaderParts,
  type HeaderPart,
} from '@gfargo/tsoundkit/header'
import {
  Box,
  HeaderLine,
  helpFooterText,
  HelpScreen,
  MessageLine,
  Text,
  useMessages,
} from '@gfargo/tsoundkit/ink'
import { actionKeyLabel } from '@gfargo/tsoundkit/keymap'
import { midiPart, type MidiInput } from '@gfargo/tsoundkit/midi-input'
import { inScale, keyPart, noteSpelling } from '@gfargo/tsoundkit/scales'
import { CannotSuspendError, suspendToShell } from '@gfargo/tsoundkit/terminal'
import { cellWidth, truncateCells } from '@gfargo/tsoundkit/text'
import { isTooSmall, TooSmallScreen } from '@gfargo/tsoundkit/too-small'
import type { Guide, PlacedChord } from '../guide.js'
import { KEYS } from '../keys.js'
import { placeOfPad } from '../pads.js'
import { Controls } from './controls.js'
import { HELP, helpNotesText, helpSections } from './help.js'
import Keyboard, { octavesIn } from './keyboard.js'
import { COLORS, lightColor } from './theme.js'

/**
The smallest window the layout fits in.
*/
export const MIN_COLUMNS = 40
export const MIN_ROWS = 14
const MINIMUM = { columns: MIN_COLUMNS, rows: MIN_ROWS }

type MidiSource = Pick<MidiInput, 'listen' | 'devices'>

export type AppProps = {
  readonly guide: Guide
  /**
  How tGuide is linked to the other apps, in the most words that fit.
  */
  readonly syncText?: (room: number) => string
  /**
  The controllers whose pads play the chords.
  */
  readonly midi?: MidiSource
}

const useGuide = (guide: Guide): void => {
  const [, redraw] = useReducer((version: number) => version + 1, 0)
  useEffect(
    () =>
      guide.listen(() => {
        redraw()
      }),
    [guide]
  )
}

/**
Plays chords from the pads, and says when a controller comes or goes. Returns
the names of those there now.
*/
const useMidi = (
  guide: Guide,
  midi: MidiSource | undefined
): readonly string[] => {
  const [devices, setDevices] = useState(() => midi?.devices ?? [])
  useEffect(
    () =>
      midi?.listen({
        event(event) {
          if (event.type !== 'noteOn' && event.type !== 'noteOff') {
            return
          }

          const place = placeOfPad(event.note, event.device)
          if (place === undefined) {
            return
          }

          if (event.type === 'noteOn') {
            guide.play(place, event.velocity)
          } else {
            guide.release(place)
          }
        },
        devices({ connected, gone }) {
          setDevices([...midi.devices])
          guide.messages.resolve('midi')
          guide.say(
            [
              connected.length > 0 && `${connected.join(', ')} connected`,
              gone.length > 0 && `${gone.join(', ')} unplugged`,
            ]
              .filter((text) => text !== false)
              .join('; ')
          )
        },
        problem(text) {
          guide.messages.problem(text, { id: 'midi' })
        },
      }),
    [guide, midi]
  )
  return devices
}

export default function App({ guide, syncText, midi }: AppProps) {
  useGuide(guide)
  const message = useMessages(guide.messages)
  const devices = useMidi(guide, midi)
  const { exit, suspendTerminal } = useApp()
  const controls = useMemo(
    () =>
      new Controls({
        guide,
        onQuit() {
          exit()
        },
        onSuspend() {
          suspendToShell(suspendTerminal).catch((error: unknown) => {
            guide.say(
              error instanceof CannotSuspendError
                ? `${error.message}: this terminal has no job control`
                : `Couldn't suspend: ${error instanceof Error ? error.message : String(error)}`
            )
          })
        },
      }),
    // What they do only matters at start.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [guide]
  )
  const { showHelp, keyRelease } = useSyncExternalStore(
    controls.subscribe,
    controls.getState
  )
  const { columns, rows } = useWindowSize()
  useEffect(
    () => () => {
      controls.dispose()
    },
    [controls]
  )

  const width = columns > 0 ? columns : 80
  const height = rows > 0 ? rows : 24
  const tooSmall = isTooSmall({ columns: width, rows: height }, MINIMUM)
  const inner = width - 2
  const sections = useMemo(() => helpSections(), [])
  const notes = useMemo(() => helpNotesText(devices), [devices])
  const syncLine = syncText?.(inner)
  const help = useHelp({
    ...HELP,
    open: showHelp && !tooSmall,
    sections,
    width: inner,
    height: height - 3,
    problems: guide.messages.recall(),
    notes,
    sync: syncLine === undefined ? undefined : syncNote(syncLine),
    keyRelease,
    keys: KEYS,
  })

  useInput((input, key) => {
    if (!help.onKey(key)) {
      controls.handleInput(input, key, { tooSmall })
    }
  })

  if (tooSmall) {
    return (
      <TooSmallScreen
        app="tGuide"
        columns={width}
        rows={height}
        minimum={MINIMUM}
        keys={KEYS}
      />
    )
  }

  return (
    <Box flexDirection="column" paddingX={1} height={height}>
      <Box flexShrink={0}>
        <HeaderLine
          parts={headerParts(guide, {
            sync: syncText?.(Math.max(12, inner / 3)),
            midi: devices,
          })}
          width={inner}
        />
      </Box>
      <Box flexDirection="column" flexGrow={1} overflow="hidden">
        {showHelp ? (
          <HelpScreen {...help.props} />
        ) : (
          <Chords guide={guide} width={inner} height={height - 3} />
        )}
      </Box>
      <Box flexDirection="column" flexShrink={0}>
        <MessageLine message={message} width={inner} />
        <Text dimColor wrap="truncate-end">
          {showHelp
            ? helpFooterText(help.pages, inner, KEYS)
            : footerText(inner)}
        </Text>
      </Box>
    </Box>
  )
}

export const headerParts = (
  guide: Guide,
  { sync, midi = [] }: { sync?: string; midi?: readonly string[] } = {}
): HeaderPart[] =>
  sharedHeaderParts([
    { text: 'tGuide', bold: true, color: COLORS.brand, drop: 0 },
    keyPart() ??
      (guide.isGuess && {
        text: `sounds like ${guide.scale!.name}`,
        short: `${guide.scale!.name}?`,
        color: 'wait',
      }),
    guide.target !== undefined && {
      text: `plays on ${guide.target}`,
      short: `on ${guide.target}`,
      drop: 3,
    },
    guide.hold && { text: 'hold', bold: true, color: 'accent' },
    sync !== undefined && { text: sync, dim: true, drop: 1 },
    midiPart(midi),
  ])

export const footerText = (width: number): string => {
  const helpKey = actionKeyLabel(KEYS, 'help', { first: true })
  const space = actionKeyLabel(KEYS, 'playStop', { first: true })
  const choices = [
    `1–8 play  Shift+1–8 richer  ←→↑↓ look  ${space} play it  H hold  G key  ${helpKey} help`,
    `1–8 play  Shift richer  ←→↑↓ look  H hold  G key  ${helpKey} help`,
    `1–8 play  ←→ look  H hold  ${helpKey} help`,
  ]
  return choices.find((text) => cellWidth(text) <= width) ?? choices.at(-1)!
}

/**
The chord sounding now, every chord of the key where its pad is, the best to
go to, and where to find the notes of one.
*/
function Chords({
  guide,
  width,
  height,
}: {
  readonly guide: Guide
  readonly width: number
  readonly height: number
}) {
  const { picked, scale } = guide
  if (scale === undefined || picked === undefined) {
    return (
      <Box flexDirection="column" marginTop={1}>
        <NowLine guide={guide} />
        <Box marginTop={1} flexDirection="column">
          <Text>
            Play a few notes in any app and the chords that go with them show
            here.
          </Text>
          <Text dimColor>
            {`Know the key already? Start with --key, as in tguide --key "D celtic".`}
          </Text>
        </Box>
      </Box>
    )
  }

  const octaves = octavesIn(width)
  const pickedNotes = guide.notesOf(picked.chord).join(' ')
  // Now, the two rows, the keyboard and its title, then what is left for the
  // list, with blank lines between when they fit.
  const needed = 1 + 2 + 3
  const roomy = height - needed >= 7
  const gap = roomy ? 1 : 0
  const best = guide.next.slice(
    0,
    Math.max(1, Math.min(4, height - needed - gap * 4))
  )
  return (
    <Box flexDirection="column">
      <Box marginTop={gap}>
        <NowLine guide={guide} />
      </Box>
      <Box marginTop={gap} flexDirection="column">
        <Row guide={guide} row="plain" picked={picked} width={width} />
        <Row guide={guide} row="rich" picked={picked} width={width} />
      </Box>
      <Box marginTop={gap} flexDirection="column">
        {best.map((each, index) => (
          <NextLine
            key={each.chord.name}
            guide={guide}
            next={each}
            label={index === 0 ? 'Next ' : ' '.repeat(5)}
          />
        ))}
      </Box>
      <Box marginTop={gap} flexDirection="column">
        <Text wrap="truncate-end">
          <Text bold color={lightColor(picked.light)}>
            {picked.chord.name}
          </Text>
          <Text dimColor>{` on the keys: ${pickedNotes}`}</Text>
        </Text>
        <Keyboard
          lit={chordTones(picked.chord)}
          root={picked.chord.root}
          nameOf={noteSpelling(scale)}
          isIn={(note) => inScale(note, scale)}
          octaves={octaves}
          color={lightColor(picked.light)}
        />
      </Box>
    </Box>
  )
}

function NowLine({ guide }: { readonly guide: Guide }) {
  const { current, sources } = guide
  if (current === undefined) {
    return (
      <Text>
        {'Now  '}
        <Text dimColor>
          {guide.isSounding ? 'no chord yet' : 'nothing sounds'}
        </Text>
      </Text>
    )
  }

  const { chord, sounding } = current
  return (
    <Text wrap="truncate-end">
      {sounding ? 'Now  ' : 'Last '}
      <Text bold inverse={sounding} color={COLORS.now}>
        {` ${chord.name} `}
      </Text>
      {`  ${guide.notesOf(chord).join(' ')}`}
      {sounding && sources.length > 0 ? (
        <Text dimColor>{`  from ${sources.join(', ')}`}</Text>
      ) : null}
    </Text>
  )
}

/**
How wide the words before the rows are.
*/
const LABEL = 5

/**
A row of chords, each in the column of its number key and its pad.
*/
function Row({
  guide,
  row,
  picked,
  width,
}: {
  readonly guide: Guide
  readonly row: 'plain' | 'rich'
  readonly picked: PlacedChord
  readonly width: number
}) {
  const columns = Math.max(...guide.chords.map(({ place }) => place.column)) + 1
  const cell = Math.min(11, Math.floor((width - LABEL) / columns))
  const names = Array.from({ length: columns }, (_, column) =>
    guide.chords.find(
      ({ place }) => place.row === row && place.column === column
    )
  )
  // The number is left out where the names need the room.
  const withNumbers = cell >= 8
  return (
    <Text wrap="truncate-end">
      <Text dimColor>
        {(row === 'plain' ? `1–${columns}` : '⇧').padEnd(LABEL)}
      </Text>
      {names.map((each, column) => {
        if (each === undefined) {
          return <Text key={column}>{' '.repeat(cell)}</Text>
        }

        const lead = withNumbers
          ? row === 'plain'
            ? `${column + 1} `
            : '  '
          : ''

        const name = truncateCells(each.chord.name, cell - 1 - lead.length)
        const rest = cell - lead.length - cellWidth(name)
        const isPicked = each === picked
        return (
          <Text key={column}>
            <Text dimColor>{lead}</Text>
            <Text
              bold={each.light !== 'fair'}
              inverse={each.light === 'now'}
              underline={isPicked}
              color={lightColor(each.light)}
            >
              {name}
            </Text>
            {' '.repeat(rest)}
          </Text>
        )
      })}
    </Text>
  )
}

function NextLine({
  guide,
  next: { chord, why, light },
  label,
}: {
  readonly guide: Guide
  readonly next: PlacedChord
  readonly label: string
}) {
  return (
    <Text wrap="truncate-end">
      {label}
      <Text bold={light !== 'fair'} color={lightColor(light)}>
        {` ${chord.name}`.padEnd(8)}
      </Text>
      {guide.notesOf(chord).join(' ').padEnd(10)}
      <Text dimColor>{why}</Text>
    </Text>
  )
}
