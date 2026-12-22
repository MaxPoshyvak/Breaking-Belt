/**
 * `bun run dev`: gets everything the game needs, then runs the apps.
 * Installs packages, fills the `.env` files, opens Docker if it is closed, starts PostgreSQL and Redis, updates the tables.
 */
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { completeEnv } from './env-file';

const ROOT = join(import.meta.dir, '..');
const ENV_FOLDERS = ['apps/backend', 'apps/worker', 'apps/frontend', 'packages/database'];
const DOCKER_WAIT_MS = 120_000;
// Docker Desktop does not always add its command to PATH.
const DOCKER_PATHS = ['/usr/local/bin/docker', '/Applications/Docker.app/Contents/Resources/bin/docker'];

const say = (message: string) => console.log(`[dev] ${message}`);
const stop = (message: string): never => {
    console.error(`[dev] ${message}`);
    process.exit(1);
};
const run = (command: string[]) =>
    Bun.spawnSync(command, { cwd: ROOT, env: process.env, stdin: 'inherit', stdout: 'inherit', stderr: 'inherit' })
        .success;

const docker =
    Bun.which('docker') ??
    DOCKER_PATHS.find((path) => existsSync(path)) ??
    stop('Docker is not installed. Get it at https://www.docker.com/products/docker-desktop and try again.');
// Docker looks for its own helpers in PATH.
process.env.PATH = `${process.env.PATH}:${dirname(docker)}`;
const dockerAnswers = () =>
    Bun.spawnSync([docker, 'info'], { env: process.env, stdout: 'ignore', stderr: 'ignore', timeout: 10_000 }).success;

// After `git pull` there may be new packages.
if (!run(['bun', 'install'])) stop('Could not install the packages. The reason is above.');

const envFiles = ENV_FOLDERS.map((folder) => {
    const path = join(ROOT, folder, '.env');
    return {
        path,
        name: `${folder}/.env`,
        text: existsSync(path) ? readFileSync(path, 'utf8') : '',
        example: readFileSync(`${path}.example`, 'utf8'),
    };
});
for (const [index, text] of completeEnv(envFiles).entries()) {
    const file = envFiles[index]!;
    if (text === file.text) continue;
    await Bun.write(file.path, text);
    say(`Added what was missing to ${file.name}`);
}

if (!dockerAnswers()) {
    if (process.platform !== 'darwin') stop('Docker is not running. Start it and try again.');
    say('Docker is closed. Opening it, this can take a minute...');
    if (!run(['open', '-g', '-a', 'Docker'])) stop('Could not open Docker. Open it by hand and try again.');
    const deadline = Date.now() + DOCKER_WAIT_MS;
    while (!dockerAnswers()) {
        if (Date.now() > deadline) stop('Docker did not start. Look at its window: it may be asking something.');
        await Bun.sleep(1_000);
    }
}

say('Starting PostgreSQL and Redis');
if (!run([docker, 'compose', 'up', '-d', '--wait'])) stop('PostgreSQL and Redis did not start. The reason is above.');
if (!run(['bun', 'run', 'db:deploy'])) stop('Could not update the tables. The reason is above.');

// Ctrl+C reaches turbo too. Wait for it, so that the apps close properly.
process.on('SIGINT', () => undefined);
const apps = Bun.spawn(['bun', 'run', 'dev:apps'], {
    cwd: ROOT,
    stdin: 'inherit',
    stdout: 'inherit',
    stderr: 'inherit',
});
process.on('SIGTERM', () => apps.kill());
process.exit(await apps.exited);
