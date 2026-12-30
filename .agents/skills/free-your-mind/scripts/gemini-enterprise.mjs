import path from 'node:path';
import os from 'node:os';
import { createBrowserModel } from './gemini.mjs';

const ENTERPRISE_SESSION = 'free-your-mind-enterprise';
const ENTERPRISE_URL_ENV = 'FREE_YOUR_MIND_ENTERPRISE_URL';

export function createGeminiEnterpriseModel({
  runTool,
  workDir = path.join(os.homedir(), '.free-your-mind-enterprise'),
  threadUrl = process.env[ENTERPRISE_URL_ENV],
} = {}) {
  if (!threadUrl) {
    throw new Error(`${ENTERPRISE_URL_ENV} is required`);
  }
  return createBrowserModel({
    runTool,
    workDir,
    threadUrl,
    session: ENTERPRISE_SESSION,
  });
}
