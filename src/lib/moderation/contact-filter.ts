/**
 * Contact Information Filter Utility
 * Detects phone numbers, email addresses, external contact phrases, and social handles.
 * Used for moderation before delivering feedback or message content to counterparties.
 */

export interface ContactFilterResult {
  flagged: boolean
  reason?: 'phone_number' | 'email' | 'external_contact_keyword' | 'social_handle'
  snippet?: string
}

const EMAIL_REGEX = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/i

const PHONE_REGEX = /(?:\+?\d{1,3}[\s.-]?)?\(?\d{2,5}\)?[\s.-]?\d{3,5}[\s.-]?\d{3,5}|\b\d{10}\b|\b\d{3}[\s.-]\d{3}[\s.-]\d{4}\b/

const SOCIAL_HANDLE_REGEX = /(?:@[\w.]{3,30})|(?:(?:insta|ig|telegram|tg|snap|twitter|x|linkedin|fb|facebook)[\s:]+[\w.]{3,30})/i

const KEYWORD_REGEX = /\b(?:whatsapp|telegram|call me|my number|phone number|ping me|reach me at|text me at|contact me at|msg me at|chat on|dm me on|email me)\b/i

/**
 * Scans text for external contact patterns.
 * Returns flagged status, reason category, and matched text snippet if found.
 */
export function detectExternalContact(text: string | null | undefined): ContactFilterResult {
  if (!text || typeof text !== "string" || text.trim() === "") {
    return { flagged: false }
  }

  const cleanText = text.trim()

  // 1. Check for email addresses
  const emailMatch = cleanText.match(EMAIL_REGEX)
  if (emailMatch) {
    return {
      flagged: true,
      reason: 'email',
      snippet: emailMatch[0]
    }
  }

  // 2. Check for phone numbers
  const phoneMatch = cleanText.match(PHONE_REGEX)
  if (phoneMatch) {
    return {
      flagged: true,
      reason: 'phone_number',
      snippet: phoneMatch[0]
    }
  }

  // 3. Check for external contact phrases
  const keywordMatch = cleanText.match(KEYWORD_REGEX)
  if (keywordMatch) {
    return {
      flagged: true,
      reason: 'external_contact_keyword',
      snippet: keywordMatch[0]
    }
  }

  // 4. Check for social handles
  const socialMatch = cleanText.match(SOCIAL_HANDLE_REGEX)
  if (socialMatch) {
    return {
      flagged: true,
      reason: 'social_handle',
      snippet: socialMatch[0]
    }
  }

  return { flagged: false }
}
