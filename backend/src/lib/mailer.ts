import nodemailer from 'nodemailer';
import { env } from '../config/env.js';
import { logger } from './logger.js';

const transport = env.SMTP_HOST
  ? nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_PORT === 465,
      auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASSWORD } : undefined,
    })
  : null;

export const emailEnabled = Boolean(transport);

export async function sendPasswordReset(to: string, name: string, link: string) {
  if (!transport) {
    logger.warn('Email is not set up (SMTP_HOST is empty), so no password reset message was sent.');
    return;
  }
  await transport.sendMail({
    from: env.MAIL_FROM,
    to,
    subject: 'Reset your Mizan password',
    text: `Hello ${name},\n\nOpen this link to choose a new password. It works once, for one hour:\n\n${link}\n\nIf you did not ask for this, you can ignore this message. Your password has not changed.\n`,
  });
}
