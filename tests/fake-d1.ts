/** Minimal in-memory stand-in for the D1 statements used by Pages Functions in tests. */
export class FakeD1 {
  requests: Record<string, unknown>[] = [];
  rateLimits: { key: string; created_at: number }[] = [];
  reportRequests: Record<string, unknown>[] = [];
  reportStats = { sent_count: 0, updated_at: null as string | null };
  labPosts: Record<string, unknown>[] = [];
  failInsert = false;

  prepare(sql: string) {
    const db = this;
    let args: unknown[] = [];
    const stmt = {
      bind(...a: unknown[]) {
        args = a;
        return stmt;
      },
      async run() {
        if (sql.startsWith('DELETE FROM rate_limits')) {
          db.rateLimits = db.rateLimits.filter((r) => r.created_at >= (args[0] as number));
        } else if (sql.startsWith('INSERT INTO rate_limits')) {
          db.rateLimits.push({ key: args[0] as string, created_at: args[1] as number });
        } else if (sql.startsWith('INSERT INTO requests')) {
          if (db.failInsert) throw new Error('D1_ERROR: boom');
          const [id, created_at, type, name, email, organization, role, details] = args;
          db.requests.push({ id, created_at, type, name, email, organization, role, details, status: 'new' });
        } else if (sql.startsWith('INSERT INTO report_requests')) {
          if (db.failInsert) throw new Error('D1_ERROR: boom');
          const [id, created_at, email, first_name, company, answers, level, scores_json, biggest_gap, subject, html, text, consent_text] = args;
          db.reportRequests.push({
            id, created_at, email, first_name, company, answers, level, scores_json, biggest_gap,
            subject, html, text, consent_text, status: 'pending', sent_at: null,
          });
        } else if (sql.startsWith('DELETE FROM report_requests WHERE id = ?')) {
          db.reportRequests = db.reportRequests.filter((r) => r.id !== args[0]);
        } else if (sql.startsWith('INSERT INTO report_stats')) {
          db.reportStats.sent_count += 1;
          db.reportStats.updated_at = args[0] as string;
        } else if (sql.startsWith('INSERT INTO lab_posts')) {
          if (db.failInsert) throw new Error('D1_ERROR: boom');
          const [id, created_at, question, in_scope, answer, steps_json, cites_json, model] = args;
          db.labPosts.push({
            id, created_at, question, in_scope, answer, steps_json, cites_json, model, status: 'pending',
          });
        } else throw new Error(`Unexpected SQL: ${sql}`);
        return { success: true };
      },
      async first() {
        if (sql.startsWith('SELECT COUNT(*)')) {
          const [key, since] = args as [string, number];
          return { n: db.rateLimits.filter((r) => r.key === key && r.created_at >= since).length };
        }
        if (sql.startsWith('SELECT sent_count FROM report_stats')) {
          return { sent_count: db.reportStats.sent_count };
        }
        throw new Error(`Unexpected SQL: ${sql}`);
      },
      async all() {
        if (sql.includes('FROM lab_posts') && sql.includes("status = 'approved'")) {
          const limit = typeof args[0] === 'number' ? args[0] : 30;
          const results = db.labPosts
            .filter((p) => p.status === 'approved')
            .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))
            .slice(0, limit);
          return { results, success: true };
        }
        throw new Error(`Unexpected SQL: ${sql}`);
      },
    };
    return stmt;
  }
}
