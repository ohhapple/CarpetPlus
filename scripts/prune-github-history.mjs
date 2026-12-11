const token = process.env.GITHUB_TOKEN;
const repository = process.env.GITHUB_REPOSITORY;
const currentRunId = process.env.GITHUB_RUN_ID || '';
const keepRuns = Math.max(1, Number(process.env.KEEP_WORKFLOW_RUNS) || 20);
const keepDeployments = Math.max(1, Number(process.env.KEEP_DEPLOYMENTS) || 5);
const dryRun = process.env.DRY_RUN === 'true';

if (!token || !repository) {
  throw new Error('GITHUB_TOKEN and GITHUB_REPOSITORY are required.');
}

const githubApiUrl = (process.env.GITHUB_API_URL || 'https://api.github.com').replace(/\/+$/, '');
const apiRoot = `${githubApiUrl}/repos/${repository}`;

async function api(pathname, options = {}) {
  const response = await fetch(`${apiRoot}${pathname}`, {
    ...options,
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'CarpetPlus-history-cleanup',
      ...options.headers,
    },
  });
  if (!response.ok) {
    throw new Error(`${options.method || 'GET'} ${pathname} returned ${response.status}`);
  }
  return response.status === 204 ? null : response.json();
}

async function listPages(pathname, collectionKey, maxPages = 20) {
  const items = [];
  for (let page = 1; page <= maxPages; page += 1) {
    const separator = pathname.includes('?') ? '&' : '?';
    const payload = await api(`${pathname}${separator}per_page=100&page=${page}`);
    const pageItems = Array.isArray(payload) ? payload : (payload[collectionKey] || []);
    items.push(...pageItems);
    if (pageItems.length < 100) {
      break;
    }
  }
  return items;
}

async function deleteResource(pathname, label) {
  if (dryRun) {
    console.log(`[dry-run] delete ${label}`);
    return;
  }
  await api(pathname, { method: 'DELETE' });
  console.log(`Deleted ${label}`);
}

const workflowRuns = (await listPages('/actions/runs', 'workflow_runs'))
  .filter((run) => run.status === 'completed')
  .sort((left, right) => (
    new Date(right.created_at).getTime() - new Date(left.created_at).getTime()
  ));

const oldRuns = workflowRuns
  .slice(keepRuns)
  .filter((run) => String(run.id) !== String(currentRunId));

let failures = 0;
for (const run of oldRuns) {
  try {
    await deleteResource(
      `/actions/runs/${run.id}`,
      `workflow run ${run.id} (${run.name || run.display_title || run.path})`,
    );
  } catch (error) {
    failures += 1;
    console.warn(`Unable to delete workflow run ${run.id}: ${error.message}`);
  }
}

const deployments = (await listPages(
  '/deployments?environment=github-pages',
  'deployments',
))
  .sort((left, right) => (
    new Date(right.created_at).getTime() - new Date(left.created_at).getTime()
  ));

const oldDeployments = deployments
  .slice(keepDeployments);

for (const deployment of oldDeployments) {
  try {
    await deleteResource(
      `/deployments/${deployment.id}`,
      `deployment ${deployment.id}`,
    );
  } catch (error) {
    failures += 1;
    console.warn(`Unable to delete deployment ${deployment.id}: ${error.message}`);
  }
}

console.log(
  `History cleanup inspected ${workflowRuns.length} runs and `
  + `${deployments.length} deployments; removed ${oldRuns.length} runs and `
  + `${oldDeployments.length} deployments${dryRun ? ' (dry run)' : ''}.`,
);

if (failures > 0) {
  throw new Error(`${failures} history cleanup operation(s) failed.`);
}
