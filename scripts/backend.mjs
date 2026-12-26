#!/usr/bin/env node
/**
 * Runs the backend (../oxneer) for UI work and end-to-end tests, on a machine without Docker.
 *
 *   node scripts/backend.mjs status   what is running, and who started it
 *   node scripts/backend.mjs start    mail sink, then the backend; returns when it is ready
 *   node scripts/backend.mjs stop     ends only what this script started
 *   node scripts/backend.mjs reset    stop, drop the database "oxneer", start
 *   node scripts/backend.mjs build    build the backend without its integration tests
 *
 * It changes no file of the backend project. It reads no secrets file. It never ends a
 * backend it did not start (one run from an IDE is the developer's own).
 *
 * With OXNEER_BACKEND_HOME set to the .backend folder of another checkout, only "status" and
 * "start" of a backend that already runs are answered: see USES_ANOTHER_CHECKOUTS_BACKEND.
 */
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BACKEND_DIR = path.resolve(REPO_ROOT, '..', 'oxneer');
const OWN_STATE_DIR = path.join(REPO_ROOT, '.backend');
/**
 * A lane (plans/ui/README.md, "Running the lanes") has no backend of its own: it is started with
 * OXNEER_BACKEND_HOME, the state folder of the main checkout. It then sees the one running
 * backend as started by this script and reads the mail of the one sink, and it may not start,
 * stop, reset or rebuild what every lane shares (see refuseInALane).
 */
const STATE_DIR = process.env.OXNEER_BACKEND_HOME
  ? path.resolve(process.env.OXNEER_BACKEND_HOME)
  : OWN_STATE_DIR;
const USES_ANOTHER_CHECKOUTS_BACKEND = STATE_DIR !== OWN_STATE_DIR;
const STATE_FILE = path.join(STATE_DIR, 'state.json');
const BACKEND_LOG = path.join(STATE_DIR, 'backend.log');
const SINK_LOG = path.join(STATE_DIR, 'mail-sink.log');
const MAIL_DIR = path.join(STATE_DIR, 'mail');

const API_URL = 'http://localhost:8090';
const API_PORT = 8090;
const SINK_PORT = 2525;
const MONGO_URL = 'mongodb://127.0.0.1:27017/?directConnection=true';
// The only database this script may drop. Never taken from the command line.
const DATABASE = 'oxneer';
const REQUIRED_JAVA = '27';
// The data migration's last line. "Mongock has finished the system update execution"
// comes 40 seconds earlier on a new database, before the seed users exist.
const READY_LINE = /: Mongock has finished\r?$/m;
const FAILURE_LINES = ['APPLICATION FAILED TO START', 'BUILD FAILURE'];
const START_TIMEOUT_MS = 5 * 60 * 1000;
const BUILD_TIMEOUT_MS = 20 * 60 * 1000;

/**
 * Launch arguments only: no backend file is changed.
 * The mail settings keep every email on this machine (the sink). The publish lead lets
 * an auction start seconds after it is published; the backend's default is one hour.
 * The origin pattern lets a browser call from a dev server on any port of this machine: the
 * backend's own setting allows http://localhost:3000 only, and each lane has a port of its own
 * (plans/ui/README.md, "Running the lanes").
 */
const LAUNCH_ARGUMENTS = [
  '--spring.mail.host=127.0.0.1',
  `--spring.mail.port=${SINK_PORT}`,
  '--spring.mail.properties.mail.smtp.auth=false',
  '--spring.mail.properties.mail.smtp.starttls.enable=false',
  '--oxneer.auction.minimum-publish-lead-time=PT5S',
  '--oxneer.cors.allowed-origin-patterns=http://localhost:*',
];

/**
 * The most memory the backend's own JVM may take for its heap; it takes it only as it needs it.
 * Said here so that it does not depend on the machine: Java's own choice is a quarter of the
 * memory, and a JAVA_TOOL_OPTIONS of the terminal may hold it lower. Three lanes run their
 * journeys against this one backend at the same time.
 */
const BACKEND_HEAP = '3g';

/**
 * -DskipTests alone does not skip the integration tests of this build (finding BF-00-01):
 * the failsafe plugin listens to skipITs. They need Docker and must never run here.
 */
const BUILD_ARGUMENTS = ['install', '-DskipTests', '-DskipITs'];
const INTEGRATION_TEST_STARTED = /Running com\.neolama\..*IT\b/;

// What the command line of each process this script starts carries (see isStillOurs).
const BACKEND_MARK = 'run-backend'; // this script's own command, see runBackend
const SINK_MARK = 'mail-sink.mjs';

const isWindows = process.platform === 'win32';
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

class Refusal extends Error {}

// ---------- state ----------

function readState() {
  try {
    return JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
  } catch {
    return {};
  }
}

function writeState(state) {
  fs.mkdirSync(STATE_DIR, { recursive: true });
  fs.writeFileSync(STATE_FILE, `${JSON.stringify(state, null, 2)}\n`);
}

// ---------- processes and ports ----------

function isAlive(pid) {
  if (!pid) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

function commandLineOf(pid) {
  const command = isWindows
    ? [
        'powershell.exe',
        [
          '-NoProfile',
          '-Command',
          `(Get-CimInstance Win32_Process -Filter "ProcessId=${pid}").CommandLine`,
        ],
      ]
    : ['ps', ['-p', String(pid), '-o', 'args=']];
  return spawnSync(command[0], command[1], { encoding: 'utf8' }).stdout ?? '';
}

/**
 * True when the process this script recorded is still that process. A process id is
 * given out again after a restart of the machine, so being alive is not enough: the
 * command line must still carry what this script started it with.
 */
function isStillOurs(pid, startedWith) {
  return isAlive(pid) && commandLineOf(pid).includes(startedWith);
}

/** Ends a process and everything it started (the backend is Node, a shell and two JVMs). */
function endProcessTree(pid) {
  if (isWindows) {
    spawnSync('taskkill', ['/PID', String(pid), '/T', '/F'], { stdio: 'ignore' });
    return;
  }
  try {
    process.kill(-pid, 'SIGTERM'); // the group of a detached child
  } catch {
    // already gone
  }
}

function isPortOpen(port) {
  return new Promise((resolve) => {
    const socket = net.connect({ port, host: '127.0.0.1' });
    socket.once('connect', () => {
      socket.destroy();
      resolve(true);
    });
    socket.once('error', () => resolve(false));
  });
}

async function waitForPortToClose(port, timeoutMs = 30_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (!(await isPortOpen(port))) return true;
    await sleep(500);
  }
  return false;
}

/**
 * Starts one of this script's own Node programs so that it outlives this script and the
 * terminal it was started from, writing to a log file.
 */
function startInBackground(scriptArguments, logFile) {
  fs.mkdirSync(STATE_DIR, { recursive: true });
  const log = fs.openSync(logFile, 'w');
  const child = spawn(process.execPath, scriptArguments, {
    cwd: REPO_ROOT,
    detached: true,
    windowsHide: true,
    stdio: ['ignore', log, log],
  });
  const watched = { pid: child.pid, ended: false, release: () => child.unref() };
  child.once('exit', () => {
    watched.ended = true;
  });
  return watched;
}

// ---------- Java ----------

function javaVersionOf(home) {
  try {
    const release = fs.readFileSync(path.join(home, 'release'), 'utf8');
    return release.match(/JAVA_VERSION="(\d+)/)?.[1] ?? null;
  } catch {
    return null;
  }
}

function installedJdks() {
  const parents = isWindows
    ? ['C:\\Program Files\\Java', 'C:\\Program Files\\Eclipse Adoptium']
    : ['/usr/lib/jvm', '/Library/Java/JavaVirtualMachines'];
  return parents.flatMap((parent) => {
    try {
      return fs.readdirSync(parent).flatMap((name) => {
        const home = path.join(parent, name);
        return [home, path.join(home, 'Contents', 'Home')];
      });
    } catch {
      return [];
    }
  });
}

function findJavaHome() {
  const candidates = [process.env.OXNEER_JAVA_HOME, process.env.JAVA_HOME, ...installedJdks()];
  const home = candidates.find(
    (candidate) => candidate && javaVersionOf(candidate) === REQUIRED_JAVA,
  );
  if (!home) {
    throw new Refusal(
      `The backend needs JDK ${REQUIRED_JAVA}; none was found. Set OXNEER_JAVA_HOME to one.`,
    );
  }
  return home;
}

/** How to run the backend's Maven wrapper with these arguments, as spawn() takes it. */
function mavenWrapper(args) {
  const options = { cwd: BACKEND_DIR, env: { ...process.env, JAVA_HOME: findJavaHome() } };
  if (!isWindows) return { command: './mvnw', args, options };
  // A .cmd file needs the shell, and the shell may not look in the current folder,
  // so the wrapper is named in full. Every part is quoted: one argument holds spaces.
  const commandLine = [path.join(BACKEND_DIR, 'mvnw.cmd'), ...args]
    .map((part) => `"${part}"`)
    .join(' ');
  return { command: commandLine, args: [], options: { ...options, shell: true } };
}

// ---------- what is running ----------

async function backendAnswers() {
  try {
    const answer = await fetch(`${API_URL}/api/v1/csrf`, { signal: AbortSignal.timeout(3000) });
    return answer.status < 500;
  } catch {
    return false;
  }
}

async function describe() {
  const state = readState();
  const answers = await backendAnswers();
  const portTaken = answers || (await isPortOpen(API_PORT));
  const sinkOpen = await isPortOpen(SINK_PORT);
  return {
    state,
    backend: {
      answers,
      portTaken,
      ours: portTaken && isStillOurs(state.backendPid, BACKEND_MARK),
    },
    sink: { listening: sinkOpen, ours: sinkOpen && isStillOurs(state.sinkPid, SINK_MARK) },
  };
}

function mailCount() {
  try {
    return fs.readdirSync(MAIL_DIR).filter((name) => name.endsWith('.eml')).length;
  } catch {
    return 0;
  }
}

// ---------- a lane ----------

/** Only the checkout the backend belongs to starts, stops, resets or rebuilds it. */
function refuseInALane(what) {
  if (!USES_ANOTHER_CHECKOUTS_BACKEND) return;
  throw new Refusal(
    `This checkout uses the backend of another one (OXNEER_BACKEND_HOME is ${STATE_DIR}). ` +
      `Only that checkout may ${what} the backend: the lanes share it and its data. ` +
      'Tell the user if it has to be done.',
  );
}

// ---------- the mail sink ----------

async function ensureMailSink() {
  const running = (await describe()).sink;
  if (running.ours) return;
  if (running.listening) {
    throw new Refusal(
      `Port ${SINK_PORT} is taken by a program this script did not start. Stop it first.`,
    );
  }
  const sink = startInBackground(
    [path.join(REPO_ROOT, 'scripts', SINK_MARK), MAIL_DIR, String(SINK_PORT)],
    SINK_LOG,
  );
  sink.release();
  writeState({ ...readState(), sinkPid: sink.pid });
  for (let attempt = 0; attempt < 20 && !sink.ended; attempt += 1) {
    if (await isPortOpen(SINK_PORT)) return;
    await sleep(250);
  }
  throw new Refusal(`The mail sink did not start. See ${SINK_LOG}`);
}

// ---------- the backend ----------

function readBackendLog() {
  try {
    return fs.readFileSync(BACKEND_LOG, 'utf8');
  } catch {
    return '';
  }
}

function lastLogLines(count = 15) {
  return readBackendLog().trimEnd().split(/\r?\n/).slice(-count).join('\n') || '(no log)';
}

async function waitUntilReady(backend) {
  const deadline = Date.now() + START_TIMEOUT_MS;
  while (Date.now() < deadline) {
    const log = readBackendLog();
    if (READY_LINE.test(log)) return;
    const failure = FAILURE_LINES.find((line) => log.includes(line));
    if (failure || backend.ended) {
      endProcessTree(backend.pid);
      throw new Refusal(
        `The backend did not start (${failure ?? 'it ended'}).\n${lastLogLines()}\nLog: ${BACKEND_LOG}`,
      );
    }
    await sleep(1000);
  }
  endProcessTree(backend.pid);
  throw new Refusal(`The backend was not ready after 5 minutes. Log: ${BACKEND_LOG}`);
}

async function start() {
  const running = (await describe()).backend;
  if (running.ours) {
    console.log(`The backend is already running at ${API_URL} (started by this script).`);
    return;
  }
  if (running.portTaken) {
    throw new Refusal(
      `Something this script did not start is on port ${API_PORT} (a backend run from an IDE?). ` +
        'Stop it yourself: this script never ends a process it did not start. ' +
        'A backend started without the test arguments sends real mail.',
    );
  }
  refuseInALane('start');
  if (!fs.existsSync(path.join(BACKEND_DIR, 'pom.xml'))) {
    throw new Refusal(`No backend project at ${BACKEND_DIR}`);
  }

  findJavaHome(); // refuse here, in the terminal, when there is no JDK
  await ensureMailSink();
  const backend = startInBackground([fileURLToPath(import.meta.url), BACKEND_MARK], BACKEND_LOG);
  writeState({ ...readState(), backendPid: backend.pid, startedAt: new Date().toISOString() });
  console.log(
    `Starting the backend (process ${backend.pid}); waiting for the data migration to end ...`,
  );
  try {
    await waitUntilReady(backend);
  } finally {
    backend.release(); // lets this script end while the backend runs on
  }
  console.log(`Ready: ${API_URL}. Mail is kept in ${MAIL_DIR}`);
}

/**
 * Runs the backend as a child of this process until it ends. "start" runs this command
 * in the background: the Maven wrapper for Windows writes nothing and ends at once when
 * it is started without a console, so it cannot be put into the background itself.
 */
async function runBackend() {
  const maven = mavenWrapper([
    'spring-boot:run',
    '-pl',
    'app',
    `-Dspring-boot.run.arguments=${LAUNCH_ARGUMENTS.join(' ')}`,
    `-Dspring-boot.run.jvmArguments=-Xmx${BACKEND_HEAP}`,
  ]);
  const child = spawn(maven.command, maven.args, {
    ...maven.options,
    windowsHide: true,
    stdio: 'inherit',
  });
  process.exitCode = await new Promise((resolve) => child.on('close', resolve));
}

async function stop() {
  refuseInALane('stop');
  const state = readState();
  const before = await describe();

  if (isStillOurs(state.backendPid, BACKEND_MARK)) {
    endProcessTree(state.backendPid);
    await waitForPortToClose(API_PORT);
    console.log('Stopped the backend.');
  }
  if (isStillOurs(state.sinkPid, SINK_MARK)) {
    endProcessTree(state.sinkPid);
    console.log('Stopped the mail sink.');
  }
  writeState({});

  if (before.backend.portTaken && !before.backend.ours) {
    console.log(
      `Port ${API_PORT} is held by a program this script did not start. It was left alone.`,
    );
  }
}

async function dropDatabase() {
  const { MongoClient } = await import('mongodb');
  const client = new MongoClient(MONGO_URL, { serverSelectionTimeoutMS: 5000 });
  try {
    await client.connect();
    await client.db(DATABASE).dropDatabase();
    console.log(`Dropped the database "${DATABASE}".`);
  } finally {
    await client.close();
  }
}

async function reset() {
  refuseInALane('reset');
  await stop();
  if (await isPortOpen(API_PORT)) {
    throw new Refusal(
      `A backend this script did not start is still on port ${API_PORT}. ` +
        'Stop it yourself, then run reset again: the database is not dropped under a running backend.',
    );
  }
  await dropDatabase();
  await start();
}

/** Builds the backend; ends the build at once if an integration test starts all the same. */
async function build() {
  refuseInALane('rebuild');
  if (await isPortOpen(API_PORT)) {
    throw new Refusal(
      'Stop the backend before building: a build rewrites the classes it runs from.',
    );
  }
  const maven = mavenWrapper(BUILD_ARGUMENTS);
  console.log(`Building in ${BACKEND_DIR}: mvnw ${BUILD_ARGUMENTS.join(' ')}`);
  const child = spawn(maven.command, maven.args, maven.options);
  const timeout = setTimeout(() => endProcessTree(child.pid), BUILD_TIMEOUT_MS);
  let integrationTestSeen = false;

  function watch(chunk) {
    const text = String(chunk);
    process.stdout.write(text);
    if (!integrationTestSeen && INTEGRATION_TEST_STARTED.test(text)) {
      integrationTestSeen = true;
      endProcessTree(child.pid);
    }
  }
  child.stdout.on('data', watch);
  child.stderr.on('data', watch);

  const exitCode = await new Promise((resolve) => child.on('close', resolve));
  clearTimeout(timeout);
  if (integrationTestSeen) {
    throw new Refusal('An integration test started, so the build was ended. See finding BF-00-01.');
  }
  if (exitCode !== 0) throw new Refusal(`The build failed (exit ${exitCode}).`);
  console.log('Built.');
}

async function status() {
  const { state, backend, sink } = await describe();
  const owner = (ours) => (ours ? 'started by this script' : 'NOT started by this script');
  console.log(
    backend.portTaken
      ? `Backend:   ${backend.answers ? 'answering' : 'starting or stuck'} at ${API_URL}, ${owner(backend.ours)}` +
          (backend.ours ? ` (process ${state.backendPid}, since ${state.startedAt})` : '')
      : 'Backend:   not running',
  );
  console.log(
    sink.listening
      ? `Mail sink: listening on ${SINK_PORT}, ${owner(sink.ours)}; ${mailCount()} mails in ${MAIL_DIR}`
      : 'Mail sink: not running',
  );
  if (backend.portTaken && !backend.ours) {
    console.log('           A backend started without the test arguments sends real mail.');
  }
}

// ---------- entry ----------

const COMMANDS = { status, start, stop, reset, build };
const INTERNAL_COMMANDS = { [BACKEND_MARK]: runBackend };

async function main() {
  const command = COMMANDS[process.argv[2]] ?? INTERNAL_COMMANDS[process.argv[2]];
  if (!command) {
    console.error(`Usage: node scripts/backend.mjs ${Object.keys(COMMANDS).join(' | ')}`);
    process.exitCode = 2;
    return;
  }
  try {
    await command();
  } catch (error) {
    if (!(error instanceof Refusal)) throw error;
    console.error(error.message);
    process.exitCode = 1;
  }
}

await main();
