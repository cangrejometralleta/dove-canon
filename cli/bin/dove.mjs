#!/usr/bin/env node
import { runDoveCli } from '../src/commands.mjs';

const code = await runDoveCli(process.argv.slice(2));
process.exitCode = code;
