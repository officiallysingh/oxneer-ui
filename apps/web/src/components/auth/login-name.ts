/** What a person types to say who they are: their username, their email or their mobile number. */
import { MOBILE_PATTERN } from '@/lib/validation';

export type LoginNameKind = 'email' | 'mobile' | 'username';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Which of the three a typed login name is. Whatever is neither an email nor a mobile number is a username. */
export function kindOfLoginName(loginName: string): LoginNameKind {
  const typed = loginName.trim();
  if (EMAIL_PATTERN.test(typed)) return 'email';
  if (MOBILE_PATTERN.test(typed)) return 'mobile';
  return 'username';
}

/** The email a person typed as their login name, or null when they typed something else. */
export function emailOfLoginName(loginName: string): string | null {
  return kindOfLoginName(loginName) === 'email' ? loginName.trim() : null;
}
