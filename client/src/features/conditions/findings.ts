/**
 * Orders the findings of the conditions check and gives each a short name.
 *
 * @packageDocumentation
 */
import { WARNING_SEVERITIES, type DayConditions, type Warning } from '@slate/shared';
import type { StatusChipProps } from '../../components/StatusChip';

/** Colour and icon of each severity. */
export const SEVERITY_VARIANTS = {
  error: 'danger',
  warning: 'warning',
  info: 'info',
  positive: 'golden',
} satisfies Record<Warning['severity'], StatusChipProps['variant']>;

const RULE_NAMES: Record<Warning['rule'], string> = {
  DAYLIGHT: 'No daylight',
  NOT_DARK: 'Not dark',
  TWILIGHT: 'Off twilight',
  RAIN: 'Rain risk',
  WIND: 'Strong gusts',
  GOLDEN_HOUR: 'Golden hour',
  OVERRUN: 'Runs over',
  FORECAST: 'Forecast gaps',
};

const FORECAST_NAMES: Record<DayConditions['forecast']['status'], string> = {
  fresh: RULE_NAMES.FORECAST,
  stale: 'Old forecast',
  unavailable: 'No forecast',
  not_yet_available: 'Forecast later',
};

/**
 * Names a finding in at most three words.
 *
 * @param finding - The finding.
 * @param conditions - The conditions it belongs to.
 * @returns For example "Rain risk".
 */
export function nameOf(finding: Warning, conditions: DayConditions): string {
  return finding.rule === 'FORECAST'
    ? FORECAST_NAMES[conditions.forecast.status]
    : RULE_NAMES[finding.rule];
}

/**
 * Sorts findings, the most serious first.
 *
 * @param findings - The findings.
 * @returns A sorted copy; findings of the same severity keep their order.
 */
export function bySeverity(findings: Warning[]): Warning[] {
  const rank = ({ severity }: Warning) => WARNING_SEVERITIES.indexOf(severity);
  return findings.toSorted((a, b) => rank(a) - rank(b));
}

/**
 * Decides whether a finding asks for a change of the plan. Notices and good news do not.
 *
 * @param finding - The finding.
 * @returns Whether it is a problem.
 */
export function isProblem(finding: Warning): boolean {
  return finding.severity === 'error' || finding.severity === 'warning';
}
