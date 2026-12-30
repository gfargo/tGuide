import path from 'node:path'
import test from 'ava'
import { runCli } from '@gfargo/tsoundkit/testing'

const run = (...words: string[]) =>
  runCli(path.join(import.meta.dirname, '../bin.js'), words)

test('prints the chords of a key', (t) => {
  const { stdout, code } = run('chords', 'D', 'celtic')
  t.is(code, 0)
  t.regex(stdout, /D celtic: D E F G A C/v)
  t.regex(stdout, /Dm\s+D F A\s+Dm7\s+D F A C/v)
})

test('says what is wrong with a key', (t) => {
  const { stderr, code } = run('chords', 'H')
  t.is(code, 1)
  t.regex(stderr, /"H" isn't a key tGuide knows/v)
  t.is(run('chords').code, 1)
  t.is(run('--key', 'nonsense').code, 1)
})

test('the help says what it listens to, for tmusic', (t) => {
  const { stdout } = run('--help')
  t.regex(stdout, /auto:pads/v)
  t.regex(stdout, /Shift\+1 to 8/v)
})

test('takes the flags for sound that tmusic gives every app', (t) => {
  const { code } = run('chords', 'Am', '--output', 'none', '--latency', '0.1')
  t.is(code, 0)
})
