import { ApiError } from "../../api-client";
import type { InboxEventType, InboxSubjectType } from "../../api-client/types";
import { UserInputError } from "../../errors";

/**
 * What an inbox item is about, in the words a user would use, and the Sentry
 * subject type for each. Sentry registers subject types
 * (`src/sentry/inbox/registry.py`), so a new one needs only an entry here.
 */
const INBOX_SUBJECT_TYPES = {
  issue: "issue",
  investigation: "notebook",
} as const satisfies Record<string, InboxSubjectType>;

export type InboxSubjectName = keyof typeof INBOX_SUBJECT_TYPES;

export const INBOX_SUBJECT_NAMES = Object.keys(INBOX_SUBJECT_TYPES) as [
  InboxSubjectName,
  ...InboxSubjectName[],
];

export function subjectTypeForName(name: InboxSubjectName): InboxSubjectType {
  return INBOX_SUBJECT_TYPES[name];
}

/**
 * The user's word for a Sentry subject type. A subject type Sentry added after
 * this list passes through as is.
 */
export function inboxSubjectTypeLabel(subjectType: string): string {
  for (const [name, type] of Object.entries(INBOX_SUBJECT_TYPES)) {
    if (type === subjectType) {
      return name;
    }
  }
  return subjectType;
}

/**
 * Why an item is in the inbox, in the words a user would use, and the Sentry
 * event types each reason covers (`src/sentry/inbox/issue.py`, `notebook.py`).
 */
const INBOX_REASONS = {
  assigned: ["issue.user_assigned", "issue.team_assigned"],
  mentioned: [
    "issue.user_mentioned",
    "issue.team_mentioned",
    "notebook.user_mentioned",
    "notebook.team_mentioned",
  ],
  pr_ready_for_review: [
    "issue.user_pr_ready_for_review",
    "issue.team_pr_ready_for_review",
    // Items recorded before Sentry split this type by recipient.
    "issue.pr_ready_for_review",
  ],
  investigation_completed: ["notebook.completed"],
  added_to_investigation: ["notebook.participant_added"],
} as const satisfies Record<string, readonly InboxEventType[]>;

export type InboxReason = keyof typeof INBOX_REASONS;

export const INBOX_REASON_NAMES = Object.keys(INBOX_REASONS) as [
  InboxReason,
  ...InboxReason[],
];

export function eventTypesForReasons(
  reasons: readonly InboxReason[],
): InboxEventType[] {
  return reasons.flatMap((reason) => INBOX_REASONS[reason]);
}

/**
 * The reason an event type stands for. An event type Sentry added after this
 * list passes through as is.
 */
export function reasonForEventType(eventType: string): string {
  for (const [reason, eventTypes] of Object.entries(INBOX_REASONS)) {
    if ((eventTypes as readonly string[]).includes(eventType)) {
      return reason;
    }
  }
  return eventType;
}

/**
 * Runs an inbox request and turns the 403 Sentry returns for a token with no
 * user behind it into an input error that says what to do.
 */
export async function withInboxErrors<T>(
  request: () => Promise<T>,
): Promise<T> {
  try {
    return await request();
  } catch (error) {
    if (
      error instanceof ApiError &&
      error.status === 403 &&
      error.code === "user-required"
    ) {
      throw new UserInputError(
        "The Sentry inbox belongs to a person, and this token has no user behind it, such as an org auth token. Sign in with `sentry auth login` or use a personal auth token.",
        { cause: error },
      );
    }
    throw error;
  }
}
