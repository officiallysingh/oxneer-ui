#!/usr/bin/env node
/**
 * A mail server that keeps every message as a file and sends nothing on.
 *
 * The backend is started with its mail settings pointing here (see backend.mjs), so
 * the codes and mailed passwords of test users can be read, and no test mail leaves
 * this machine.
 *
 * Usage: node scripts/mail-sink.mjs <folder> [port]
 * Each message becomes <folder>/<time>-<number>-<recipient>.eml, raw as received.
 */
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';

const folder = path.resolve(process.argv[2] ?? '.backend/mail');
const port = Number(process.argv[3] ?? 2525);
const END_OF_MESSAGE = '\r\n.\r\n';

fs.mkdirSync(folder, { recursive: true });
let received = 0;

function fileNameFor(recipient) {
  received += 1;
  const safeRecipient = recipient.replace(/[^a-zA-Z0-9@._-]/g, '_');
  return `${Date.now()}-${String(received).padStart(4, '0')}-${safeRecipient}.eml`;
}

/** SMTP doubles a leading dot of a line; undo that. */
function withoutDotStuffing(message) {
  return message.replace(/\r\n\.\./g, '\r\n.');
}

function handleConnection(socket) {
  let buffer = '';
  let message = null; // null while reading commands, a string while reading a message
  let recipients = [];
  const reply = (line) => socket.write(`${line}\r\n`);

  function storeMessage(raw) {
    const name = fileNameFor(recipients[0] ?? 'unknown');
    fs.writeFileSync(path.join(folder, name), withoutDotStuffing(raw), 'latin1');
    console.log(`${new Date().toISOString()} ${name}`);
  }

  function handleCommand(line) {
    const command = line.slice(0, 4).toUpperCase();
    if (command === 'RCPT') {
      recipients.push(line.replace(/^.*<([^>]*)>.*$/, '$1'));
      return reply('250 OK');
    }
    if (command === 'DATA') {
      message = '';
      return reply('354 End the message with a line holding only a dot');
    }
    if (command === 'QUIT') {
      reply('221 Bye');
      return socket.end();
    }
    return reply('250 OK'); // EHLO, HELO, MAIL FROM, RSET, NOOP
  }

  function readBuffer() {
    for (;;) {
      if (message !== null) {
        const end = buffer.indexOf(END_OF_MESSAGE);
        if (end < 0) return;
        storeMessage(message + buffer.slice(0, end));
        buffer = buffer.slice(end + END_OF_MESSAGE.length);
        message = null;
        recipients = [];
        reply('250 OK');
        continue;
      }
      const lineEnd = buffer.indexOf('\r\n');
      if (lineEnd < 0) return;
      const line = buffer.slice(0, lineEnd);
      buffer = buffer.slice(lineEnd + 2);
      handleCommand(line);
    }
  }

  reply('220 localhost mail sink');
  socket.setEncoding('latin1'); // keep the bytes as they are; the reader decodes
  socket.on('data', (chunk) => {
    buffer += chunk;
    readBuffer();
  });
  socket.on('error', () => {});
}

net.createServer(handleConnection).listen(port, '127.0.0.1', () => {
  console.log(`Mail sink on 127.0.0.1:${port}, writing to ${folder}`);
});
