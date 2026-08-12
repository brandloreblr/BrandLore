import { createHash } from 'crypto';

/**
 * Computes a consistent dynamic conversation UUID for a pair of user IDs.
 * Format: Standard 36-character UUID string (xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx)
 */
export function getConversationId(user1: string, user2: string): string {
  if (!user1 || !user2) return '';
  const sorted = [user1, user2].sort().join(':');
  const hex = createHash('md5').update(`brandlore-convo:${sorted}`).digest('hex');
  return `${hex.substring(0, 8)}-${hex.substring(8, 12)}-${hex.substring(12, 16)}-${hex.substring(16, 20)}-${hex.substring(20, 32)}`;
}
