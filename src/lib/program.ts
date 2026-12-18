/**
 * Program facts shown across the site. Anything marked TBA is undecided;
 * replace it here rather than in page copy.
 */

/** Midnight at the end of November 3, US Eastern (EST, UTC-5; DST ends Nov 1). */
export const DEADLINE = new Date("2026-11-04T05:00:00Z");

export const DEADLINE_LABEL = "November 3, 2026";

/** Scare is over: no new games, no ships, no resubmissions. The shop stays open. */
export const WRAPPED = true;
export const WRAPPED_MESSAGE = "Scare has officially wrapped. Thanks for every game you made!";

export const LINKS = {
  hackClub: "https://hackclub.com",
  slack: "https://hackclub.com/slack",
  /** The #scare channel, for help and questions. */
  slackChannel: "https://hackclub.enterprise.slack.com/archives/C0C5ZFU9292",
  auth: "https://auth.hackclub.com",
  fulfillmentBounty: "https://forms.hackclub.com/bounty",
  /** Hack Club keeps privacy and terms on one page. */
  privacy: "https://hackclub.com/privacy-and-terms",
  terms: "https://hackclub.com/privacy-and-terms",
} as const;

export function timeLeft(now: number) {
  const ms = Math.max(0, DEADLINE.getTime() - now);
  const s = Math.floor(ms / 1000);
  return {
    done: ms === 0,
    d: Math.floor(s / 86400),
    h: Math.floor((s % 86400) / 3600),
    m: Math.floor((s % 3600) / 60),
    s: s % 60,
  };
}

export const pad = (n: number) => String(n).padStart(2, "0");

/**
 * The economy. Participants earn PUMPKINS_PER_HOUR; the program spends USD_PER_HOUR in
 * rewards for each of those hours, so one Pumpkin is worth USD_PER_HOUR / PUMPKINS_PER_HOUR.
 * Shop prices are derived from an item's dollar cost, never typed in by hand.
 */
export const PUMPKINS_PER_HOUR = 10;
export const USD_PER_HOUR = 4;
export const USD_PER_PUMPKIN = USD_PER_HOUR / PUMPKINS_PER_HOUR;

/** Pumpkin price for an item that costs the program `usd`, rounded up to a whole Pumpkin. */
export const pumpkinsFor = (usd: number) => Math.ceil(usd / USD_PER_PUMPKIN - 1e-9);

/** Pumpkins earned for a number of seconds, at the hourly rate (whole Pumpkins, rounded down). */
export const pumpkinsForSeconds = (seconds: number) =>
  Math.floor((seconds / 3600) * PUMPKINS_PER_HOUR);
