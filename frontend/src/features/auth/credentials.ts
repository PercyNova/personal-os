export interface CredentialErrors {
  email?: string
  password?: string
}

export function validateCredentials(
  email: string,
  password: string,
): CredentialErrors {
  const errors: CredentialErrors = {}
  const trimmed = email.trim()
  if (!trimmed) {
    errors.email = "Enter the email address for this account."
  } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
    errors.email = "That does not look like a valid email address."
  }
  if (!password) {
    errors.password = "Enter your password."
  } else if (password.length < 8) {
    errors.password = "Passwords are at least 8 characters."
  }
  return errors
}
