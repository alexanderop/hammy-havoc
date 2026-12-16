import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'

function git(...args: string[]) {
  return execFileSync('git', args, { encoding: 'utf8' })
}

function defaultBase() {
  for (const ref of ['origin/main', 'main']) {
    if (spawnSync('git', ['rev-parse', '--verify', '--quiet', ref]).status === 0) return ref
  }
  return 'HEAD'
}

function run(...args: string[]) {
  const pnpm = process.env['npm_execpath'] ?? 'pnpm'
  const cli = /\.[cm]?js$/.test(pnpm) ? [process.execPath, pnpm] : [pnpm]
  const result = spawnSync(cli[0], [...cli.slice(1), ...args], { stdio: 'inherit' })
  if (result.error) throw result.error
  if (result.status !== 0) throw new Error(`pnpm ${args[0]} failed`)
}

function check(ref = defaultBase()) {
  const commit = git('rev-parse', '--verify', '--end-of-options', ref + '^{commit}').trim()
  const base = git('merge-base', commit, 'HEAD').trim()
  const files = [
    ...git('diff', '--name-only', '--no-renames', '-z', base, '--').split('\0'),
    ...git('ls-files', '-z', '--others', '--exclude-standard').split('\0'),
  ].filter(Boolean)
  console.log(`${files.length} changed files since ${ref} (${base.slice(0, 8)})`)
  if (files.length === 0) return

  // Static imports cannot tell us which tests consume an asset, removed file or build setting.
  const broad =
    /^(?:tools\/oxlint\/|protocol\/|rust\/|public\/|src\/assets\/|[^/]+\.(?:json|yaml|html)|.*\.config\.ts$|\.prettierignore$)/
  if (files.some((file) => broad.test(file) || !existsSync(file))) {
    console.log('Shared inputs changed. Running full checks and Chromium components.')
    run('check')
    run('test:browser')
    return
  }

  const formatted = files.filter((file) =>
    /^(?:src\/|tests\/|docs\/|tools\/[^/]+\.ts$|[^/]+\.ts$|AGENTS\.md$)/.test(file),
  )
  if (formatted.length > 0)
    run('exec', 'prettier', '--check', '--ignore-unknown', '--', ...formatted)
  const code = files.filter((file) => /\.(?:[cm]?[jt]sx?|vue)$/.test(file))
  if (code.length > 0) {
    run('exec', 'oxlint', '--deny-warnings', '--', ...code)
    // Shared types can affect unchanged consumers anywhere in this single TS project.
    run('typecheck')
  }
  if (code.length > 0 || files.some((file) => file.startsWith('src/'))) {
    run('exec', 'vitest', 'run', '--changed', base)
  }
}

check(process.argv[2])
