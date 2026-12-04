import { pathToFileURL } from 'node:url';
import { setTimeout as sleep } from 'node:timers/promises';

export const delays = [0, 2, 5, 10, 20, 40].map(seconds => seconds * 1000);

export function validateExpected(name, id) {
  if (!/^github-pages-[1-9][0-9]*$/.test(name ?? '') || !/^[1-9][0-9]*$/.test(id ?? '')) {
    throw new Error('Missing or invalid build artifact name/ID. Re-run the build job, not only deployment.');
  }
}

export function inspectArtifacts(artifacts, name, id) {
  if (!Array.isArray(artifacts)) throw new Error('Invalid GitHub artifact metadata response.');
  const named = artifacts.filter(artifact => artifact.name === name);
  if (named.length > 1) throw new Error('Duplicate Pages artifact names; refusing ambiguous deployment.');
  if (!named.length) return false;
  const artifact = named[0];
  if (String(artifact.id) !== id) throw new Error('Artifact ID differs from the build output; refusing stale artifact.');
  if (artifact.expired) throw new Error('Expected artifact has expired. Re-run all jobs to regenerate it.');
  if (!Number.isFinite(artifact.size_in_bytes) || artifact.size_in_bytes <= 0) throw new Error('Expected artifact is empty or has invalid size.');
  return true;
}

export async function waitForArtifact({ name, id, list, pause = sleep, log = console.log, intervals = delays }) {
  validateExpected(name, id);
  for (let attempt = 0; attempt < intervals.length; attempt++) {
    await pause(intervals[attempt]);
    let artifacts;
    try {
      artifacts = await list();
    } catch (error) {
      if (error?.retryable !== true) throw error;
      log('Artifact metadata request temporarily failed (attempt ' + (attempt + 1) + ').');
      continue;
    }
    if (inspectArtifacts(artifacts, name, id)) {
      log('Verified artifact ' + name + ' (ID ' + id + ') in this workflow run.');
      return;
    }
    log('Expected artifact not yet visible (attempt ' + (attempt + 1) + ').');
  }
  throw new Error('Expected Pages artifact was not visible after bounded metadata retries. No deployment was attempted.');
}

async function main() {
  const { GH_TOKEN, GITHUB_API_URL, GITHUB_REPOSITORY, GITHUB_RUN_ID, EXPECTED_ARTIFACT_NAME: name, EXPECTED_ARTIFACT_ID: id } = process.env;
  validateExpected(name, id);
  if (!GH_TOKEN || !GITHUB_API_URL || !GITHUB_REPOSITORY || !GITHUB_RUN_ID) throw new Error('Missing GitHub Actions metadata credentials.');
  const url = new URL(GITHUB_API_URL + '/repos/' + GITHUB_REPOSITORY + '/actions/runs/' + GITHUB_RUN_ID + '/artifacts');
  url.searchParams.set('name', name);
  url.searchParams.set('per_page', '100');
  await waitForArtifact({ name, id, list: async () => {
    let response;
    try {
      response = await fetch(url, { headers: { Authorization: 'Bearer ' + GH_TOKEN, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' }, signal: AbortSignal.timeout(10000) });
    } catch {
      throw Object.assign(new Error('Artifact metadata network failure'), { retryable: true });
    }
    if (!response.ok) {
      throw Object.assign(new Error('Artifact metadata API returned HTTP ' + response.status), {
        retryable: response.status === 404 || response.status === 429 || response.status >= 500
      });
    }
    const result = await response.json();
    if (result.total_count > 100) throw new Error('Unexpected number of artifact matches; refusing ambiguous deployment.');
    return result.artifacts;
  } });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch(error => { console.error(error.message); process.exitCode = 1; });
}
