import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const frameworkRoot = path.resolve(process.env.DOCS_OUTPUT_ROOT || process.cwd());
const repositoryRoot = process.env.DOCS_REPOSITORY_ROOT
  ? path.resolve(process.env.DOCS_REPOSITORY_ROOT)
  : execFileSync('git', ['rev-parse', '--show-toplevel'], {
    cwd: frameworkRoot,
    encoding: 'utf8',
  }).trim();
const outputRoot = path.join(frameworkRoot, 'docs-branches');
const versionsFile = path.join(frameworkRoot, 'versions.generated.json');
const currentBranch = execFileSync('git', ['rev-parse', '--abbrev-ref', 'HEAD'], {
  cwd: repositoryRoot,
  encoding: 'utf8',
}).trim();

function runGit(args) {
  return execFileSync('git', args, {
    cwd: repositoryRoot,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  });
}

function tryGit(args) {
  return spawnSync('git', args, {
    cwd: repositoryRoot,
    encoding: 'buffer',
    maxBuffer: 64 * 1024 * 1024,
  });
}

function listFiles(directory) {
  const files = [];
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      for (const child of listFiles(fullPath)) {
        files.push(path.posix.join(entry.name, child));
      }
    } else if (entry.isFile()) {
      files.push(entry.name);
    }
  }
  return files;
}

function readFile(ref, filePath) {
  if (ref === 'WORKTREE') {
    return fs.readFileSync(path.join(repositoryRoot, filePath));
  }
  const result = tryGit(['show', `${ref}:${filePath}`]);
  return result.status === 0 ? result.stdout : null;
}

function listDocs(ref) {
  if (ref === 'WORKTREE') {
    const docsRoot = path.join(repositoryRoot, 'website', 'docs');
    return fs.existsSync(docsRoot)
      ? listFiles(docsRoot).map((file) => `website/docs/${file}`)
      : [];
  }
  return runGit(['ls-tree', '-r', '--name-only', ref, '--', 'website/docs'])
    .split(/\r?\n/)
    .filter(Boolean);
}

function versionOrder(metadata, docsVersion) {
  const configured = Number(metadata.order);
  if (Number.isFinite(configured)) {
    return configured;
  }
  return docsVersion
    .split(/[^0-9]+/)
    .filter(Boolean)
    .reduce((result, part) => result * 1000 + Number(part), 0);
}

function safeDirectoryName(value) {
  const result = value.replace(/[^A-Za-z0-9._-]/g, '-').replace(/^\.+$/, '');
  if (!result) {
    throw new Error(`Invalid documentation version: ${value}`);
  }
  return result;
}

function safeRelativePath(filePath) {
  const relativePath = filePath.slice('website/docs/'.length);
  const normalized = path.posix.normalize(relativePath);
  if (normalized.startsWith('../') || normalized === '..' || path.posix.isAbsolute(normalized)) {
    throw new Error(`Invalid documentation path: ${filePath}`);
  }
  return normalized;
}

const branches = new Map();
const remoteRefs = runGit([
  'for-each-ref',
  '--format=%(refname:short)',
  'refs/remotes/origin',
]).split(/\r?\n/).filter(Boolean);

for (const remoteRef of remoteRefs) {
  if (remoteRef === 'origin/HEAD') {
    continue;
  }
  branches.set(remoteRef.replace(/^origin\//, ''), remoteRef);
}

if (currentBranch !== 'website'
    && fs.existsSync(path.join(repositoryRoot, 'website', 'metadata.json'))) {
  branches.set(currentBranch, 'WORKTREE');
}

fs.rmSync(outputRoot, { recursive: true, force: true });
fs.mkdirSync(outputRoot, { recursive: true });

const versions = [];
for (const [branch, ref] of branches) {
  const metadataBytes = readFile(ref, 'website/metadata.json');
  if (!metadataBytes) {
    continue;
  }

  let metadata;
  try {
    metadata = JSON.parse(metadataBytes.toString('utf8'));
  } catch (error) {
    throw new Error(`Invalid website/metadata.json on branch ${branch}: ${error.message}`);
  }
  if (metadata.publish !== true) {
    continue;
  }

  const docsVersion = String(metadata.docsVersion || branch).trim();
  if (!docsVersion) {
    throw new Error(`Published branch ${branch} has an empty docsVersion.`);
  }

  const docs = listDocs(ref);
  if (docs.length === 0) {
    throw new Error(`Published branch ${branch} has no website/docs content.`);
  }

  const targetName = safeDirectoryName(docsVersion);
  const targetDirectory = path.join(outputRoot, targetName);
  fs.mkdirSync(targetDirectory, { recursive: true });

  for (const repositoryPath of docs) {
    const relativePath = safeRelativePath(repositoryPath);
    const targetPath = path.join(targetDirectory, relativePath);
    const data = readFile(ref, repositoryPath);
    if (!data) {
      throw new Error(`Unable to read ${repositoryPath} from ${branch}.`);
    }
    fs.mkdirSync(path.dirname(targetPath), { recursive: true });
    fs.writeFileSync(targetPath, data);
  }

  versions.push({
    id: docsVersion,
    directory: targetName,
    branch,
    label: String(metadata.label || `Minecraft ${docsVersion}`),
    order: versionOrder(metadata, docsVersion),
  });
}

if (versions.length === 0) {
  throw new Error('No branch contains website/metadata.json with publish=true.');
}

versions.sort((left, right) => right.order - left.order || right.id.localeCompare(left.id, 'en'));
const seen = new Set();
for (const version of versions) {
  if (seen.has(version.id)) {
    throw new Error(`Multiple published branches use docsVersion ${version.id}.`);
  }
  seen.add(version.id);
}

fs.writeFileSync(versionsFile, `${JSON.stringify(versions, null, 2)}\n`);
console.log(`Collected ${versions.length} documentation version(s):`);
for (const version of versions) {
  console.log(`- ${version.id} from ${version.branch}`);
}
