export interface AuthUser {
  id: string;
  name: string;
  email?: string;
  phone?: string;
  authMethod: 'EMAIL' | 'PHONE' | 'GUEST';
  isVerified: boolean;
  biometricEnabled: boolean;
  createdAt: string;
}

export interface PasswordStrength {
  score: number; // 0 to 4
  label: 'Weak' | 'Fair' | 'Good' | 'Strong';
  hasMinLength: boolean;
  hasUppercase: boolean;
  hasNumber: boolean;
  hasSpecialChar: boolean;
}

// RFC 5322 compliant email regex
const EMAIL_REGEX = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/;

export function validateEmail(email: string): { isValid: boolean; error?: string } {
  const trimmed = email.trim();
  if (!trimmed) {
    return { isValid: false, error: 'Email address is required' };
  }
  if (!EMAIL_REGEX.test(trimmed)) {
    return { isValid: false, error: 'Please enter a valid email address (e.g. user@example.com)' };
  }
  return { isValid: true };
}

export function validateIndianPhone(phone: string): { isValid: boolean; formatted: string; error?: string } {
  const digitsOnly = phone.replace(/\D/g, '');
  
  // Extract 10-digit Indian mobile number
  let core10 = digitsOnly;
  if (digitsOnly.startsWith('91') && digitsOnly.length === 12) {
    core10 = digitsOnly.slice(2);
  } else if (digitsOnly.startsWith('0') && digitsOnly.length === 11) {
    core10 = digitsOnly.slice(1);
  }

  if (core10.length !== 10) {
    return { isValid: false, formatted: phone, error: 'Please enter a valid 10-digit Indian mobile number' };
  }

  // Indian mobile numbers begin with 6, 7, 8, 9
  if (!/^[6-9]/.test(core10)) {
    return { isValid: false, formatted: phone, error: 'Indian mobile numbers must start with 6, 7, 8, or 9' };
  }

  return {
    isValid: true,
    formatted: `+91 ${core10.slice(0, 5)} ${core10.slice(5)}`,
  };
}

export function evaluatePasswordStrength(password: string): PasswordStrength {
  const hasMinLength = password.length >= 8;
  const hasUppercase = /[A-Z]/.test(password);
  const hasNumber = /[0-9]/.test(password);
  const hasSpecialChar = /[^A-Za-z0-9]/.test(password);

  let score = 0;
  if (hasMinLength) score++;
  if (hasUppercase) score++;
  if (hasNumber) score++;
  if (hasSpecialChar) score++;

  let label: PasswordStrength['label'] = 'Weak';
  if (score === 4) label = 'Strong';
  else if (score === 3) label = 'Good';
  else if (score === 2) label = 'Fair';

  return {
    score,
    label,
    hasMinLength,
    hasUppercase,
    hasNumber,
    hasSpecialChar,
  };
}
