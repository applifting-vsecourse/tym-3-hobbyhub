#!/usr/bin/env node
// ============================================================
// List the hand-written SQL statements of old migrations that no
// migration in the migrations folder contains any more.
//
// `prisma migrate dev` writes only what schema.prisma describes.
// CHECK constraints, partial indexes, views, functions and data
// steps were written by hand, so when scripts/rebase-migrations.sh
// has to regenerate a branch migration, they are gone. This prints
// each of them, so they can be added back to the new migration.
// A statement some migration in the folder still has (the new one,
// or one on main that did the same) is not missing, and neither is
// DDL Prisma writes itself: the new migration has it in its own form.
// Dropping or renaming a hand-written CHECK or index counts as
// hand-written.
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

// The text inside the parentheses that open at `open`, nested ones included.
function balanced(text, open) {
  let depth = 0;
  for (let end = open; end < text.length; end += 1) {
    if (text[end] === '(') depth += 1;
    if (text[end] === ')') depth -= 1;
    if (depth === 0) return text.slice(open + 1, end);
  }
  return text.slice(open + 1);
}

// An index on an expression (`lower("name")`) rather than on plain columns.
function isExpressionIndex(statement) {
  const on = statement.match(
    /^CREATE (?:UNIQUE )?INDEX .*? ON \S+?\s*(?:USING \S+\s*)?\(/i,
  );
  return on !== null && balanced(statement, on[0].length - 1).includes('(');
}

// Names of the constraints and indexes some statement creates by hand: CHECK
// constraints, partial and expression indexes. Dropping or renaming one of
// them is hand-written too, though the statement itself looks like Prisma's.
function handWrittenNames(statements) {
  const names = new Set();
  for (const statement of statements) {
    for (const match of statement.matchAll(
      /CONSTRAINT ("[^"]+"|\S+) CHECK\b/gi,
    )) {
      names.add(match[1]);
    }
    const index = statement.match(
      /^CREATE (?:UNIQUE )?INDEX (?:IF NOT EXISTS )?("[^"]+"|\S+)/i,
    );
    if (index && (/ WHERE /i.test(statement) || isExpressionIndex(statement)))
      names.add(index[1]);
  }
  return names;
}

// Prisma's own names end like this; a dropped name found nowhere else and
// ending otherwise was most likely written by hand.
const PRISMA_NAME = /_(pkey|fkey|key|idx)"?$/;

function isHandWrittenName(name, names) {
  return names.has(name) || !PRISMA_NAME.test(name);
}

// One line saying what a hand-written statement is, in the words a reviewer
// looks for; null for the DDL Prisma writes itself from schema.prisma (tables,
// columns, keys, plain indexes, enums), which the new migration has in its own
// form, e.g. a CREATE TABLE and a later ADD COLUMN merged into one CREATE TABLE.
function describe(statement, names) {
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
  if (isExpressionIndex(statement))
    return `expression index: ${preview(statement)}`;
  const view = statement.match(
    /^(CREATE (?:OR REPLACE )?|DROP )(?:MATERIALIZED )?VIEW (?:IF EXISTS )?(\S+)/i,
  );
  if (view)
    return `${/^DROP/i.test(view[1]) ? 'drop of view' : 'view'} ${view[2]}`;
  const routine = statement.match(
    /^(CREATE (?:OR REPLACE )?|DROP )(FUNCTION|PROCEDURE|TRIGGER) (?:IF EXISTS )?(\S+?)(?:\(|\s|$)/i,
  );
  if (routine) {
    const kind = routine[2].toLowerCase();
    return `${/^DROP/i.test(routine[1]) ? `drop of ${kind}` : kind} ${routine[3]}`;
  }
  // Prisma drops and re-adds instead of renaming; a rename keeps the data.
  if (
    /^ALTER TABLE \S+ RENAME (COLUMN |TO )|^ALTER TYPE \S+ RENAME VALUE/i.test(
      statement,
    )
  ) {
    return `rename: ${preview(statement)}`;
  }
  // Prisma converts a column type only as "col"::text::"new_type".
  const using = statement.match(/\bUSING (\(.*)$/i);
  if (
    using &&
    /\bALTER COLUMN\b/i.test(statement) &&
    !/^\("[^"]+"::text::"[^"]+"\)$/.test(using[1])
  ) {
    return `type conversion: ${preview(statement)}`;
  }
  if (/^DO\b/i.test(statement)) return `DO block: ${preview(statement)}`;
  if (/^CREATE (TEMP|TEMPORARY) TABLE\b/i.test(statement)) {
    return `data step: ${preview(statement)}`;
  }
  if (/^(INSERT|UPDATE|DELETE|WITH|MERGE|TRUNCATE|COPY)\b/i.test(statement)) {
    return `data step: ${preview(statement)}`;
  }
  if (
    /^(CREATE EXTENSION|COMMENT ON|GRANT|REVOKE|CREATE POLICY)\b/i.test(
      statement,
    )
  ) {
    return `statement: ${preview(statement)}`;
  }
  if (/\b(ENABLE|DISABLE|FORCE) ROW LEVEL SECURITY\b/i.test(statement)) {
    return `statement: ${preview(statement)}`;
  }
  if (
    /^(SELECT|CREATE SEQUENCE|ALTER SEQUENCE|DROP SEQUENCE)\b/i.test(statement)
  ) {
    return `statement: ${preview(statement)}`;
  }
  const dropped = statement.match(
    /^(?:ALTER TABLE \S+ (?:DROP|RENAME) CONSTRAINT|DROP INDEX|ALTER INDEX)(?: IF EXISTS)? ("[^"]+"|\S+)/i,
  );
  if (dropped && isHandWrittenName(dropped[1], names)) {
    return `${/RENAME|ALTER INDEX/i.test(statement) ? 'rename' : 'drop'} of ${dropped[1]}: ${preview(statement)}`;
  }
  return null;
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
  const oldStatements = oldFiles.map((file) =>
    splitStatements(fs.readFileSync(file, 'utf8')),
  );
  const names = handWrittenNames([...known, ...oldStatements.flat()]);
  let missingCount = 0;
  oldFiles.forEach((oldFile, i) => {
    const missing = oldStatements[i]
      .filter((statement) => !known.has(statement))
      .map((statement) => describe(statement, names))
      .filter(Boolean);
    if (missing.length === 0) return;
    missingCount += missing.length;
    console.log(`From ${oldFile}:`);
    for (const description of missing) console.log(`  missing ${description}`);
  });

  if (missingCount === 0) {
    console.log(
      'Every hand-written statement of the old migrations is still in a migration.',
    );
    return;
  }
  process.exit(3);
}

main();
