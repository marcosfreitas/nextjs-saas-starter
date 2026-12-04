// Unit tests for the pure part of check-auth-config. Run: pnpm test:auth-config
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkAuthConfig } from './check-auth-config.mjs';

const GOOD_TEMPLATE = '<p>Your code: {{ .Token }}</p>';

const GOOD = {
  mailer_autoconfirm: false,
  site_url: 'https://app.example.com',
  mailer_otp_length: 8,
  mailer_otp_exp: 900,
  smtp_max_frequency: 60,
  mailer_templates_confirmation_content: GOOD_TEMPLATE,
  mailer_templates_magic_link_content: GOOD_TEMPLATE,
  mailer_templates_recovery_content: GOOD_TEMPLATE,
  mailer_templates_email_change_content:
    '<a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email_change">Confirm</a>',
};

test('passes a config that matches the standard', () => {
  assert.deepEqual(checkAuthConfig(GOOD), []);
});

test('flags confirmation off', () => {
  const problems = checkAuthConfig({ ...GOOD, mailer_autoconfirm: true });
  assert.equal(problems.length, 1);
  assert.match(problems[0], /mailer_autoconfirm/);
});

test('flags site_url pointing at the callback', () => {
  const problems = checkAuthConfig({ ...GOOD, site_url: 'https://x.dev/auth/callback' });
  assert.match(problems.join('\n'), /site_url points at/);
});

test('flags a code length other than 8', () => {
  const problems = checkAuthConfig({ ...GOOD, mailer_otp_length: 6 });
  assert.match(problems.join('\n'), /mailer_otp_length is 6, expected 8/);
});

test('flags an expiry other than 900 s', () => {
  const problems = checkAuthConfig({ ...GOOD, mailer_otp_exp: 3600 });
  assert.match(problems.join('\n'), /mailer_otp_exp is 3600, expected 900/);
});

test('flags a template without the code', () => {
  const problems = checkAuthConfig({ ...GOOD, mailer_templates_magic_link_content: '<p>hi</p>' });
  assert.match(problems.join('\n'), /mailer_templates_magic_link_content must show/);
});

test('flags a template that still carries a link', () => {
  const body = '{{ .Token }} or <a href="{{ .ConfirmationURL }}">here</a>';
  const problems = checkAuthConfig({ ...GOOD, mailer_templates_confirmation_content: body });
  assert.match(problems.join('\n'), /mailer_templates_confirmation_content must show/);
});

test('a missing template counts as a failure, not a pass', () => {
  const rest = { ...GOOD };
  delete rest.mailer_templates_confirmation_content;
  const problems = checkAuthConfig(rest);
  assert.match(problems.join('\n'), /mailer_templates_confirmation_content/);
});

test('flags the removed callback still in the redirect allowlist', () => {
  const problems = checkAuthConfig({ ...GOOD, uri_allow_list: 'https://x.dev/auth/callback,https://x.dev/auth/confirm' });
  assert.match(problems.join('\n'), /uri_allow_list still includes/);
});

test('flags a gap between emails to one address shorter than a minute', () => {
  const problems = checkAuthConfig({ ...GOOD, smtp_max_frequency: 1 });
  assert.match(problems.join('\n'), /smtp_max_frequency is 1, expected at least 60/);
});

test('a missing email gap counts as a failure', () => {
  const rest = { ...GOOD };
  delete rest.smtp_max_frequency;
  assert.match(checkAuthConfig(rest).join('\n'), /smtp_max_frequency/);
});

test('flags a recovery email that still carries a link', () => {
  const problems = checkAuthConfig({
    ...GOOD,
    mailer_templates_recovery_content: '<a href="{{ .ConfirmationURL }}">Reset</a>',
  });
  assert.match(problems.join('\n'), /mailer_templates_recovery_content must show/);
});

test('flags an email-change template left on the default link', () => {
  const problems = checkAuthConfig({
    ...GOOD,
    mailer_templates_email_change_content: '<a href="{{ .ConfirmationURL }}">Change Email</a>',
  });
  assert.match(problems.join('\n'), /mailer_templates_email_change_content must link to \/auth\/confirm/);
});

test('a missing email-change template counts as a failure', () => {
  const config = { ...GOOD };
  delete config.mailer_templates_email_change_content;
  assert.match(checkAuthConfig(config).join('\n'), /mailer_templates_email_change_content/);
});
