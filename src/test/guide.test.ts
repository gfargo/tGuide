import test from 'ava'
import { appTitle } from '@gfargo/tsoundkit/copies'
import { Guide } from '../guide.js'
import { makeGuide } from './helpers.js'

const names = (chords: ReadonlyArray<{ chord: { name: string } }>) =>
  chords.map(({ chord }) => chord.name)

test('a second copy is named as it names itself, and takes no chords as drums', (t) => {
  t.is(appTitle('tpiano-2'), 'tPiano 2')
  t.is(appTitle('tpiano'), 'tPiano')
  const { guide, jam } = makeGuide('C major')
  jam.activeApp = 'tpiano-2'
  t.is(guide.target, 'tPiano 2')
  jam.activeApp = 'tdrums-2'
  t.is(guide.target, undefined)
})

test('names the chord the apps make together', (t) => {
  const { guide, jam, pass } = makeGuide('D celtic')
  t.is(guide.current, undefined)
  jam.sound('tbass', 38)
  jam.sound('tpiano', 62, 65, 69)
  pass(0.5)
  t.is(guide.current?.chord.name, 'Dm')
  t.true(guide.current?.sounding)
  t.deepEqual(guide.sources, ['tBass', 'tPiano'])

  jam.sound('tbass')
  jam.sound('tpiano')
  pass(3)
  t.is(guide.current?.chord.name, 'Dm')
  t.false(guide.current?.sounding)
})

test('follows a change of chord within a beat or so', (t) => {
  const { guide, jam, pass } = makeGuide('C major')
  jam.sound('tpiano', 48, 60, 64, 67)
  pass(2)
  t.is(guide.current?.chord.name, 'C')
  jam.sound('tpiano', 53, 60, 65, 69)
  pass(0.9)
  t.is(guide.current?.chord.name, 'F')
})

test('hears a chord played one note at a time', (t) => {
  const { guide, jam, pass } = makeGuide('C major')
  for (const note of [57, 60, 64, 57, 60, 64]) {
    jam.sound('tsynth', note)
    pass(0.2)
  }

  t.is(guide.current?.chord.name, 'Am')
})

test('has every chord of the key in its place, and the best next', (t) => {
  const { guide, jam, pass } = makeGuide('D celtic')
  t.deepEqual(
    names(guide.chords.filter(({ place }) => place.row === 'plain')),
    ['Dm', 'F', 'Gsus4', 'Am', 'C']
  )
  t.is(guide.next[0]?.chord.name, 'Dm')
  t.is(guide.next[0]?.why, 'home')

  jam.sound('tpiano', 50, 57, 62, 65)
  pass(1)
  t.is(guide.chords[0]?.light, 'now')
  t.false(names(guide.next).includes('Dm'))
  // The rich row has no Gsus4 of its own, so its place stays empty.
  t.is(guide.at({ row: 'rich', column: 2 }), undefined)
})

test('plays a chord on the active app until its key is let go', (t) => {
  const { guide, jam } = makeGuide('C major')
  guide.play({ row: 'plain', column: 0 }, 99)
  t.is(jam.played.length, 1)
  t.deepEqual(
    [...new Set(jam.played[0]!.map((note) => note % 12))].toSorted(
      (a, b) => a - b
    ),
    [0, 4, 7]
  )
  t.is(jam.velocities[0], 99)
  t.is(guide.current?.chord.name, 'C')

  // A second key takes over, and the first one's release is not its end.
  guide.play({ row: 'plain', column: 3 })
  guide.release({ row: 'plain', column: 0 })
  t.is(guide.current?.chord.name, 'F')
  t.is(jam.played.length, 2)
  guide.release({ row: 'plain', column: 3 })
  t.deepEqual(jam.played.at(-1), [])
  t.is(guide.current?.chord.name, 'F')
})

test('holds a chord until the next, or the same key again', (t) => {
  const { guide, jam } = makeGuide('C major')
  const home = { row: 'plain', column: 0 } as const
  guide.toggleHold()
  guide.play(home)
  guide.release(home)
  t.is(jam.played.length, 1)
  guide.play(home)
  t.deepEqual(jam.played.at(-1), [])
  guide.play(home)
  guide.toggleHold()
  t.deepEqual(jam.played.at(-1), [])
})

test('says why a chord does not play', (t) => {
  const { guide, jam } = makeGuide('C major')
  jam.activeApp = 'tdrums'
  guide.play({ row: 'plain', column: 0 })
  t.regex(guide.messages.current()?.text ?? '', /tDrums can't play a chord/v)
  jam.activeApp = undefined
  guide.play({ row: 'plain', column: 0 })
  t.regex(guide.messages.current()?.text ?? '', /needs MIDI on and an app/v)
  t.deepEqual(jam.played, [])
  const alone = new Guide({ now: () => 0 })
  alone.play({ row: 'plain', column: 0 })
  t.notRegex(alone.messages.current()?.text ?? '', /MIDI/v)
})

test('guesses the key from what is played, and gives it to the jam', (t) => {
  const { guide, jam, key, pass } = makeGuide()
  guide.play({ row: 'plain', column: 0 })
  t.regex(guide.messages.current()?.text ?? '', /No key yet/v)
  for (const note of [50, 57, 60, 62, 64, 65, 67, 69, 72, 62, 57, 50]) {
    jam.sound('tpiano', note)
    pass(0.2)
  }

  t.is(guide.scale?.name, 'D celtic')
  t.true(guide.isGuess)
  t.true(guide.next.length > 0)

  guide.toggleKey()
  t.is(key.text, 'D celtic')
  t.false(guide.isGuess)
  guide.toggleKey()
  t.is(key.text, '')
  t.true(guide.isGuess)
})

test('without the key it had, it guesses from what was played in it', (t) => {
  const { guide, jam } = makeGuide('D celtic')
  for (const note of [50, 57, 60, 62, 64, 65, 67, 69, 72, 50]) {
    jam.sound('tpiano', note)
  }

  guide.toggleKey()
  t.is(guide.scale?.name, 'D celtic')
  t.true(guide.isGuess)
})

test('its own chords say nothing about the key', (t) => {
  const { guide, jam, pass } = makeGuide('C major')
  guide.toggleKey()
  t.is(guide.scale, undefined)
  jam.setKey('C major')
  guide.play({ row: 'plain', column: 0 })
  for (let time = 0; time < 10; time++) {
    jam.sound('tpiano', ...jam.played[0]!)
    pass(0.1)
    jam.sound('tpiano')
    pass(0.1)
  }

  jam.setKey('')
  t.is(guide.scale, undefined)
})

test('looks at a chord with the arrows until another is played', (t) => {
  const { guide } = makeGuide('C major')
  t.is(guide.picked?.chord.name, 'C')
  guide.look(1)
  t.is(guide.picked?.chord.name, 'Dm')
  guide.look('row')
  t.is(guide.picked?.chord.name, 'Dm7')
  guide.look(-1)
  guide.look(-1)
  t.is(guide.picked?.place.column, 6)
  guide.stopLooking()
  t.is(guide.goal?.chord.name, 'C')

  guide.look(1)
  guide.play({ row: 'plain', column: 4 })
  t.is(guide.picked?.chord.name, 'G')
  // The best next is still where Space goes.
  t.not(guide.goal?.chord.name, 'G')
})

test('writes the names of apps as they do', (t) => {
  t.is(appTitle('tpiano'), 'tPiano')
  t.is(appTitle('other'), 'other')
})
