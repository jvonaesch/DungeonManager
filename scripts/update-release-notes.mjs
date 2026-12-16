import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { createInterface } from 'node:readline/promises';
import { stdin, stdout } from 'node:process';

const repository = 'jvonaesch/DungeonManager';
const draftPath = new URL('./release-notes-draft.md', import.meta.url);
const dryRun = process.argv.includes('--dry-run');
const yes = process.argv.includes('--yes');

function runGh(args) {
  return execFileSync('gh', args, { encoding: 'utf8' }).trim();
}

function readDrafts(markdown) {
  const headings = [...markdown.matchAll(/^## (v\d+\.\d+\.\d+-(?:alpha|beta))\s*$/gm)];
  if (!headings.length) throw new Error('No release sections found in the draft file.');

  const drafts = new Map();
  for (const [index, heading] of headings.entries()) {
    const start = heading.index + heading[0].length;
    const end = headings[index + 1]?.index ?? markdown.length;
    const notes = markdown.slice(start, end).trim();
    if (!notes.includes('## Highlights') || !notes.includes('**Full Changelog**:')) {
      throw new Error(`Release notes for ${heading[1]} are missing a Highlights heading or changelog link.`);
    }
    drafts.set(heading[1], notes);
  }
  return drafts;
}

const drafts = readDrafts(await readFile(draftPath, 'utf8'));
console.log(`Prepared ${drafts.size} release-note updates for ${repository}:`);
for (const [tag, notes] of drafts) {
  console.log(`  ${tag} (${notes.length} characters)`);
}

if (dryRun) {
  console.log('\nPreview only; GitHub was not changed.');
  process.exit(0);
}

runGh(['auth', 'status', '--hostname', 'github.com']);
const remoteTags = new Set(
  runGh(['api', '--paginate', `repos/${repository}/releases?per_page=100`, '--jq', '.[].tag_name'])
    .split('\n')
    .filter(Boolean),
);
const missingTags = [...drafts.keys()].filter((tag) => !remoteTags.has(tag));
if (missingTags.length) {
  throw new Error(`These draft tags are not published releases: ${missingTags.join(', ')}`);
}

if (!yes) {
  if (!stdin.isTTY) {
    throw new Error('Run interactively to confirm, or pass --yes to approve all release edits.');
  }
  const prompt = createInterface({ input: stdin, output: stdout });
  const answer = await prompt.question(`Update all ${drafts.size} releases on GitHub? Type "yes" to continue: `);
  prompt.close();
  if (answer !== 'yes') {
    console.log('Cancelled; no releases were changed.');
    process.exit(0);
  }
}

for (const [tag, notes] of drafts) {
  runGh(['release', 'edit', tag, '--repo', repository, '--notes', notes]);
  console.log(`Updated ${tag}`);
}

for (const [tag, notes] of drafts) {
  const savedNotes = runGh(['api', `repos/${repository}/releases/tags/${tag}`, '--jq', '.body']);
  if (savedNotes !== notes) throw new Error(`GitHub returned different release notes for ${tag}.`);
}

console.log(`Verified all ${drafts.size} release-note updates.`);
