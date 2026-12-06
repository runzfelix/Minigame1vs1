import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import net from 'node:net';
import { io as connect } from 'socket.io-client';

async function freePort() {
  const server = net.createServer();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = server.address();
  await new Promise((resolve) => server.close(resolve));
  return port;
}

test('lobby waits for a configured first-to target and protects admin settings', { timeout: 15_000 }, async (t) => {
  const port = await freePort();
  const dataDir = mkdtempSync(path.join(tmpdir(), 'neon-arena-test-'));
  const child = spawn(process.execPath, ['server.js'], {
    cwd: process.cwd(),
    env: { ...process.env, PORT: String(port), TURSO_DATABASE_URL: `file:${path.join(dataDir, 'arena.db')}`, TURSO_AUTH_TOKEN: '', ADMIN_TOKEN: 'integration-token', SETTINGS_ENCRYPTION_KEY: 'integration-key', TWITCH_CHANNEL: '', TWITCH_OAUTH: '' },
    stdio: 'ignore'
  });
  const sockets = [];
  t.after(async () => {
    sockets.forEach((socket) => socket.disconnect());
    if (child.exitCode === null && child.signalCode === null) {
      child.kill('SIGTERM');
      await once(child, 'exit');
    }
    rmSync(dataDir, { recursive: true, force: true });
  });

  const base = `http://127.0.0.1:${port}`;
  let ready = false;
  for (let attempt = 0; attempt < 80; attempt += 1) {
    try {
      const response = await fetch(`${base}/healthz`);
      ready = response.ok;
      if (ready) break;
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  assert.ok(ready, 'server starts and reports healthy');
  const homepage = await fetch(base);
  assert.equal(homepage.status, 200);
  assert.match(await homepage.text(), /id="gameCanvas"/);
  const appScript = await fetch(`${base}/app.js`);
  assert.equal(appScript.status, 200);
  assert.equal(appScript.headers.get('cache-control'), 'no-cache');
  assert.equal((await fetch(`${base}/styles.css`)).status, 200);

  async function join(name, sessionToken, avatar = 'comet') {
    const socket = connect(base, { transports: ['websocket'] });
    sockets.push(socket);
    await once(socket, 'connect');
    return new Promise((resolve, reject) => {
      socket.emit('join', { name, avatar, sessionToken }, (result) => {
        if (!result?.ok) reject(new Error(result?.error));
        else resolve({ socket, result });
      });
    });
  }

  const firstAccount = await join('PilotOne');
  assert.ok(firstAccount.result.sessionToken);
  const firstDisconnected = once(firstAccount.socket, 'disconnect');
  firstAccount.socket.disconnect();
  await firstDisconnected;
  const first = await join('PilotOne', firstAccount.result.sessionToken);
  const second = await join('PilotTwo', undefined, 'phantom');
  assert.equal(first.result.playerIndex, 0);
  assert.equal(second.result.playerIndex, 1);
  const lobbyState = await new Promise((resolve) => {
    const handler = (state) => {
      if (state.phase !== 'lobby' || state.players.length !== 2) return;
      second.socket.off('state', handler);
      resolve(state);
    };
    second.socket.on('state', handler);
    second.socket.emit('state:request');
    setTimeout(() => resolve(null), 300);
  });
  assert.ok(lobbyState, 'two players remain queued until the host starts a match');
  assert.equal(lobbyState.players[1].avatar, 'phantom');
  const beforeStart = await fetch(`${base}/api/public-settings`).then((response) => response.json());
  assert.deepEqual(beforeStart.music, []);
  assert.equal(beforeStart.latestRequest, null);

  const countdownState = new Promise((resolve) => {
    const handler = (state) => {
      if (state.phase !== 'countdown') return;
      second.socket.off('state', handler);
      resolve(state);
    };
    second.socket.on('state', handler);
  });
  const started = await new Promise((resolve) => {
    first.socket.emit('match:start', { firstTo: 20 }, resolve);
  });
  assert.equal(started.ok, true);
  const countdown = await countdownState;
  assert.equal(countdown.firstTo, 20);
  assert.ok(Number.isInteger(countdown.game.number));
  assert.ok(countdown.game.number >= 1 && countdown.game.number <= 50);
  assert.match(countdown.game.accent, /^#[\da-f]{6}$/i);

  const noToken = await fetch(`${base}/api/admin/settings`);
  assert.equal(noToken.status, 401);
  const authorized = await fetch(`${base}/api/admin/settings`, { headers: { 'X-Admin-Token': 'integration-token' } });
  assert.equal(authorized.status, 200);
  const saved = await fetch(`${base}/api/admin/settings`, {
    method: 'PUT',
    headers: { 'X-Admin-Token': 'integration-token', 'Content-Type': 'application/json' },
    body: JSON.stringify({ channel: 'neon_channel', music: ['https://youtu.be/AbCdEfGhI01'] })
  });
  const savedSettings = await saved.json();
  assert.equal(saved.status, 200);
  assert.equal(savedSettings.channel, 'neon_channel');
  assert.equal(savedSettings.oauthConfigured, false);
  assert.equal(Object.hasOwn(savedSettings, 'oauth'), false);
  assert.deepEqual((await fetch(`${base}/api/public-settings`).then((response) => response.json())).music, ['AbCdEfGhI01']);
});
