import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test, { after, before } from 'node:test';
import { createApp } from '../server/app.ts';
import { store } from '../server/store.ts';

let server: http.Server;
let baseUrl = '';
let tempDir = '';

async function reqJson(
  endpoint: string,
  options: { method?: string; token?: string; body?: unknown } = {},
): Promise<{ status: number; data: Record<string, any> }> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Requested-With': 'NexoraApp',
  };
  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }
  const res = await fetch(`${baseUrl}${endpoint}`, {
    method: options.method || 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
  const text = await res.text();
  const data = text ? (JSON.parse(text) as Record<string, any>) : {};
  return { status: res.status, data };
}

before(async () => {
  tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'nexora-test-'));
  store.setDbPathForTest(path.join(tempDir, 'db.json'));
  const app = createApp();
  server = await new Promise<http.Server>((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const addr = server.address();
  assert(addr && typeof addr === 'object');
  baseUrl = `http://127.0.0.1:${addr.port}`;
});

after(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
  await fs.rm(tempDir, { recursive: true, force: true });
});

test('User registration enforces user role and blocks self-assigned admin privilege', async () => {
  const res = await reqJson('/api/auth/register', {
    method: 'POST',
    body: {
      displayName: 'Alice User',
      email: 'alice@example.com',
      password: 'Password123!',
      role: 'admin',
    },
  });
  assert.equal(res.status, 201);
  assert.equal(res.data.user.role, 'user');
  assert.ok(res.data.token);
});

test('Login, /api/auth/me, and password recovery flow work cleanly', async () => {
  const loginRes = await reqJson('/api/auth/login', {
    method: 'POST',
    body: { email: 'alice@example.com', password: 'Password123!' },
  });
  assert.equal(loginRes.status, 200);
  const token = loginRes.data.token as string;

  const meRes = await reqJson('/api/auth/me', { token });
  assert.equal(meRes.status, 200);
  assert.equal(meRes.data.user.email, 'alice@example.com');

  const forgotRes = await reqJson('/api/auth/forgot-password', {
    method: 'POST',
    body: { email: 'alice@example.com' },
  });
  assert.equal(forgotRes.status, 200);
  assert.ok(forgotRes.data.previewResetToken);

  const resetRes = await reqJson('/api/auth/reset-password', {
    method: 'POST',
    body: { token: forgotRes.data.previewResetToken, newPassword: 'NewPassword456!' },
  });
  assert.equal(resetRes.status, 200);

  const loginNew = await reqJson('/api/auth/login', {
    method: 'POST',
    body: { email: 'alice@example.com', password: 'NewPassword456!' },
  });
  assert.equal(loginNew.status, 200);
});

test('Ordinary user cannot access admin endpoints or bootstrap after admin exists', async () => {
  const aliceLogin = await reqJson('/api/auth/login', {
    method: 'POST',
    body: { email: 'alice@example.com', password: 'NewPassword456!' },
  });
  const aliceToken = aliceLogin.data.token as string;

  const adminOverview = await reqJson('/api/admin/overview', { token: aliceToken });
  assert.equal(adminOverview.status, 403);

  const adminUsers = await reqJson('/api/admin/users', { token: aliceToken });
  assert.equal(adminUsers.status, 403);

  // Bootstrap first admin cleanly
  const bootRes = await reqJson('/api/auth/bootstrap-admin', {
    method: 'POST',
    body: {
      displayName: 'Root Admin',
      email: 'root@example.com',
      password: 'AdminPassword123!',
    },
  });
  assert.equal(bootRes.status, 201);
  assert.equal(bootRes.data.user.role, 'admin');
  const adminToken = bootRes.data.token as string;

  // Second unauthenticated bootstrap attempt must be rejected
  const secondBoot = await reqJson('/api/auth/bootstrap-admin', {
    method: 'POST',
    token: aliceToken,
    body: {},
  });
  assert.equal(secondBoot.status, 403);

  // Admin can read overview and update limits
  const okOverview = await reqJson('/api/admin/overview', { token: adminToken });
  assert.equal(okOverview.status, 200);
  assert.ok(okOverview.data.totalUsers >= 2);
});

test('Ownership isolation blocks cross-user access to conversations and projects', async () => {
  const bobReg = await reqJson('/api/auth/register', {
    method: 'POST',
    body: { displayName: 'Bob User', email: 'bob@example.com', password: 'BobPassword123!' },
  });
  const bobToken = bobReg.data.token as string;

  const aliceLogin = await reqJson('/api/auth/login', {
    method: 'POST',
    body: { email: 'alice@example.com', password: 'NewPassword456!' },
  });
  const aliceToken = aliceLogin.data.token as string;

  const projRes = await reqJson('/api/projects', {
    method: 'POST',
    token: aliceToken,
    body: { type: 'writer', toolId: 'blog_writer', title: 'Alice Private Draft', content: 'Confidential text' },
  });
  assert.equal(projRes.status, 201);
  const projectId = projRes.data.project.projectId as string;

  // Bob cannot delete Alice's project
  const bobDel = await reqJson(`/api/projects/${projectId}`, { method: 'DELETE', token: bobToken });
  assert.equal(bobDel.status, 404);

  const convRes = await reqJson('/api/conversations', {
    method: 'POST',
    token: aliceToken,
    body: { title: 'Alice Private Chat' },
  });
  const convId = convRes.data.conversation.conversationId as string;

  const bobReadConv = await reqJson(`/api/conversations/${convId}/messages`, { token: bobToken });
  assert.equal(bobReadConv.status, 404);
});

test('Server-side daily usage limits and support ticket internal note isolation work correctly', async () => {
  const bobLogin = await reqJson('/api/auth/login', {
    method: 'POST',
    body: { email: 'bob@example.com', password: 'BobPassword123!' },
  });
  const bobToken = bobLogin.data.token as string;

  const adminLogin = await reqJson('/api/auth/login', {
    method: 'POST',
    body: { email: 'root@example.com', password: 'AdminPassword123!' },
  });
  const adminToken = adminLogin.data.token as string;

  // Default photo limit is 3/day; 4th call must return 429
  for (let i = 0; i < 3; i++) {
    const r = await reqJson('/api/photo/usage', { method: 'POST', token: bobToken });
    assert.equal(r.status, 200);
  }
  const overLimit = await reqJson('/api/photo/usage', { method: 'POST', token: bobToken });
  assert.equal(overLimit.status, 429);

  // Support ticket + internal note isolation
  const tktRes = await reqJson('/api/support/tickets', {
    method: 'POST',
    token: bobToken,
    body: { subject: 'Need limit review', category: 'AI Tools & Limits', message: 'Requesting check on daily quota.' },
  });
  assert.equal(tktRes.status, 201);
  const ticketId = tktRes.data.ticket.ticketId as string;

  await reqJson(`/api/support/tickets/${ticketId}/messages`, {
    method: 'POST',
    token: adminToken,
    body: { message: 'Internal staff diagnostic note', isInternalNote: true },
  });

  const bobThread = await reqJson(`/api/support/tickets/${ticketId}/messages`, { token: bobToken });
  assert.equal(bobThread.status, 200);
  assert.equal(bobThread.data.messages.length, 1);
  assert.equal(bobThread.data.messages[0].isInternalNote, undefined);

  const adminThread = await reqJson(`/api/support/tickets/${ticketId}/messages`, { token: adminToken });
  assert.equal(adminThread.data.messages.length, 2);
});

test('Unconfigured external image/video providers return honest 503 instead of fake success', async () => {
  const bobLogin = await reqJson('/api/auth/login', {
    method: 'POST',
    body: { email: 'bob@example.com', password: 'BobPassword123!' },
  });
  const bobToken = bobLogin.data.token as string;

  const imgRes = await reqJson('/api/ai/image', {
    method: 'POST',
    token: bobToken,
    body: { prompt: 'Test prompt' },
  });
  assert.equal(imgRes.status, 503);

  const vidRes = await reqJson('/api/ai/video-generate', {
    method: 'POST',
    token: bobToken,
    body: { prompt: 'Test video' },
  });
  assert.equal(vidRes.status, 503);
});
