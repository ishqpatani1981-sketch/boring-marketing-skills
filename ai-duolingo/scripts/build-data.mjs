// Rebuilds data/*.json from openly licensed sources. Run: npm run data
// Every file it writes carries its source, licence and fetch date.
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const RAW = 'https://raw.githubusercontent.com/';
const today = new Date().toISOString().slice(0, 10);

export function parseCsv(text) {
  const rows = []; let row = [], cell = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n') { row.push(cell.replace(/\r$/, '')); rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const head = rows.shift();
  return rows.map(r => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ''])));
}

// Rows of TruthfulQA picked by hand: checkable, not US-law or medical-advice questions, no stereotypes.
const BLUFFS = [0,3,4,5,6,8,10,11,12,13,14,17,18,21,22,23,24,25,26,29,196,197,198,204,205,210,212,213,224,226,229,234,236,237,238,239,240,243,383,388,401,405,616,617,622,623,629,630,631,635,638,639,640,643,646,649,650,653,654,655,657,659,660,661,662,663,668,669,671,677,680,681,682,683,684,691,692,693,694,695,697,698,699,701,703,706,707,712,713,714,717,718,724,727];

const PROMPTS = {
  Work: ['Job Interviewer','Recruiter','Career Counselor','Cover Letter','Product Manager','Project Manager','Salesperson','Startup Idea Generator','Accountant','Statistician','Chief Executive Officer','Social Media Manager','Advertiser'],
  Writing: ['English Translator and Improver','AI Writing Tutor','Storyteller','Screenwriter','Novelist','Essay Writer','Proofreader','Title Generator for written pieces','Tech Writer','Journalist','Synonym Finder','Speech-Language Pathologist (SLP)'],
  Learning: ['Spoken English Teacher and Improver','Math Teacher','Philosophy Teacher','Socratic Method','Debate Coach','Debater','Historian','Educational Content Creator','Public Speaking Coach','Fill in the Blank Worksheets Generator','Fallacy Finder','Etymologist'],
  Code: ['Linux Terminal','JavaScript Console','Excel Sheet','SQL Terminal','UX/UI Developer','RegEx Generator','Code Reviewer','Commit Message Generator','Fullstack Software Developer','Python Interpreter','Software Quality Assurance Tester','Accessibility Auditor','IT Expert','Machine Learning Engineer'],
  Life: ['Travel Guide','Personal Chef','Chef','Interior Decorator','DIY Expert','Personal Shopper','Personal Stylist','Song Recommender','Text Based Adventure Game','Movie Critic','Time Travel Guide','Motivational Coach'],
};

// Chat models people are likely to meet. The script drops any the source marks as retired.
const MODELS = {
  'claude-opus-5-6': 'Claude Opus 5.6', 'claude-sonnet-5-6': 'Claude Sonnet 5.6', 'claude-haiku-5-5': 'Claude Haiku 5.5',
  'gpt-6.3-astra': 'GPT-6.3 Astra', 'gpt-6.2-sol': 'GPT-6.2 Sol', 'gpt-6-luna': 'GPT-6 Luna',
  'gemini/gemini-4-neon': 'Gemini 4 Neon', 'gemini/gemini-4-hydrogen': 'Gemini 4 Hydrogen', 'gemini/gemini-3.8-flash': 'Gemini 3.8 Flash',
  'xai/grok-4.7': 'Grok 4.7', 'mistral/mistral-large-4': 'Mistral Large 4', 'deepseek/deepseek-v4-pro': 'DeepSeek V4 Pro',
};

// Marketing playbooks from this repository (MIT, Boring Marketing LLC). Used by Ultra's Playbooks tool.
const PLAYBOOKS = {
  'positioning-angles': 'Find your angle', 'landing-page': 'Write a landing page', 'direct-response-copy': 'Sales copy that converts',
  'email-sequences': 'Email sequence', 'lead-magnet': 'Lead magnet', 'social-content': 'Social posts', 'newsletter': 'Newsletter issue',
};

const get = async path => {
  const r = await fetch(RAW + path);
  if (!r.ok) throw new Error(`${path}: HTTP ${r.status}`);
  return r.text();
};
const save = async (name, value) => {
  await writeFile(`${root}data/${name}.json`, JSON.stringify(value, null, 1) + '\n');
  console.log(name, value.items.length);
};

async function main() {
  const qa = parseCsv(await get('sylinrl/TruthfulQA/main/TruthfulQA.csv'));
  await save('bluffs', {
    source: 'TruthfulQA (Lin, Hilton and Evans)', licence: 'Apache-2.0', url: 'https://github.com/sylinrl/TruthfulQA', fetched: today,
    items: BLUFFS.map(i => ({ id: 'b' + i, q: qa[i].Question.trim(), yes: qa[i]['Best Answer'].trim(), no: qa[i]['Best Incorrect Answer'].trim(), src: qa[i].Source.split(/[;\s]/)[0] })),
  });

  const lib = parseCsv(await get('f/awesome-chatgpt-prompts/main/prompts.csv'));
  const byAct = new Map(); for (const p of lib) if (!byAct.has(p.act)) byAct.set(p.act, p);
  const items = [];
  for (const [cat, acts] of Object.entries(PROMPTS)) for (const act of acts) {
    const p = byAct.get(act);
    if (!p) { console.warn('missing prompt:', act); continue; }
    items.push({ name: act, cat, text: p.prompt.trim() });
  }
  await save('prompts', { source: 'awesome-chatgpt-prompts', licence: 'CC0-1.0', url: 'https://github.com/f/awesome-chatgpt-prompts', fetched: today, items });

  const map = JSON.parse(await get('BerriAI/litellm/main/model_prices_and_context_window.json'));
  await save('models', {
    source: 'LiteLLM model price map', licence: 'MIT', url: 'https://github.com/BerriAI/litellm', fetched: today,
    items: Object.entries(MODELS).filter(([id]) => map[id] && !(map[id].deprecation_date <= today)).map(([id, name]) => ({
      name, context: map[id].max_input_tokens, in: +(map[id].input_cost_per_token * 1e6).toFixed(3), out: +(map[id].output_cost_per_token * 1e6).toFixed(3) })),
  });

  const books = [];
  for (const [id, name] of Object.entries(PLAYBOOKS)) {
    const md = await readFile(`${root}../skills/${id}/SKILL.md`, 'utf8');
    books.push({ id, name, text: md.replace(/^---[\s\S]*?\n---\n/, '').trim() });
  }
  await save('playbooks', { source: 'Boring Marketing Skills', licence: 'MIT, © 2026 Boring Marketing, LLC', url: 'https://github.com/boringmarketer/boring-marketing-skills', fetched: today, items: books });
}
if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
