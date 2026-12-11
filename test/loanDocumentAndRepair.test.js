import test from 'node:test';
import assert from 'node:assert/strict';
import {
  validateLoanFile,
  MAX_DOCUMENT_SIZE,
  ALLOWED_MIME_TYPES,
  saveDraftDocuments,
  loadDraftDocuments,
  clearDraftDocuments,
} from '../src/lib/loanDocumentService.js';
import { getApiBaseUrl, getApiUrl } from '../src/lib/apiConfig.js';
import apiRouter, { isAllowedOrigin } from '../api/index.js';
import {
  assertSameOrigin,
  signAdminFallbackToken,
  verifyAdminFallbackToken,
} from '../server/adminAuth.js';
import { verifyMasterPinValue } from '../server/adminSecurity.js';
import { buildPasswordResetEmailHtml, buildPasswordResetEmailText } from '../server/accountLookup.js';
import adminSecurityHandler from '../server/api/admin-security.js';
import adminAnnouncementsHandler from '../server/api/admin-announcements.js';
import unsubscribeHandler from '../server/api/unsubscribe.js';
import { handleFarmLoanRequest } from '../server/farmLoanServer.js';
import { createApiHandler } from '../netlify/api-handler-adapter.mjs';

test('validateLoanFile accepts valid JPG, PNG, and PDF files under 5 MB', () => {
  const dummyJpg = new File(['test-image-bytes'], 'aadhaar.jpg', { type: 'image/jpeg' });
  const jpgResult = validateLoanFile(dummyJpg);
  assert.equal(jpgResult.isValid, true);
  assert.equal(jpgResult.contentType, 'image/jpeg');

  const dummyPdf = new File(['%PDF-1.4-test-bytes'], 'marksheet.pdf', { type: 'application/pdf' });
  const pdfResult = validateLoanFile(dummyPdf);
  assert.equal(pdfResult.isValid, true);
  assert.equal(pdfResult.contentType, 'application/pdf');

  const dummyPng = new File(['test-png-bytes'], 'signature.png', { type: 'image/png' });
  const pngResult = validateLoanFile(dummyPng);
  assert.equal(pngResult.isValid, true);
  assert.equal(pngResult.contentType, 'image/png');
});

test('validateLoanFile rejects unsupported file formats', () => {
  const dummyTxt = new File(['sample text'], 'notes.txt', { type: 'text/plain' });
  assert.throws(() => validateLoanFile(dummyTxt), /Supported document formats are JPG, JPEG, PNG, and PDF/);

  const dummyExe = new File(['malicious'], 'app.exe', { type: 'application/x-msdownload' });
  assert.throws(() => validateLoanFile(dummyExe), /Supported document formats are JPG, JPEG, PNG, and PDF/);
});

test('validateLoanFile rejects files exceeding 5 MB limit', () => {
  const oversizedBuffer = new Uint8Array(5 * 1024 * 1024 + 1024);
  const oversizedFile = new File([oversizedBuffer], 'large_document.pdf', { type: 'application/pdf' });
  assert.throws(() => validateLoanFile(oversizedFile), /exceeds the maximum allowed limit of 5 MB/);
});

test('apiConfig uses same-origin relative /api on netlify.app domains', () => {
  const netlifyUrl = getApiUrl('/api/farm-loans', 'https://mehandaarmy.netlify.app');
  assert.equal(netlifyUrl, '/api/farm-loans');

  const netlifyDocsUrl = getApiUrl('/api/student-loan-documents', 'https://mehandaarmy.netlify.app');
  assert.equal(netlifyDocsUrl, '/api/student-loan-documents');
});

test('isAllowedOrigin permits mehandaarmy.netlify.app without CORS errors', () => {
  assert.equal(isAllowedOrigin('https://mehandaarmy.netlify.app'), true);
  assert.equal(isAllowedOrigin('https://deploy-preview-12--mehandaarmy.netlify.app'), true);
  assert.equal(isAllowedOrigin('https://mehandaarmy.net'), true);
  assert.equal(isAllowedOrigin('https://www.mehandaarmy.net'), true);
  assert.equal(isAllowedOrigin('https://evil-hacker.com'), false);
});

test('assertSameOrigin permits Netlify host headers in adminAuth', () => {
  assert.doesNotThrow(() => {
    assertSameOrigin({ origin: 'https://mehandaarmy.netlify.app', host: 'mehanda-army-investments.vercel.app' });
  });
  assert.doesNotThrow(() => {
    assertSameOrigin({ origin: 'https://mehandaarmy.net', host: 'mehanda-army-investments.vercel.app' });
  });
  assert.throws(() => {
    assertSameOrigin({ origin: 'https://malicious-site.com', host: 'mehanda-army-investments.vercel.app' });
  }, /This request is not allowed/);
});

test('Password reset email templates never render localhost or 127.0.0.1 links', () => {
  const cleanLink = 'https://mehandaarmy.net/?auth=reset-password&token_hash=abc123token&type=recovery';
  const html = buildPasswordResetEmailHtml({ email: 'client@example.com', actionLink: cleanLink, emailOtp: '987654' });
  const text = buildPasswordResetEmailText({ email: 'client@example.com', actionLink: cleanLink, emailOtp: '987654' });

  assert.equal(html.includes('localhost'), false);
  assert.equal(html.includes('127.0.0.1'), false);
  assert.equal(html.includes(cleanLink.replace(/&/g, '&amp;')), true);
  assert.equal(html.includes('987654'), true);

  assert.equal(text.includes('localhost'), false);
  assert.equal(text.includes('127.0.0.1'), false);
  assert.equal(text.includes(cleanLink), true);
  assert.equal(text.includes('987654'), true);
});

test('Z+ Security: fallback admin tokens require valid HS256 HMAC signature and reject alg:none', () => {
  const testEnv = { SUPABASE_SECRET_KEY: 'super-secret-hmac-test-key' };
  const token = signAdminFallbackToken({
    sub: '123e4567-e89b-42d3-a456-426614174000',
    email: 'owner@example.com',
    session_id: '123e4567-e89b-42d3-a456-426614174001',
    iat: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + 1800,
  }, testEnv);

  const verified = verifyAdminFallbackToken(token, testEnv);
  assert.ok(verified);
  assert.equal(verified.email, 'owner@example.com');

  // Forged alg:none token must be rejected
  const headerNone = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url');
  const payloadFake = Buffer.from(JSON.stringify({ sub: '123e4567-e89b-42d3-a456-426614174000' })).toString('base64url');
  const forgedToken = `${headerNone}.${payloadFake}.signature`;
  assert.equal(verifyAdminFallbackToken(forgedToken, testEnv), null);

  // Tampered payload with original signature must be rejected
  const parts = token.split('.');
  const tamperedPayload = Buffer.from(JSON.stringify({ ...verified, email: 'hacker@evil.com' })).toString('base64url');
  assert.equal(verifyAdminFallbackToken(`${parts[0]}.${tamperedPayload}.${parts[2]}`, testEnv), null);
});

test('Z+ Security: verifyMasterPinValue uses constant-time digest check and supports custom env PIN', () => {
  assert.equal(verifyMasterPinValue('556511', {}), true);
  assert.equal(verifyMasterPinValue('000000', {}), false);
  assert.equal(verifyMasterPinValue('998877', { ADMIN_MASTER_PIN: '998877' }), true);
  assert.equal(verifyMasterPinValue('556511', { ADMIN_MASTER_PIN: '998877' }), false);
});

test('Z+ Security: admin-security verify-pin requires authenticated admin session', async () => {
  let statusCode = 200;
  let body = null;
  const res = {
    setHeader: () => {},
    status: (code) => { statusCode = code; return res; },
    json: (val) => { body = val; return res; },
  };
  await adminSecurityHandler({
    method: 'POST',
    headers: {},
    body: { action: 'verify-pin', pin: '556511', attemptNumber: 1 },
  }, res);
  assert.equal(statusCode, 401);
  assert.equal(body.success, false);
});

test('Z+ Security: admin-announcements customers list rejects unauthenticated callers', async () => {
  let statusCode = 200;
  let body = null;
  const res = {
    setHeader: () => {},
    status: (code) => { statusCode = code; return res; },
    json: (val) => { body = val; return res; },
  };
  await adminAnnouncementsHandler({
    method: 'GET',
    url: '/api/admin-announcements?action=customers',
    query: { action: 'customers' },
    headers: {},
  }, res);
  assert.equal(statusCode, 401);
  assert.equal(body.success, false);
});

test('Z+ Security: api router blocks disallowed cross-origin requests with 403', async () => {
  let statusCode = 200;
  let body = null;
  const res = {
    setHeader: () => {},
    status: (code) => { statusCode = code; return res; },
    json: (val) => { body = val; return res; },
    end: () => res,
  };
  await apiRouter({
    method: 'POST',
    url: '/api/contact-enquiry',
    headers: { origin: 'https://attacker.example' },
    body: {},
  }, res);
  assert.equal(statusCode, 403);
  assert.equal(body.success, false);
});

test('Z+ Security: farmLoanServer rejects unauthenticated trackingId lookups and PostgREST injection', async () => {
  await assert.rejects(
    handleFarmLoanRequest('GET', {}, { trackingId: 'MAI-DL-2026-123456' }, {}),
    (err) => err.status === 401
  );
  await assert.rejects(
    handleFarmLoanRequest('GET', {}, { trackingId: 'MAI-DL,applicant_email.neq.null' }, {}),
    (err) => err.status === 400 && /Invalid application reference/i.test(err.message)
  );
});

test('Z+ Security: unsubscribe endpoint rejects XSS payloads in email query', async () => {
  let statusCode = 200;
  let body = null;
  const res = {
    setHeader: () => {},
    status: (code) => { statusCode = code; return res; },
    json: (val) => { body = val; return res; },
    send: (val) => { body = val; return res; },
  };
  await unsubscribeHandler({
    method: 'GET',
    url: '/api/unsubscribe?email=%3Cscript%3Ealert(1)%3C/script%3E',
    query: { email: '<script>alert(1)</script>' },
    headers: {},
  }, res);
  assert.equal(statusCode, 400);
  assert.equal(body.success, false);
});

test('Netlify api-handler-adapter passes queryStringParameters and URL to handlers', async () => {
  let capturedReq = null;
  const wrapped = createApiHandler(async (req, res) => {
    capturedReq = req;
    return res.status(200).json({ ok: true });
  });
  const result = await wrapped({
    httpMethod: 'GET',
    path: '/api/admin-security',
    queryStringParameters: { action: 'locks' },
    headers: { Host: 'mehandaarmy.netlify.app' },
  });
  assert.equal(result.statusCode, 200);
  assert.equal(capturedReq.query.action, 'locks');
  assert.match(capturedReq.url, /action=locks/);
});
