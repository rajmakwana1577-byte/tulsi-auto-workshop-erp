export function isValidMobile(mobile: string): boolean {
  if (!mobile.trim()) return true;
  const digits = mobile.replace(/\D/g, '');
  return digits.length === 10 || (digits.length === 12 && digits.startsWith('91'));
}

export function requireNonEmpty(value: string, fieldLabelGu: string): string | null {
  if (!value || !value.trim()) {
    return `કૃપા કરીને ${fieldLabelGu} દાખલ કરો.`;
  }
  return null;
}

export function validatePositiveNumber(value: string, fieldLabelGu: string, allowZero = true): string | null {
  if (value === '') return null;
  const n = Number(value);
  if (!Number.isFinite(n)) return `${fieldLabelGu} માન્ય સંખ્યા હોવી જોઈએ.`;
  if (allowZero ? n < 0 : n <= 0) {
    return allowZero ? `${fieldLabelGu} શૂન્ય કે તેથી વધુ હોવી જોઈએ.` : `${fieldLabelGu} શૂન્ય કરતાં વધુ હોવી જોઈએ.`;
  }
  return null;
}

export function validateMobileField(mobile: string, required = false): string | null {
  if (!mobile.trim()) {
    return required ? 'કૃપા કરીને મોબાઇલ નંબર દાખલ કરો.' : null;
  }
  if (!isValidMobile(mobile)) {
    return 'કૃપા કરીને ૧૦ અંકનો માન્ય મોબાઇલ નંબર દાખલ કરો.';
  }
  return null;
}

export function validateGstin(gstin: string): string | null {
  if (!gstin.trim()) return null;
  const cleaned = gstin.trim().toUpperCase();
  if (!/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/.test(cleaned)) {
    return 'કૃપા કરીને ૧૫ અક્ષરનો માન્ય GSTIN દાખલ કરો.';
  }
  return null;
}
