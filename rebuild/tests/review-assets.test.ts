import { createHash } from 'node:crypto';
import { inflateSync } from 'node:zlib';
import JSZip from 'jszip';
import { csvParse } from 'd3-dsv';
import { describe, expect, it } from 'vitest';
import { createFixtures } from '../shared/fixtures';
import { attachReviewAssets, REVIEW_ASSET_IDS } from '../testing/assets';
import { createReviewState } from '../testing/dataset';
import { can } from '../shared/policy';

const attached = () => attachReviewAssets(createReviewState());
const digest = (bytes: Buffer) => createHash('sha256').update(bytes).digest('hex');

describe('review document and media originals', () => {
  it('adds a compact, repeatable set without changing the input or duplicating records', () => {
    const input = createReviewState();
    const before = JSON.stringify(input);
    const first = attachReviewAssets(input);
    const second = attachReviewAssets(first.state);
    expect(JSON.stringify(input)).toBe(before);
    expect(first.state.assets.filter(asset => REVIEW_ASSET_IDS.includes(asset.id))).toHaveLength(42);
    expect(first.files.filter(file => file.id.startsWith('REVIEW-FILE-'))).toHaveLength(42);
    expect(new Set(first.files.map(file => file.id)).size).toBe(first.files.length);
    expect(first.files.reduce((n, file) => n + file.bytes.length, 0)).toBeLessThan(2_000_000);
    expect(second.state).toEqual(first.state);
    expect(second.files.map(file => [file.id, digest(file.bytes)])).toEqual(first.files.map(file => [file.id, digest(file.bytes)]));
  });

  it('preserves the baseline original download and supplies exact metadata for every version', () => {
    const original = createFixtures().assets.find(asset => asset.id === 'ASSET-KEN-001')!;
    const { state, files } = attached();
    const retained = state.assets.find(asset => asset.id === original.id)!;
    expect(retained.name).toBe(original.name);
    expect(files.find(file => file.id === retained.versions[0].fileKey)!.bytes.toString()).toBe(`${original.name}\n\nSynthetic field notes for local testing.\nCommunity observations: native seedlings established; northern plot follow-up due.\nNext visit: 28 October 2026.\n`);
    for (const asset of state.assets) for (const version of asset.versions) {
      if (!version.fileKey) continue;
      const file = files.find(file => file.id === version.fileKey)!;
      expect(file, version.id).toBeDefined();
      expect(file.bytes.length).toBeGreaterThan(0);
      expect(version.bytes).toBe(file.bytes.length);
      expect(version.checksum).toBe(digest(file.bytes));
      expect([version.mime, version.name]).toEqual([file.mime, file.name]);
    }
    const versioned = state.assets.find(asset => asset.id === 'REVIEW-ASSET-KEN-001-AGREEMENT')!;
    expect(versioned.versions.map(version => version.version)).toEqual([1, 2, 3]);
    expect(new Set(versioned.versions.map(version => version.checksum)).size).toBe(3);
    expect(versioned.versions.map(version => version.id)).toEqual([1, 2, 3].map(n => `REVIEW-AV-KEN-001-AGREEMENT-V${n}`));
  });

  it('contains complete PDFs with real page trees and cross-reference tables', () => {
    const pdfs = attached().files.filter(file => file.mime === 'application/pdf');
    expect(pdfs).toHaveLength(17);
    for (const file of pdfs) {
      const text = file.bytes.toString('latin1');
      expect(text).toMatch(/^%PDF-1\.[4-7]/);
      expect(text).toContain('/Type /Pages');
      expect(text).toMatch(/\/Count 1\b/);
      expect(text).toContain('Synthetic sample for software review');
      const xref = text.match(/startxref\s+(\d+)\s+%%EOF\s*$/);
      expect(xref, file.name).not.toBeNull();
      expect(text.slice(Number(xref![1]), Number(xref![1]) + 4)).toBe('xref');
    }
  });

  it('contains readable XLSX workbooks with live formulas and correct cached totals', async () => {
    const workbooks = attached().files.filter(file => file.name.endsWith('.xlsx'));
    expect(workbooks).toHaveLength(2);
    for (const file of workbooks) {
      expect(file.mime).toBe('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      const zip = await JSZip.loadAsync(file.bytes, { checkCRC32: true });
      expect(zip.file('[Content_Types].xml')).not.toBeNull();
      const workbook = await zip.file('xl/workbook.xml')!.async('string');
      expect(workbook).toContain('Activity budget');
      const sheet = (await zip.file('xl/worksheets/sheet1.xml')!.async('string')).replace(/<(\/?)[A-Za-z_][\w.-]*:/g, '<$1');
      expect(sheet).toContain('<f>SUM(D7:D11)</f>');
      expect(sheet).toContain('<f>B7*C7</f>');
      const totalCell = sheet.match(/<c\b[^>]*\br="D12"[^>]*>(.*?)<\/c>/s)?.[1] || '';
      expect(totalCell).toContain(`<v>${file.name.startsWith('ken') ? 48000 : 46000}</v>`);
      expect(sheet).not.toMatch(/t="e"/);
      const strings = zip.file('xl/sharedStrings.xml') ? await zip.file('xl/sharedStrings.xml')!.async('string') : sheet;
      expect(strings + sheet).toContain('SYNTHETIC REVIEW SAMPLE');
    }
  });

  it('keeps CSV budgets parseable and their row arithmetic consistent', () => {
    const { state, files } = attached();
    const budgets = files.filter(file => file.mime === 'text/csv');
    expect(budgets).toHaveLength(6);
    for (const file of budgets) {
      const rows = csvParse(file.bytes.toString());
      expect(rows).toHaveLength(5);
      for (const row of rows) {
        expect(row.Sample).toBe('Synthetic review sample');
        expect(row.Currency).toBe('USD');
        expect(Number(row.Quantity) * Number(row['Unit cost'])).toBeCloseTo(Number(row['Planned amount']), 2);
      }
      const project = state.projects.find(project => project.id === rows[0].Project)!;
      expect(rows.reduce((total, row) => total + Number(row['Planned amount']), 0)).toBeCloseTo(project.grantAmount!, 2);
    }
  });

  it('provides decodable PNG image data and safe labeled vector originals', () => {
    const { files } = attached();
    const images = files.filter(file => file.mime === 'image/png');
    expect(images).toHaveLength(6);
    for (const image of images) {
      expect(image.bytes.subarray(0, 8)).toEqual(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
      expect(image.bytes.readUInt32BE(16)).toBe(960);
      expect(image.bytes.readUInt32BE(20)).toBe(540);
      const compressed: Buffer[] = [];
      for (let i = 8; i < image.bytes.length;) {
        const length = image.bytes.readUInt32BE(i), type = image.bytes.toString('ascii', i + 4, i + 8);
        if (type === 'IDAT') compressed.push(image.bytes.subarray(i + 8, i + 8 + length));
        i += length + 12;
      }
      expect(inflateSync(Buffer.concat(compressed)).length).toBeGreaterThanOrEqual(960 * 540 * 3);
      expect(image.bytes.subarray(-8, -4).toString('ascii')).toBe('IEND');
    }
    for (const file of files.filter(file => file.mime === 'image/svg+xml')) {
      const svg = file.bytes.toString();
      expect(svg).toContain('xmlns="http://www.w3.org/2000/svg"');
      expect(svg).toContain('SYNTHETIC REVIEW SAMPLE');
      expect(svg).not.toMatch(/<script|<foreignObject|\son\w+=|https?:\/\/(?!www\.w3\.org)/i);
    }
  });

  it('supplies real audio and video containers instead of renamed placeholder bytes', () => {
    const { files } = attached();
    const audio = files.filter(file => file.mime === 'audio/wav');
    expect(audio).toHaveLength(2);
    for (const file of audio) {
      expect(file.bytes.toString('ascii', 0, 4)).toBe('RIFF');
      expect(file.bytes.readUInt32LE(4) + 8).toBe(file.bytes.length);
      expect(file.bytes.toString('ascii', 8, 12)).toBe('WAVE');
      expect(file.bytes.readUInt16LE(20)).toBe(1);
      expect(file.bytes.readUInt32LE(24)).toBe(16000);
      expect(file.bytes.readUInt32LE(40)).toBe(16000 * 4 * 2);
      expect(file.bytes.subarray(44).some(value => value !== 0)).toBe(true);
    }
    const video = files.find(file => file.mime === 'video/mp4')!;
    const boxes: string[] = [];
    for (let i = 0; i < video.bytes.length;) {
      const size = video.bytes.readUInt32BE(i);
      expect(size).toBeGreaterThanOrEqual(8);
      boxes.push(video.bytes.toString('ascii', i + 4, i + 8));
      i += size;
      expect(i).toBeLessThanOrEqual(video.bytes.length);
    }
    expect(boxes).toEqual(expect.arrayContaining(['ftyp', 'moov', 'mdat']));
    expect(video.bytes.includes(Buffer.from('avc1'))).toBe(true);
    expect(video.bytes.includes(Buffer.from('mp4a'))).toBe(true);
  });

  it('links scoped activity evidence and freezes only release-eligible originals in public stories', () => {
    const { state, files } = attached();
    for (const asset of state.assets.filter(asset => REVIEW_ASSET_IDS.includes(asset.id))) {
      const project = state.projects.find(project => project.id === asset.projectId)!;
      expect(project).toBeDefined();
      expect(asset.agencyId).toBe(project.agencyId);
      expect(asset.countryCode).toBe(project.countryCode);
      for (const version of asset.versions) expect(can(state.accounts.find(account => account.id === version.uploadedBy)!, 'file.upload', project)).toBe(true);
      if (asset.activityId) expect(project.activities.find(activity => activity.id === asset.activityId)?.evidenceIds).toContain(asset.id);
      if (asset.availability !== 'Available') expect(asset.versions).toEqual([]);
    }
    expect(state.assets.find(asset => asset.id === 'REVIEW-ASSET-KEN-001-MISSING')?.availability).toBe('Missing');
    expect(state.assets.find(asset => asset.id === 'REVIEW-ASSET-GEO-001-EXTERNAL')?.sourceUrl).toBe('/help/templates');
    for (const code of ['KEN', 'GEO']) {
      const publication = state.publications.find(publication => publication.id === `PUB-${code}-STORY-PUBLISHED`)!;
      const linked = publication.projection!.assets.find(asset => asset.id === `REVIEW-ASSET-${code}-001-DIAGRAM`)!;
      expect(linked.versionId).toBe(`REVIEW-AV-${code}-001-DIAGRAM-V1`);
      const asset = state.assets.find(asset => asset.id === linked.id)!;
      expect([asset.rights, asset.consent, asset.classification, asset.publicationStatus]).toEqual(['Cleared', 'Not required', 'Public', 'Approved']);
      const version = asset.versions.find(version => version.id === linked.versionId)!;
      expect(files.some(file => file.id === version.fileKey)).toBe(true);
      expect(publication.approvedProjection?.assets).toContainEqual(linked);
    }
    const before = createReviewState().publications.find(publication => publication.id === 'PUB-KEN-LIVE-DRAFT');
    expect(state.publications.find(publication => publication.id === 'PUB-KEN-LIVE-DRAFT')).toEqual(before);
  });
});
