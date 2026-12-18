import { DateTime } from "luxon";
import type {
  YoutrackActivityItem,
  YoutrackAttachment,
  YoutrackIssue,
  YoutrackIssueComment,
  YoutrackIssueDetails,
  YoutrackWorkItem,
  MappedYoutrackAttachment,
} from "../types.js";

/**
 * Convert timestamp in milliseconds to ISO date string (YYYY-MM-DD)
 */
export function timestampToIsoDate(timestamp: number | null | undefined): string | undefined {
  if (timestamp === undefined || timestamp === null) {
    return undefined;
  }

  if (!Number.isFinite(timestamp)) {
    return undefined;
  }

  return DateTime.fromMillis(timestamp).toFormat("yyyy-MM-dd");
}

/**
 * Convert timestamp in milliseconds to ISO datetime string (YYYY-MM-DDTHH:mm:ss.sssZ)
 */
export function timestampToIsoDateTime(timestamp: number | null | undefined): string | undefined {
  if (timestamp === undefined || timestamp === null) {
    return undefined;
  }

  if (!Number.isFinite(timestamp)) {
    return undefined;
  }

  return DateTime.fromMillis(timestamp).toISO() ?? undefined;
}

/**
 * Generate comment URL for direct navigation
 */
export function generateCommentUrl(baseUrl: string, issueId: string, commentId: string): string {
  return `${baseUrl}/issue/${issueId}#focus=Comments-${commentId}.0-0`;
}

/**
 * Mapped issue with ISO date strings
 * Issue type doesn't have date fields, so it's the same as YoutrackIssue
 */
export type MappedYoutrackIssue = YoutrackIssue;

/**
 * Mapped issue details with ISO date strings
 */
export interface MappedYoutrackIssueDetails extends Omit<YoutrackIssueDetails, "created" | "updated" | "resolved"> {
  created?: string | undefined;
  updated?: string | undefined;
  resolved?: string | undefined;
}

/**
 * Mapped work item with ISO date strings
 */
export interface MappedYoutrackWorkItem extends Omit<YoutrackWorkItem, "date"> {
  date: string;
}

/**
 * Mapped comment with ISO date strings
 */
export interface MappedYoutrackIssueComment extends Omit<YoutrackIssueComment, "created" | "updated"> {
  created: string;
  updated?: string | undefined;
  commentUrl?: string | undefined;
}

function getAssignee(issue: YoutrackIssue): NonNullable<YoutrackIssue["assignee"]> | null {
  if (issue.assignee) return issue.assignee;

  const value = issue.customFields?.find((field) => field.name === "Assignee")?.value;

  if (!value || Array.isArray(value) || (!value.id && !value.login)) return null;

  return { id: value.id ?? "", login: value.login ?? "", name: value.name ?? "" };
}

/**
 * Map YoutrackIssue to MappedYoutrackIssue
 */
export function mapIssue(issue: YoutrackIssue): MappedYoutrackIssue {
  return {
    ...issue,
    assignee: getAssignee(issue),
  };
}

/**
 * Map YoutrackIssueDetails to MappedYoutrackIssueDetails
 */
export function mapIssueDetails(issue: YoutrackIssueDetails): MappedYoutrackIssueDetails {
  return {
    ...issue,
    assignee: getAssignee(issue),
    created: timestampToIsoDateTime(issue.created),
    updated: timestampToIsoDateTime(issue.updated),
    resolved: timestampToIsoDateTime(issue.resolved),
  };
}

/**
 * Map YoutrackIssue to brief version (without description fields)
 */
export function mapIssueBrief(issue: YoutrackIssue): MappedYoutrackIssue {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { description, wikifiedDescription, ...rest } = issue;

  return { ...rest, assignee: getAssignee(issue) };
}

/**
 * Map YoutrackWorkItem to MappedYoutrackWorkItem
 */
export function mapWorkItem(item: YoutrackWorkItem): MappedYoutrackWorkItem {
  const mapped = {
    ...item,
    date: timestampToIsoDate(item.date) ?? "",
  };

  return mapped;
}

/**
 * Map YoutrackIssueComment to MappedYoutrackIssueComment
 */
export function mapComment(
  comment: YoutrackIssueComment,
  baseUrl?: string,
  issueId?: string,
): MappedYoutrackIssueComment {
  const mapped = {
    ...comment,
    created: timestampToIsoDateTime(comment.created) ?? "",
    updated: timestampToIsoDateTime(comment.updated),
    commentUrl: baseUrl && issueId ? generateCommentUrl(baseUrl, issueId, comment.id) : undefined,
  };

  return mapped;
}

/**
 * Map array of issues
 */
export function mapIssues(issues: YoutrackIssue[]): MappedYoutrackIssue[] {
  return issues.map(mapIssue);
}

/**
 * Map array of work items
 */
export function mapWorkItems(items: YoutrackWorkItem[]): MappedYoutrackWorkItem[] {
  return items.map(mapWorkItem);
}

/**
 * Map array of comments
 */
export function mapComments(
  comments: YoutrackIssueComment[],
  baseUrl?: string,
  issueId?: string,
): MappedYoutrackIssueComment[] {
  return comments.map((comment) => mapComment(comment, baseUrl, issueId));
}

/**
 * Format file size in bytes to human-readable format
 */
export function formatFileSize(bytes: number): string {
  if (bytes === 0) {
    return "0 Bytes";
  }

  const k = 1024;
  const sizes = ["Bytes", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));

  return `${Math.round((bytes / Math.pow(k, i)) * 100) / 100} ${sizes[i]}`;
}

/**
 * Map YoutrackAttachment to MappedYoutrackAttachment
 */
export function mapAttachment(attachment: YoutrackAttachment): MappedYoutrackAttachment {
  return {
    id: attachment.id,
    name: attachment.name,
    author: attachment.author
      ? {
          id: attachment.author.id,
          login: attachment.author.login,
          name: attachment.author.name,
        }
      : undefined,
    created: timestampToIsoDateTime(attachment.created) ?? "",
    updated: timestampToIsoDateTime(attachment.updated),
    size: attachment.size,
    sizeFormatted: formatFileSize(attachment.size),
    mimeType: attachment.mimeType,
    extension: attachment.extension,
    url: attachment.url,
    thumbnailURL: attachment.thumbnailURL,
  };
}

/**
 * Map array of attachments
 */
export function mapAttachments(attachments: YoutrackAttachment[]): MappedYoutrackAttachment[] {
  return attachments.map(mapAttachment);
}

/**
 * Mapped activity item with ISO datetime strings
 */
export interface MappedYoutrackActivityItem {
  id: string;
  timestamp: string;
  author?: {
    id: string;
    login: string;
    name?: string | undefined;
  } | undefined;
  category?: {
    id: string;
  } | undefined;
  target?: {
    text?: string | undefined;
  } | undefined;
  added?: Array<{
    name?: string | undefined;
    id?: string | undefined;
    login?: string | undefined;
  }> | undefined;
  removed?: Array<{
    name?: string | undefined;
    id?: string | undefined;
    login?: string | undefined;
  }> | undefined;
  $type?: string | undefined;
}

/**
 * Map YoutrackActivityItem to MappedYoutrackActivityItem
 */
export function mapActivityItem(activity: YoutrackActivityItem): MappedYoutrackActivityItem {
  return {
    id: activity.id,
    timestamp: timestampToIsoDateTime(activity.timestamp) ?? "",
    author: activity.author,
    category: activity.category,
    target: activity.target,
    added: activity.added,
    removed: activity.removed,
    $type: activity.$type,
  };
}

/**
 * Map array of activity items
 */
export function mapActivityItems(activities: YoutrackActivityItem[]): MappedYoutrackActivityItem[] {
  return activities.map(mapActivityItem);
}
