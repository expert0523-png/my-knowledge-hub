#!/usr/bin/env node
/**
 * Scans local Antigravity skill directories and generates
 * public/local-skills-export.json for 1-click import in MingHub Skill Board.
 */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const home = os.homedir();
const roots = [
  { dir: path.join(home, '.gemini/config/skills'), source: '個人自訂', category: '工作流與偏好' },
  { dir: path.join(home, '.gemini/antigravity-cli/builtin/skills'), source: '內建核心', category: '系統與協作' },
];

const pluginsDir = path.join(home, '.gemini/config/plugins');
if (fs.existsSync(pluginsDir)) {
  for (const plugin of fs.readdirSync(pluginsDir)) {
    const pSkills = path.join(pluginsDir, plugin, 'skills');
    if (fs.existsSync(pSkills)) {
      roots.push({ dir: pSkills, source: `外掛 (${plugin})`, category: plugin.includes('stitch') ? 'Stitch 設計與建置' : '外掛工具' });
    }
  }
}

function parseFrontmatter(content) {
  const match = content.match(/^---\n([\s\S]*?)\n---/);
  if (!match) return {};
  const fm = {};
  let currentKey = null;
  for (const line of match[1].split('\n')) {
    const kv = line.match(/^([a-zA-Z0-9_-]+):\s*(.*)$/);
    if (kv) {
      currentKey = kv[1];
      const val = kv[2].trim();
      fm[currentKey] = val === '>-' || val === '|' ? '' : val.replace(/^["']|["']$/g, '');
    } else if (currentKey && /^\s+/.test(line)) {
      fm[currentKey] = (fm[currentKey] ? fm[currentKey] + ' ' : '') + line.trim();
    }
  }
  return fm;
}

const exported = [];
for (const root of roots) {
  if (!fs.existsSync(root.dir)) continue;
  for (const entry of fs.readdirSync(root.dir)) {
    const skillFile = path.join(root.dir, entry, 'SKILL.md');
    if (!fs.existsSync(skillFile)) continue;
    const raw = fs.readFileSync(skillFile, 'utf-8');
    const fm = parseFrontmatter(raw);
    const name = fm.name || entry;
    exported.push({
      id: `local-${name.replace(/[^a-zA-Z0-9_-]/g, '-')}`,
      name,
      category: root.category,
      source: root.source,
      description: fm.description || '無描述',
      triggerHint: `請套用 ${name} skill`,
      path: skillFile,
      favorite: root.source === '個人自訂',
      updatedAt: Date.now(),
    });
  }
}

const outPath = path.resolve(process.cwd(), 'public/local-skills-export.json');
fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, JSON.stringify({ exportedAt: new Date().toISOString(), count: exported.length, skills: exported }, null, 2));
console.log(`Exported ${exported.length} local skills -> ${outPath}`);
