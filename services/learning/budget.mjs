// All amounts are integer US cents. The operator supplies a conservative price
// ceiling for one bounded completion on the single approved sponsored model.
export function sponsorLimits(env) {
    const values = ['SPONSOR_REQUEST_CENTS', 'DAILY_BUDGET_CENTS', 'MONTHLY_BUDGET_CENTS',
        'DAILY_REQUEST_LIMIT', 'MONTHLY_REQUEST_LIMIT'].map(key => Number(env[key]));
    if (!values.every(n => Number.isSafeInteger(n) && n > 0)) return null;
    const [cost, day, month, daily, monthly] = values;
    if (cost > day || cost > month) return null;
    return {cost, day, month, daily, monthly};
}

// One SQLite statement checks both UTC windows and debits the day. Concurrent
// workers cannot read the same remaining balance and each spend it. A timeout
// may still have been billed, so attempted completions are never refunded.
const debit = `
    INSERT INTO requests(day, used, reserved_cents)
    SELECT date('now'), 1, ?
    FROM (
        SELECT COALESCE(SUM(used), 0) AS calls, COALESCE(SUM(reserved_cents), 0) AS cents
        FROM requests
        WHERE day >= date('now', 'start of month') AND day <= date('now')
    )
    WHERE calls < ? AND cents <= ?
    ON CONFLICT(day) DO UPDATE SET used = used + 1, reserved_cents = reserved_cents + excluded.reserved_cents
    WHERE used < ? AND reserved_cents <= ? - excluded.reserved_cents`;

export async function reserve(env, limits) {
    if (!limits) return false;
    const {cost, day, month, daily, monthly} = limits;
    const result = await env.BUDGET.prepare(debit).bind(cost, monthly, month - cost, daily, day).run();
    return result.success !== false && result.meta?.changes === 1;
}
