#!/usr/bin/env node
// ============================================================
// List the SQL statements of old migrations that no migration in
// the migrations folder contains any more.
//
// `prisma migrate dev` writes only what schema.prisma describes.
// CHECK constraints, partial indexes, views, functions and data
// steps were written by hand, so when scripts/rebase-migrations.sh
// has to regenerate a branch migration, they are gone. This prints
// each of them, so they can be added back to the new migration.
// A statement some migration in the folder still has (the new one,
// or one on main that did the same) is not missing.
//
// Usage:
//   node scripts/find-missing-migration-sql.js <migrations-dir> <old.sql>...
//
// Exit code: 0 = nothing missing, 3 = something missing, 1 = error.
// ============================================================
const fs = require('fs');
const path = require('path');

const PREVIEW_LENGTH = 160;

// Splits SQL into statements on `;`, skipping comments, quoted strings,
// quoted identifiers and dollar-quoted bodies (functions, DO blocks).
function splitStatements(sql) {
  const statements = [];
  let current = '';
  let i = 0;
  while (i < sql.length) {
    const rest = sql.slice(i);
    if (rest.startsWith('--')) {
      const end = sql.indexOf('\n', i);
      i = end === -1 ? sql.length : end + 1;
      current += ' ';
      continue;
    }
    if (rest.startsWith('/*')) {
      const end = sql.indexOf('*/', i + 2);
      i = end === -1 ? sql.length : end + 2;
      current += ' ';
      continue;
    }
    const dollarTag = rest.match(/^\$[A-Za-z0-9_]*\$/);
    if (dollarTag) {
      const end = sql.indexOf(dollarTag[0], i + dollarTag[0].length);
      const stop = end === -1 ? sql.length : end + dollarTag[0].length;
      current += sql.slice(i, stop);
      i = stop;
      continue;
    }
    const char = sql[i];
    if (char === "'" || char === '"') {
      let end = i + 1;
      while (end < sql.length) {
        if (sql[end] === char && sql[end + 1] === char) end += 2;
        else if (sql[end] === char) break;
        else end += 1;
      }
      current += sql.slice(i, end + 1);
      i = end + 1;
      continue;
    }
    if (char === ';') {
      statements.push(current);
      current = '';
    } else {
      current += char;
    }
    i += 1;
  }
  statements.push(current);
  return statements.map(normalize).filter(Boolean);
}

function normalize(statement) {
  return statement.replace(/\s+/g, ' ').trim();
}

function preview(text) {
  return text.length > PREVIEW_LENGTH
    ? `${text.slice(0, PREVIEW_LENGTH)}...`
    : text;
}

// The expression inside `CHECK (...)`, balancing nested parentheses.
function checkExpressions(statement) {
  const expressions = [];
  const pattern = /\bCHECK\s*\(/gi;
  let match;
  while ((match = pattern.exec(statement))) {
    let depth = 1;
    let end = match.index + match[0].length;
    while (end < statement.length && depth > 0) {
      if (statement[end] === '(') depth += 1;
      if (statement[end] === ')') depth -= 1;
      end += 1;
    }
    expressions.push(
      statement.slice(match.index, end).replace(/^CHECK\s*/i, 'CHECK '),
    );
  }
  return expressions;
}

// One line saying what the statement is, in the words a reviewer looks for.
function describe(statement) {
  const checks = checkExpressions(statement);
  if (checks.length > 0) {
    const constraint = statement.match(
      /^ALTER TABLE (\S+) ADD CONSTRAINT (\S+) CHECK/i,
    );
    const where = constraint ? ` (${constraint[2]} on ${constraint[1]})` : '';
    return checks.map(preview).join('; ') + where;
  }
  const partialIndex = statement.match(
    /^CREATE (?:UNIQUE )?INDEX (\S+) .*? WHERE (.*)$/i,
  );
  if (partialIndex)
    return `partial index ${partialIndex[1]} WHERE ${preview(partialIndex[2])}`;
  const view = statement.match(
    /^CREATE (?:OR REPLACE )?(?:MATERIALIZED )?VIEW (\S+)/i,
  );
  if (view) return `view ${view[1]}`;
  const routine = statement.match(
    /^CREATE (?:OR REPLACE )?(FUNCTION|PROCEDURE|TRIGGER) (\S+?)(?:\(|\s|$)/i,
  );
  if (routine) return `${routine[1].toLowerCase()} ${routine[2]}`;
  if (/^DO\b/i.test(statement)) return `DO block: ${preview(statement)}`;
  if (/^(INSERT|UPDATE|DELETE|WITH)\b/i.test(statement))
    return `data step: ${preview(statement)}`;
  return `statement: ${preview(statement)}`;
}

function main() {
  const [migrationsDir, ...oldFiles] = process.argv.slice(2);
  if (!migrationsDir || oldFiles.length === 0) {
    console.error(
      'Usage: node scripts/find-missing-migration-sql.js <migrations-dir> <old.sql>...',
    );
    process.exit(1);
  }

  const known = new Set(
    fs
      .readdirSync(migrationsDir)
      .map((dir) => path.join(migrationsDir, dir, 'migration.sql'))
      .filter((file) => fs.existsSync(file))
      .flatMap((file) => splitStatements(fs.readFileSync(file, 'utf8'))),
  );
  let missingCount = 0;
  for (const oldFile of oldFiles) {
    const missing = splitStatements(fs.readFileSync(oldFile, 'utf8')).filter(
      (statement) => !known.has(statement),
    );
    if (missing.length === 0) continue;
    missingCount += missing.length;
    console.log(`From ${oldFile}:`);
    for (const statement of missing)
      console.log(`  missing ${describe(statement)}`);
  }

  if (missingCount === 0) {
    console.log(
      'Every statement of the old migrations is still in a migration.',
    );
    return;
  }
  process.exit(3);
}

main();
