import test from 'node:test'
import assert from 'node:assert/strict'
import { chmod, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { spawnSync } from 'node:child_process'

const scriptDir = path.resolve('scripts')
const pythonBin = spawnSync('python3', ['-c', 'import sys; print(sys.executable)'], { encoding: 'utf8' }).stdout.trim() || 'python3'

async function makeFakeBin(dir, versions) {
  await chmod(dir, 0o755)
  for (const [name, version] of Object.entries(versions)) {
    const file = path.join(dir, name)
    await writeFile(file, `#!/bin/sh\necho "${version}"\n`, 'utf8')
    await chmod(file, 0o755)
  }
}

function runVerifyTools(binDir) {
  return spawnSync(pythonBin, [
    '-c',
    `import sys; sys.path.insert(0, ${JSON.stringify(scriptDir)}); import importlib.util; s = importlib.util.spec_from_file_location("backup_qa", ${JSON.stringify(path.join(scriptDir, 'backup-qa.py'))}); m = importlib.util.module_from_spec(s); s.loader.exec_module(m); m.verify_tools()`,
  ], {
    env: { ...process.env, PATH: binDir },
    encoding: 'utf8',
  })
}

test('backup-qa preflight exige pg_dump, psql y pg_restore 17', async (t) => {
  const dir = await mkdtemp(path.join(tmpdir(), 'turnly-backup-preflight-'))
  t.after(() => rm(dir, { recursive: true, force: true }))

  await makeFakeBin(dir, {
    pg_dump: 'pg_dump (PostgreSQL) 17.2',
  })
  const missingPsql = runVerifyTools(dir)
  assert.notEqual(missingPsql.status, 0)
  assert.match(missingPsql.stderr, /psql 17/)

  await makeFakeBin(dir, {
    pg_dump: 'pg_dump (PostgreSQL) 17.2',
    psql: 'psql (PostgreSQL) 17.2',
  })
  const missingRestore = runVerifyTools(dir)
  assert.notEqual(missingRestore.status, 0)
  assert.match(missingRestore.stderr, /pg_restore 17/)

  await makeFakeBin(dir, {
    pg_dump: 'pg_dump (PostgreSQL) 17.2',
    psql: 'psql (PostgreSQL) 17.2',
    pg_restore: 'pg_restore (PostgreSQL) 16.4',
  })
  const wrongVersion = runVerifyTools(dir)
  assert.notEqual(wrongVersion.status, 0)
  assert.match(wrongVersion.stderr, /pg_restore 17/)

  await makeFakeBin(dir, {
    pg_dump: 'pg_dump (PostgreSQL) 17.2',
    psql: 'psql (PostgreSQL) 17.2',
    pg_restore: 'pg_restore (PostgreSQL) 17.2',
  })
  const ok = runVerifyTools(dir)
  assert.equal(ok.status, 0, ok.stderr)
})
