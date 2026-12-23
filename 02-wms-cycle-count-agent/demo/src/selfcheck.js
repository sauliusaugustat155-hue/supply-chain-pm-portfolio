import { selfCheck } from './data.js';

const results = selfCheck();
let failed = 0;

console.log('═══ 动态抽盘 Agent · 业务规则自检 ═══\n');
for (const r of results) {
  if (!r.pass) failed++;
  const mark = r.pass ? '✓' : '✗';
  console.log(`  ${mark} ${r.name}${r.detail && !r.pass ? `  → ${r.detail}` : ''}`);
}

console.log(`\n${results.length - failed} / ${results.length} 通过`);
if (failed > 0) {
  console.error(`\n✗ ${failed} 项未通过`);
  process.exit(1);
}
console.log('✓ 全部通过');
