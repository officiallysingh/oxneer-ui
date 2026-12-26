/**
 * The mail the backend sent, read where the mail sink of `scripts/backend.mjs` keeps it: one file
 * for each message, `.backend/mail/<time>-<number>-<recipient>.eml`, raw as it was received.
 * Nothing leaves this machine, so the codes and the mailed passwords of test users are read here.
 */
import fs from 'node:fs';
import path from 'node:path';
import { BACKEND_HOME } from './backend-home';

const MAIL_FOLDER = process.env.OXNEER_MAIL_DIR ?? path.join(BACKEND_HOME, 'mail');

const WAIT_FOR_A_MAIL_MS = 30_000;
const LOOK_AGAIN_AFTER_MS = 250;

export interface Mail {
  to: string;
  subject: string;
  /** What a person reads: the message without its markup, in one line. */
  text: string;
  /** Where the message's links and buttons lead, in the order they stand in it. */
  links: string[];
}

export interface Inbox {
  /** The next mail that was not there before, with these words in its subject if any are given. */
  next(subjectHas?: string): Promise<Mail>;
}

/**
 * The mail of one address from now on. Make the inbox before the call that sends the mail, so a
 * mail that arrives at once is not taken for an old one.
 */
export function inboxOf(recipient: string): Inbox {
  const alreadyRead = new Set(filesTo(recipient));

  async function next(subjectHas = ''): Promise<Mail> {
    const giveUpAt = Date.now() + WAIT_FOR_A_MAIL_MS;
    while (Date.now() < giveUpAt) {
      for (const file of filesTo(recipient)) {
        if (alreadyRead.has(file)) continue;
        const mail = readMail(recipient, file);
        if (!mail.subject.includes(subjectHas)) continue;
        alreadyRead.add(file);
        return mail;
      }
      await new Promise((resolve) => setTimeout(resolve, LOOK_AGAIN_AFTER_MS));
    }
    throw new Error(
      `No mail ${subjectHas ? `"${subjectHas}" ` : ''}for ${recipient} within ${WAIT_FOR_A_MAIL_MS / 1000} seconds in ${MAIL_FOLDER}. ` +
        'Is the backend the one started by "node scripts/backend.mjs start"?',
    );
  }

  return { next };
}

/** The six-digit code of a verification mail. */
export function codeIn(mail: Mail): string {
  const code = /\b(\d{6})\b/.exec(mail.text)?.[1];
  if (!code) throw new Error(`No six-digit code in the mail "${mail.subject}" to ${mail.to}.`);
  return code;
}

/**
 * The password the backend made and mailed: in the welcome mail of a user an administrator
 * created ("Password"), or after an administrator reset it ("New password").
 */
export function passwordIn(mail: Mail): string {
  const password = /\bUsername\s+\S+\s+(?:New password|Password)\s+(\S+)/.exec(mail.text)?.[1];
  if (!password) throw new Error(`No password in the mail "${mail.subject}" to ${mail.to}.`);
  return password;
}

/**
 * A link of a mail, as this run opens it: `page.goto(onThisApp(link))`.
 *
 * The backend writes every link with the one address it knows the UI by (`oxneer.frontend-url`,
 * `http://localhost:3000`). A run whose app is served elsewhere, as a lane's is, would leave its
 * own app by following it. What says where to go is the path with its query; the browser opens it
 * at the run's own `baseURL`.
 */
export function onThisApp(link: string): string {
  const { pathname, search, hash } = new URL(link);
  return `${pathname}${search}${hash}`;
}

/** The first link of a mail whose address holds these words, for instance a path's beginning. */
export function linkIn(mail: Mail, addressHas: string): string {
  const link = mail.links.find((address) => address.includes(addressHas));
  if (!link) {
    throw new Error(
      `No link with "${addressHas}" in the mail "${mail.subject}" to ${mail.to}. ` +
        `Its links: ${mail.links.join(', ') || 'none'}.`,
    );
  }
  return link;
}

/** The files of the mails to an address, oldest first (a file's name starts with its time). */
function filesTo(recipient: string): string[] {
  if (!fs.existsSync(MAIL_FOLDER)) return [];
  return fs
    .readdirSync(MAIL_FOLDER)
    .filter((name) => name.endsWith(`-${recipient}.eml`))
    .sort();
}

function readMail(recipient: string, file: string): Mail {
  // The sink writes the bytes it received; "latin1" gives each byte back as one character.
  return mailOf(recipient, fs.readFileSync(path.join(MAIL_FOLDER, file), 'latin1'));
}

interface MessagePart {
  headers: string;
  content: string;
}

/** Reads one raw message. */
function mailOf(recipient: string, raw: string): Mail {
  const message = headersAndContentOf(raw);
  const subject = /^Subject:\s*(.*)$/im.exec(message.headers)?.[1]?.trim() ?? '';
  const readable = readablePartOf(raw);
  return { to: recipient, subject, text: textOf(readable), links: linksOf(readable) };
}

function headersAndContentOf(part: string): MessagePart {
  const blankLine = /\r?\n\r?\n/.exec(part);
  if (!blankLine) return { headers: part, content: '' };
  return {
    headers: part.slice(0, blankLine.index),
    content: part.slice(blankLine.index + blankLine[0].length),
  };
}

const isOfType = (type: string) => (part: MessagePart) =>
  new RegExp(`^Content-Type:\\s*${type}`, 'im').test(part.headers);

/**
 * The part of a message a person reads: its HTML, else its plain text. A message of several parts
 * names a boundary for each level; the lines between two boundaries are one part, with headers of
 * its own.
 */
function readablePartOf(raw: string): MessagePart {
  const boundaries = [...raw.matchAll(/boundary="?([^"\r\n;]+)"?/gi)].flatMap((match) =>
    match[1] ? [match[1]] : [],
  );
  if (boundaries.length === 0) return headersAndContentOf(raw);

  const boundaryLine = new RegExp(
    `\\r?\\n?--(?:${boundaries.map(escapedForPattern).join('|')})(?:--)?[ \\t]*\\r?\\n?`,
  );
  const parts = raw.split(boundaryLine).map(headersAndContentOf);
  const readable = parts.find(isOfType('text/html')) ?? parts.find(isOfType('text/plain'));
  if (!readable) throw new Error('The mail has no part of text.');
  return readable;
}

function escapedForPattern(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** The addresses of the links of an HTML part; a part of plain text has none marked as such. */
function linksOf(part: MessagePart): string[] {
  return [...decoded(part).matchAll(/<a\b[^>]*?\bhref="([^"]+)"/gi)].flatMap((match) =>
    match[1] ? [withoutEntities(match[1])] : [],
  );
}

function textOf(part: MessagePart): string {
  return withoutEntities(
    decoded(part)
      .replace(/<!--[\s\S]*?-->/g, ' ')
      .replace(/<(style|head)\b[\s\S]*?<\/\1>/gi, ' ')
      .replace(/<[^>]+>/g, ' '),
  )
    .replace(/\s+/g, ' ')
    .trim();
}

/** The content as text, by the encoding the part names. The file gave each byte as one character. */
function decoded(part: MessagePart): string {
  const encoding = /^Content-Transfer-Encoding:\s*(\S+)/im.exec(part.headers)?.[1]?.toLowerCase();
  if (encoding === 'base64') return Buffer.from(part.content, 'base64').toString('utf8');
  if (encoding === 'quoted-printable') return withoutQuotedPrintable(part.content);
  return Buffer.from(part.content, 'latin1').toString('utf8');
}

/** Quoted-printable: `=` at a line's end joins it to the next, `=E2` is one byte of UTF-8 text. */
function withoutQuotedPrintable(text: string): string {
  const bytes = text
    .replace(/=\r?\n/g, '')
    .replace(/=([0-9A-F]{2})/g, (_, hex: string) => String.fromCharCode(parseInt(hex, 16)));
  return Buffer.from(bytes, 'latin1').toString('utf8');
}

const ENTITIES: Record<string, string> = {
  '&nbsp;': ' ',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
  '&amp;': '&',
};

function withoutEntities(text: string): string {
  return text.replace(
    /&nbsp;|&lt;|&gt;|&quot;|&#39;|&amp;/g,
    (entity) => ENTITIES[entity] ?? entity,
  );
}
