// Hamraah | Syeda Eeman Zahra | 242762 | BSCS-V-C
// Validation rules shared by several DTOs. Keeping them in one place means the
// register form, the profile form and the emergency contact form all accept
// exactly the same phone numbers, passwords and cities.
import type { TransformFnParams } from 'class-transformer';

// ---------- Regular expressions used with @Matches ----------

// Pakistani mobile number: 03 followed by 9 digits, e.g. 03001234567
export const PK_MOBILE_REGEX = /^03\d{9}$/;
// "$property" is replaced by class-validator with the field name (e.g. "phone")
export const PK_MOBILE_MESSAGE =
  '$property must be a Pakistani mobile number like 03001234567';

// At least one letter AND at least one number (the length is checked separately)
export const PASSWORD_REGEX = /^(?=.*[A-Za-z])(?=.*\d).+$/;
export const PASSWORD_MESSAGE =
  '$property must contain at least one letter and one number';
// bcrypt only reads the first 72 bytes of a password, so longer ones are refused
export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 72;

// Pakistani number plate: 2-4 letters, an optional middle part, then 1-4 digits.
// Accepts ICT-1234, LEB-12-1234, ICT-AQB-482, RIM-4521
export const PLATE_REGEX = /^[A-Z]{2,4}(-[A-Z0-9]{1,3})?-\d{1,4}$/;
export const PLATE_MESSAGE =
  '$property must look like ICT-1234, LEB-12-1234 or ICT-AQB-482';

// Hamraah only operates in the twin cities
export const SUPPORTED_CITIES = ['Islamabad', 'Rawalpindi'];

// ---------- class-transformer helpers used with @Transform ----------
// They run BEFORE validation, so the user can type " Ali@Mail.com " or
// "0300-1234567" and we still store a clean value.

// "  Ali Raza  " -> "Ali Raza"
export const trim = ({ value }: TransformFnParams): unknown =>
  typeof value === 'string' ? value.trim() : value;

// " Ali@Mail.com " -> "ali@mail.com" (emails are stored in lower case)
export const toLowerCaseEmail = ({ value }: TransformFnParams): unknown =>
  typeof value === 'string' ? value.trim().toLowerCase() : value;

// "0300-123 4567" -> "03001234567"
export const normalisePhone = ({ value }: TransformFnParams): unknown =>
  typeof value === 'string' ? value.replace(/[\s-]/g, '') : value;

// " ict 1234 " -> "ICT-1234"
export const normalisePlate = ({ value }: TransformFnParams): unknown =>
  typeof value === 'string'
    ? value.trim().toUpperCase().replace(/\s+/g, '-')
    : value;

// "islamabad" -> "Islamabad"
export const capitalise = ({ value }: TransformFnParams): unknown =>
  typeof value === 'string' && value.trim().length > 0
    ? value.trim()[0].toUpperCase() + value.trim().slice(1).toLowerCase()
    : value;

// "admin" -> "ADMIN" (used for enum query strings such as ?role=admin)
export const toUpperCase = ({ value }: TransformFnParams): unknown =>
  typeof value === 'string' ? value.trim().toUpperCase() : value;
