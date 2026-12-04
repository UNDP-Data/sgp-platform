import type { FullConfig, FullResult, Reporter, Suite, TestCase, TestResult } from '@playwright/test/reporter';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const output = process.env.SGP_VISUAL_OUTPUT ? path.resolve(process.env.SGP_VISUAL_OUTPUT) : path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../testing/visual-2026-10-22');
const escape = (value: unknown) => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]!));
type RecordItem = { test: string; project: string; status: string; durationMs: number; errors: string[]; capture?: { id: string; title: string; family: string; actor: string; route: string; screenshots: string[]; axeFile: string; checks: { noPageOverflow: boolean; accessibility: { violationCount: number; incompleteCount: number }; runtimeErrors: string[] } } };

export default class VisualReporter implements Reporter {
  private records: RecordItem[] = [];
  private plan: unknown[] = [];
  onBegin(_config: FullConfig, suite: Suite) {
    mkdirSync(output, { recursive: true });
    this.plan = suite.allTests().map(test => ({ test: test.title, project: test.parent.project()?.name, ...JSON.parse(test.annotations.find(value => value.type === 'visual-scenario')?.description || '{}') }));
    writeFileSync(path.join(output, 'coverage-plan.json'), JSON.stringify({ scope: 'Core and Core public publishing; excludes retained KLP', scenarios: this.plan }, null, 2));
  }
  onTestEnd(test: TestCase, result: TestResult) {
    const attachment = result.attachments.find(value => value.name === 'visual-capture');
    this.records.push({ test: test.title, project: test.parent.project()?.name || '', status: result.status, durationMs: result.duration,
      errors: result.errors.map(error => error.message || String(error)), capture: attachment?.body ? JSON.parse(attachment.body.toString()) : undefined });
  }
  onEnd(result: FullResult) {
    const executed = this.records.filter(record => record.status !== 'skipped');
    const captures = this.records.filter(record => record.capture);
    const status = executed.length ? result.status : 'not-run';
    const manifest = { generatedAt: new Date().toISOString(), status, mode: executed.length ? 'executed' : 'discovery-only', scope: 'Core, /updates and Core public articles only', storage: 'Disposable temporary SQLite; no live review database',
      viewportPolicy: 'Desktop and mobile for every screen/dialog family; tablet for selected layout transitions',
      summary: { planned: this.plan.length, executed: executed.length, captured: captures.length, passed: executed.filter(record => record.status === 'passed').length, failed: executed.filter(record => record.status !== 'passed').length, skipped: this.records.length - executed.length }, records: this.records };
    writeFileSync(path.join(output, 'manifest.json'), JSON.stringify(manifest, null, 2));
    const lines = ['# Core visual review', '', `Run: **${status}**. ${captures.length} captured scenarios; ${manifest.summary.passed} passed; ${manifest.summary.failed} failed.${executed.length ? '' : ' Coverage discovery only; the browser suite has not been executed.'}`, '',
      'Screenshots are review evidence, not pixel-perfect baseline approvals. Accessibility incomplete items require manual review; PDF/audio/video native controls also need manual review. All data came from a disposable synthetic database.', '',
      '| View | Screen | Actor | Result | Evidence |', '|---|---|---|---|---|',
      ...this.records.map(record => `| ${record.project} | ${record.capture?.title || record.test} | ${record.capture?.actor || '—'} | ${record.status} | ${record.capture ? `[Screenshot](${record.capture.screenshots[0]}) · [Accessibility](${record.capture.axeFile})` : 'No capture; see manifest error'} |`), '',
      'Open index.html for a filterable visual gallery. manifest.json records checks and failures; coverage-plan.json records the intended route/role coverage.', ''];
    writeFileSync(path.join(output, 'README.md'), lines.join('\n'));
    const cards = this.records.map(record => `<article data-filter="${escape(`${record.project} ${record.capture?.family || ''} ${record.status} ${record.capture?.actor || ''}`)}"><div class="meta"><strong>${escape(record.capture?.title || record.test)}</strong><span>${escape(record.project)} · ${escape(record.capture?.actor || '')} · <b>${escape(record.status)}</b></span></div>${record.capture ? `<code>${escape(record.capture.route)}</code><p>Accessibility: ${record.capture.checks.accessibility.violationCount} violations, ${record.capture.checks.accessibility.incompleteCount} manual checks · Width: ${record.capture.checks.noPageOverflow ? 'pass' : 'overflow'} · <a href="${escape(record.capture.axeFile)}">Full accessibility evidence</a></p>${record.capture.screenshots.map(file => `<a href="${escape(file)}"><img loading="lazy" src="${escape(file)}" alt="${escape(record.capture!.title)} — ${escape(record.project)}"></a>`).join('')}` : '<p>No capture was produced.</p>'}${record.errors.length ? `<details><summary>Failure detail</summary><pre>${escape(record.errors.join('\n\n'))}</pre></details>` : ''}</article>`).join('');
    writeFileSync(path.join(output, 'index.html'), `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Core visual review</title><style>body{margin:0;background:#f2f3f1;color:#20352e;font:14px system-ui}header{padding:26px;position:sticky;top:0;background:#fff;border-bottom:1px solid #ccc;z-index:1}h1{font-size:24px;margin:0 0 8px}input{padding:10px;width:min(500px,90%)}main{padding:24px;display:grid;grid-template-columns:repeat(auto-fit,minmax(340px,1fr));gap:20px}article{background:white;padding:16px;border:1px solid #d7ded8;overflow:hidden}article[hidden]{display:none}.meta{display:grid;gap:8px;margin-bottom:12px}img{width:100%;height:auto;border:1px solid #eee;margin:10px 0}code,pre{white-space:pre-wrap;overflow-wrap:anywhere}p{line-height:1.5}a{color:#17614b}</style><header><h1>Core visual review</h1><p>${manifest.summary.passed} passed · ${manifest.summary.failed} failed · ${captures.length} captured. Synthetic data; no live database. Images require visual review.</p><label for="filter">Filter by viewport, family, role or result</label><br><input id="filter" type="search" placeholder="mobile, applications, failed…"></header><main>${cards}</main><script>document.getElementById('filter').addEventListener('input',event=>{const query=event.target.value.toLowerCase();for(const card of document.querySelectorAll('article'))card.hidden=!card.textContent.toLowerCase().includes(query)&&!card.dataset.filter.includes(query)});</script></html>`);
  }
}
