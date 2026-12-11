import { CHECK_DATA } from './check-data';

export const CONSENT_TEXT =
  'I agree that you use my email and answers to send me this one report, and delete my email and report as soon as it is sent.';

export const GAP_PRIORITY = ['stop', 'trust', 'who', 'where', 'pays'] as const;

export interface DecisionScore {
  key: string;
  name: string;
  why: string;
  pct: number;
  weakest: string;
  sentence: string;
}

export interface CheckFindingRef {
  slug: string;
  short: string;
  head: string;
}

export interface CheckResult {
  answers: string;
  stated: number;
  ceiling: number;
  level: number;
  levelInfo: [string, string, string];
  decisions: DecisionScore[];
  note: string;
  gap: DecisionScore | null;
  gapQuestion: string;
  steps: string[];
  finding: CheckFindingRef;
}

export function checkDecode(s: unknown): number[] | null {
  if (typeof s !== 'string' || !/^[0-5][0-3]{7}$/.test(s)) return null;
  return s.split('').map(Number);
}

/** Identical scoring logic to src/assets/check-core.js so browser and email report always agree. */
export function checkScore(a: number[]): CheckResult {
  const Q = CHECK_DATA.questions;
  const idx: Record<string, number> = {};
  Q.forEach((q, i) => {
    idx[q.key] = i;
  });
  const stated = a[0];
  const decisions: DecisionScore[] = CHECK_DATA.decisions.map((d) => {
    const qs: number[] = [];
    Q.forEach((q, i) => {
      if (q.decision === d.key) qs.push(i);
    });
    let sum = 0;
    let weakest = qs[0];
    qs.forEach((i) => {
      sum += a[i];
      if (a[i] < a[weakest]) weakest = i;
    });
    const weakKey = Q[weakest].key as keyof typeof CHECK_DATA.feedback;
    return {
      key: d.key,
      name: d.name,
      why: d.why,
      pct: Math.round((sum / (3 * qs.length)) * 100),
      weakest: weakKey,
      sentence: CHECK_DATA.feedback[weakKey][a[weakest]],
    };
  });
  let total = 0;
  for (let i = 1; i < a.length; i++) total += a[i];
  const avg = total / (a.length - 1);
  const avgLevel = avg < 0.75 ? 1 : avg < 1.5 ? 2 : avg < 2.25 ? 3 : 4;
  const controlMin = Math.min(a[idx.limits], a[idx.owner], a[idx.money], a[idx.stop]);
  const controlCap = 1 + controlMin;
  const ceiling = Math.min(avgLevel, controlCap);
  const level = Math.min(stated, ceiling);
  const low = Math.min(...decisions.map((d) => d.pct));
  let gap: DecisionScore | null = null;
  if (low < 100) {
    for (let p = 0; p < GAP_PRIORITY.length && !gap; p++) {
      decisions.forEach((d) => {
        if (!gap && d.key === GAP_PRIORITY[p] && d.pct === low) gap = d;
      });
    }
  }
  const gapQ = (gap ? (gap as DecisionScore).weakest : 'none') as keyof typeof CHECK_DATA.steps;
  const findingSlug = gap ? Q[idx[(gap as DecisionScore).weakest]].finding : 'autonomy-levels';
  const finding =
    CHECK_DATA.findings.find((f) => f.slug === findingSlug) ?? CHECK_DATA.findings[1];
  let note: string;
  if (stated === 0) {
    note =
      'You have not put agents into real work yet. The controls you described would support L' +
      ceiling +
      ' when you start.';
  } else if (stated > ceiling) {
    note =
      'Your most trusted agent works at L' +
      stated +
      ', but your controls support L' +
      ceiling +
      ". The book's rule: capability sets what is possible, governance sets what is allowed, and the lower applies.";
  } else if (stated < ceiling) {
    note =
      'Your controls would support L' +
      ceiling +
      '. Move up one level at a time, on evidence.';
  } else {
    note = 'Your controls match the level your agents work at today.';
  }
  if (stated === 5) note += ' The book treats L5 as a boundary, not a target.';
  return {
    answers: a.join(''),
    stated,
    ceiling,
    level,
    levelInfo: CHECK_DATA.levels[level] as [string, string, string],
    decisions,
    note,
    gap,
    gapQuestion: gapQ,
    steps: [...CHECK_DATA.steps[gapQ]],
    finding,
  };
}

function reportEsc(s: unknown): string {
  return String(s == null ? '' : s).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c,
  );
}

export function buildReport(
  r: CheckResult,
  firstName: string,
  company: string,
): { subject: string; html: string; text: string } {
  const E = reportEsc;
  const ORANGE = '#f2622e';
  const OT = '#b23a0b';
  const INK = '#141414';
  const MUTED = '#555049';
  const RULE = '#e3ddd2';
  const site = CHECK_DATA.site;
  const lv = r.levelInfo;
  const hello = firstName ? `Hi ${firstName},` : 'Hello,';
  const forCo = company ? ` for ${company}` : '';
  const subject = `Your agent readiness report: ${lv[0]} (${lv[1]})`;
  const findingUrl = `${site}/findings/#${r.finding.slug}`;
  const guideUrl = `${site}/talk/`;
  const engage: [string, string, string | null][] = [
    ['Read the book', 'The Autonomous Enterprise, on Amazon.', CHECK_DATA.amazon],
    ["Talk to the book's guide", 'Ask questions about your own situation.', guideUrl],
    [
      'Invite Hemanth to speak',
      'A talk for your leadership team, board or conference. In person anywhere, or virtual.',
      `${site}/speaking/#speaking`,
    ],
    [
      'Run a working session',
      'An advisory session with your leadership team on where agents act and how far to trust them.',
      `${site}/speaking/#advisory`,
    ],
    ['Try the Research Lab', 'Ask a question grounded in the book and findings.', `${site}/lab/`],
    [
      'Connect on LinkedIn',
      'Connect with Hemanth Reganti on LinkedIn.',
      'https://www.linkedin.com/in/hemanth-reganti-147153178/',
    ],
    ['Or simply reply to this email', 'Your reply goes straight to Hemanth.', null],
  ];
  const gapName = r.gap ? r.gap.name : 'No single gap';
  const gapWhy = r.gap
    ? r.gap.why
    : 'Your answers are strong on all five decisions. The next work is to move up one level at a time, on evidence.';

  // Plain text
  const t: string[] = [];
  t.push(hello, '');
  t.push(
    `Thank you for taking the 2-minute check${forCo}. Here is your report, written for your answers.`,
    '',
  );
  t.push(`YOUR OPERATING LEVEL: ${lv[0]} ${lv[1]}`, lv[2], r.note, '');
  t.push('THE FIVE DECISIONS');
  r.decisions.forEach((d) => t.push(`- ${d.name}: ${d.pct}%. ${d.sentence}`));
  t.push('', `YOUR BIGGEST GAP: ${gapName}`, gapWhy, '', 'Next steps from the book:');
  r.steps.forEach((s, i) => t.push(`${i + 1}. ${s}`));
  t.push('', `READ NEXT: ${r.finding.head}`, findingUrl, '');
  t.push('HOW TO ENGAGE WITH US');
  engage.forEach((e) => t.push(`- ${e[0]}: ${e[1]}${e[2] ? ' ' + e[2] : ''}`));
  t.push(
    '',
    'Hemanth Reganti',
    'Author of The Autonomous Enterprise · Alumnus of Harvard Business School',
    '',
    '---',
    `You got this email because you took the readiness check at ${site}/check/ and asked for this report.`,
    'No spam. This is the only email you will get unless you reply.',
    'We delete your email and report from our database as soon as this email is sent.',
  );
  const text = t.join('\n');

  // HTML (email-client compatible tables + inline CSS)
  const TBL = 'role="presentation" cellpadding="0" cellspacing="0" border="0"';
  const P = `class="dm-ink" style="margin:0 0 14px;font-family:Georgia,'Times New Roman',serif;font-size:16px;line-height:1.55;color:${INK};"`;
  const H = (s: string) =>
    `<p class="dm-accent" style="margin:30px 0 10px;font-family:Arial,Helvetica,sans-serif;font-size:12px;letter-spacing:1.5px;text-transform:uppercase;font-weight:bold;color:${OT};">${s}</p>`;
  const dec = r.decisions
    .map((d) => {
      const w = Math.max(d.pct, 2);
      const isGap = r.gap && r.gap.key === d.key;
      return (
        `<tr><td class="dm-rule" style="padding:12px 0;border-bottom:1px solid ${RULE};font-family:Arial,Helvetica,sans-serif;">` +
        `<table ${TBL} width="100%" style="border-collapse:collapse;mso-table-lspace:0pt;mso-table-rspace:0pt;"><tr>` +
        `<td class="dm-ink" style="font-size:15px;font-weight:bold;color:${INK};">${E(d.name)}${
          isGap
            ? ` <span class="dm-accent" style="font-size:11px;color:${OT};text-transform:uppercase;letter-spacing:1px;">&nbsp;Biggest gap</span>`
            : ''
        }</td>` +
        `<td align="right" class="dm-ink" style="font-size:15px;font-weight:bold;color:${INK};white-space:nowrap;">${d.pct}%</td></tr></table>` +
        `<table ${TBL} width="100%" style="margin:6px 0 8px;border-collapse:collapse;mso-table-lspace:0pt;mso-table-rspace:0pt;"><tr>` +
        `<td width="${w}%" height="8" bgcolor="${ORANGE}" style="height:8px;line-height:8px;font-size:1px;mso-line-height-rule:exactly;background-color:${ORANGE};">&nbsp;</td>` +
        (w < 100
          ? '<td height="8" bgcolor="#ece6db" class="dm-track" style="height:8px;line-height:8px;font-size:1px;mso-line-height-rule:exactly;background-color:#ece6db;">&nbsp;</td>'
          : '') +
        '</tr></table>' +
        `<div class="dm-muted" style="font-size:14px;line-height:1.5;color:${MUTED};">${E(d.sentence)}</div></td></tr>`
      );
    })
    .join('');
  const steps = r.steps
    .map(
      (s, i) =>
        `<tr><td valign="top" width="24" class="dm-accent" style="padding:6px 12px 6px 0;font-family:Arial,Helvetica,sans-serif;font-size:15px;font-weight:bold;color:${OT};">${i + 1}</td><td class="dm-ink" style="padding:6px 0;font-family:Georgia,'Times New Roman',serif;font-size:15px;line-height:1.5;color:${INK};">${E(s)}</td></tr>`,
    )
    .join('');
  const eng = engage
    .map((e) => {
      const title = e[2]
        ? `<a href="${E(e[2])}" class="dm-accent" style="color:${OT};font-weight:bold;text-decoration:underline;">${E(e[0])}</a>`
        : `<b class="dm-ink" style="color:${INK};">${E(e[0])}</b>`;
      return `<tr><td class="dm-rule" style="padding:8px 0;border-bottom:1px solid ${RULE};font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.45;">${title}<br><span class="dm-muted" style="color:${MUTED};font-size:14px;">${E(e[1])}</span></td></tr>`;
    })
    .join('');
  const style =
    ':root{color-scheme:light dark;supported-color-schemes:light dark;}' +
    '@media (prefers-color-scheme:dark){' +
    'body,.dm-bg{background-color:#1a1917!important;}' +
    '.dm-card{background-color:#24221f!important;}' +
    '.dm-ink{color:#f3efe8!important;}' +
    '.dm-muted{color:#c4bdb2!important;}' +
    '.dm-accent{color:#ff8b5e!important;}' +
    '.dm-rule{border-color:#3d3934!important;}' +
    '.dm-track{background-color:#3d3934!important;}}' +
    '@media only screen and (max-width:480px){.mob-pad{padding-left:20px!important;padding-right:20px!important;}}';
  const html =
    '<!doctype html><html lang="en" xmlns="http://www.w3.org/1999/xhtml"><head>' +
    '<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark">' +
    `<title>${E(subject)}</title><style>${style}</style></head>` +
    '<body class="dm-bg" bgcolor="#f7f4ee" style="margin:0;padding:0;background-color:#f7f4ee;">' +
    `<div style="display:none;font-size:1px;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;">Your level: ${E(`${lv[0]} ${lv[1]}`)}. Your biggest gap: ${E(gapName)}.</div>` +
    `<table ${TBL} width="100%" bgcolor="#f7f4ee" class="dm-bg" style="background-color:#f7f4ee;border-collapse:collapse;"><tr><td align="center" style="padding:24px 12px;">` +
    `<table ${TBL} width="600" bgcolor="#ffffff" class="dm-card" style="width:100%;max-width:600px;background-color:#ffffff;border-top:4px solid ${ORANGE};border-collapse:collapse;">` +
    '<tr><td class="mob-pad" style="padding:32px 32px 8px;">' +
    `<p class="dm-accent" style="margin:0 0 18px;font-family:Arial,Helvetica,sans-serif;font-size:12px;letter-spacing:1.5px;text-transform:uppercase;font-weight:bold;color:${OT};">The Autonomous Enterprise &middot; Readiness report</p>` +
    `<p ${P}>${E(hello)}</p>` +
    `<p ${P}>Thank you for taking the 2-minute check${E(forCo)}. Here is your report, written for your answers.</p>` +
    H('Your operating level') +
    `<p class="dm-ink" style="margin:0 0 8px;font-family:Georgia,'Times New Roman',serif;font-size:30px;line-height:1.2;font-weight:bold;color:${INK};"><span class="dm-accent" style="color:${ORANGE};">${E(lv[0])}</span> ${E(lv[1])}</p>` +
    `<p ${P}>${E(lv[2])}</p>` +
    `<table ${TBL} width="100%" style="margin:0 0 6px;border-collapse:collapse;"><tr><td class="dm-muted" style="border-left:3px solid ${ORANGE};padding:2px 0 2px 12px;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.5;color:${MUTED};">${E(r.note)}</td></tr></table>` +
    H('The five decisions') +
    `<table ${TBL} width="100%" style="border-collapse:collapse;">${dec}</table>` +
    H(`Your biggest gap: ${E(gapName)}`) +
    `<p ${P}>${E(gapWhy)}</p>` +
    `<p class="dm-ink" style="margin:0 0 6px;font-family:Arial,Helvetica,sans-serif;font-size:14px;font-weight:bold;color:${INK};">Next steps from the book</p>` +
    `<table ${TBL} width="100%" style="border-collapse:collapse;">${steps}</table>` +
    H('Read next') +
    `<p ${P}><a href="${E(findingUrl)}" class="dm-accent" style="color:${OT};font-weight:bold;">${E(r.finding.head)}</a></p>` +
    H('How to engage with us') +
    `<table ${TBL} width="100%" style="border-collapse:collapse;">${eng}</table>` +
    `<p class="dm-ink" style="margin:28px 0 2px;font-family:Georgia,'Times New Roman',serif;font-size:16px;font-weight:bold;color:${INK};">Hemanth Reganti</p>` +
    `<p class="dm-muted" style="margin:0 0 28px;font-family:Arial,Helvetica,sans-serif;font-size:14px;color:${MUTED};">Author of The Autonomous Enterprise &middot; Alumnus of Harvard Business School</p>` +
    '</td></tr>' +
    `<tr><td class="dm-rule dm-muted mob-pad" style="padding:18px 32px 28px;border-top:1px solid ${RULE};font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.6;color:${MUTED};">` +
    `You got this email because you took the readiness check at <a href="${site}/check/" class="dm-muted" style="color:${MUTED};">${site.replace('https://', '')}/check/</a> and asked for this report.<br>` +
    'No spam. This is the only email you will get unless you reply.<br>' +
    'We delete your email and report from our database as soon as this email is sent.</td></tr>' +
    '</table></td></tr></table></body></html>';

  return { subject, html, text };
}

/**
 * Deletes the visitor's email and report content from report_requests right after the email is sent,
 * keeping only an anonymous sent count in report_stats.
 */
export async function markReportSentAndPurge(
  db: D1Database,
  id: string,
  sentAt = new Date().toISOString(),
): Promise<void> {
  await db
    .prepare(
      'INSERT INTO report_stats (id, sent_count, updated_at) VALUES (1, 1, ?) ON CONFLICT(id) DO UPDATE SET sent_count = sent_count + 1, updated_at = excluded.updated_at',
    )
    .bind(sentAt)
    .run();
  await db.prepare('DELETE FROM report_requests WHERE id = ?').bind(id).run();
}
