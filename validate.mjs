#!/usr/bin/env node
// Validate a SeeRunTime model file (v1 or native) with the same parser as Library.
// Usage: node validate.mjs system.seeruntime.json   (Node.js 22.13 or newer)
import { readFile } from "node:fs/promises";
import { LIBRARY_LIMITS, parseLibraryPackage } from "./core/library-package.js";
const [path] = process.argv.slice(2);
if (!path) { console.error("Usage: node validate.mjs <system.seeruntime.json>"); process.exit(2); }
const bytes = await readFile(path);
if (bytes.byteLength > LIBRARY_LIMITS.bytes) { console.error("File exceeds the Library input limit"); process.exit(1); }
const result = parseLibraryPackage(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
if (!result.ok) { for (const error of result.errors) console.error(`${error.path || "/"}: ${error.message}`); process.exit(1); }
console.log(`Valid ${result.kind} document (${result.bytes} canonical bytes).`);
