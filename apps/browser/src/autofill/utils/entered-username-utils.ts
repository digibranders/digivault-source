import type AutofillField from "../models/autofill-field";
import type { PageDetail } from "../services/abstractions/autofill.service";

/**
 * Finds the username entered for a sign-in form. A username field in the form decides on its own.
 * Without one, any other field on the page that holds a username counts.
 *
 * @param fields - The fields of one frame, with their current values.
 * @param isUsernameField - Whether a field takes a username.
 * @param form - The form to look in. Fields without a form count as one form.
 * @returns The username, an empty string when the form's username field is still empty, or
 * `undefined` when there is no username field to read.
 */
export function findEnteredUsername(
  fields: AutofillField[],
  isUsernameField: (field: AutofillField) => boolean,
  form: string | null | undefined,
): string | undefined {
  const usernameFields = fields.filter(isUsernameField);
  const fieldsInForm = usernameFields.filter((field) => (field.form ?? null) === (form ?? null));
  if (!fieldsInForm.length) {
    return findFilledValue(usernameFields);
  }

  const formShowsUsername = fieldsInForm.some((field) => field.viewable);
  return findFilledValue(fieldsInForm) ?? (formShowsUsername ? "" : undefined);
}

/** What the user can see wins: hidden fields are only read when no field is visible. */
function findFilledValue(fields: AutofillField[]): string | undefined {
  const visibleFields = fields.filter((field) => field.viewable);
  const filledField = (visibleFields.length ? visibleFields : fields).find((field) =>
    field.value?.trim(),
  );
  return filledField?.value ?? undefined;
}

export function isVisiblePasswordField(field: AutofillField): boolean {
  return field.type === "password" && field.viewable;
}

/**
 * Finds the username entered on a page: in the form of each frame's visible password field.
 *
 * @param pageDetails - The collected details of each frame.
 * @param isUsernameField - Whether a field takes a username.
 * @returns See {@link findEnteredUsername}.
 */
export function findEnteredUsernameInPageDetails(
  pageDetails: PageDetail[],
  isUsernameField: (field: AutofillField) => boolean,
): string | undefined {
  const usernames = pageDetails.map(({ details }) => {
    const fields = details?.fields ?? [];
    const passwordField = fields.find(isVisiblePasswordField);
    return findEnteredUsername(fields, isUsernameField, passwordField?.form);
  });

  return usernames.find((username) => username) ?? usernames.find((username) => username === "");
}

/** Whether a saved username is the entered one. Letter case and surrounding spaces do not matter. */
export function matchesEnteredUsername(
  username: string | null | undefined,
  enteredUsername: string | null | undefined,
): boolean {
  const normalizedUsername = username?.trim().toLowerCase();
  return !!normalizedUsername && normalizedUsername === enteredUsername?.trim().toLowerCase();
}

/** Puts the items with the entered username first. Items that tie keep their order. */
export function sortByEnteredUsername<T>(
  items: T[],
  getUsername: (item: T) => string | null | undefined,
  enteredUsername: string | null | undefined,
): T[] {
  const rank = (item: T) => Number(matchesEnteredUsername(getUsername(item), enteredUsername));
  return [...items].sort((a, b) => rank(b) - rank(a));
}
