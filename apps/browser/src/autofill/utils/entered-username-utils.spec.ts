import { mock } from "jest-mock-extended";

import AutofillField from "../models/autofill-field";
import AutofillPageDetails from "../models/autofill-page-details";
import { PageDetail } from "../services/abstractions/autofill.service";

import {
  findEnteredUsername,
  findEnteredUsernameInPageDetails,
  matchesEnteredUsername,
  sortByEnteredUsername,
} from "./entered-username-utils";

const isUsernameField = (field: AutofillField) => field.type === "email";

const field = (overrides: Partial<AutofillField>) =>
  ({ type: "email", viewable: true, form: "login", value: "", ...overrides }) as AutofillField;

describe("findEnteredUsername", () => {
  it("returns the value of the username field in the given form", () => {
    const fields = [
      field({ form: "newsletter", value: "news@example.com" }),
      field({ value: "jane@example.com" }),
      field({ type: "password", value: "secret" }),
    ];

    expect(findEnteredUsername(fields, isUsernameField, "login")).toBe("jane@example.com");
  });

  it("returns an empty string while the form's username field is empty", () => {
    const fields = [field({ form: "newsletter", value: "news@example.com" }), field({})];

    expect(findEnteredUsername(fields, isUsernameField, "login")).toBe("");
  });

  it("prefers the field the user can see over a hidden one", () => {
    const fields = [
      field({ viewable: false, value: "old@example.com" }),
      field({ value: "jane@example.com" }),
    ];

    expect(findEnteredUsername(fields, isUsernameField, "login")).toBe("jane@example.com");
  });

  it("reads a hidden field when the form shows none", () => {
    const fields = [field({ viewable: false, value: "jane@example.com" })];

    expect(findEnteredUsername(fields, isUsernameField, "login")).toBe("jane@example.com");
  });

  it("looks outside the form when the form has no username field", () => {
    const fields = [field({ form: null, value: "jane@example.com" })];

    expect(findEnteredUsername(fields, isUsernameField, "login")).toBe("jane@example.com");
  });

  it("returns undefined when the only username field is an empty one outside the form", () => {
    const fields = [field({ form: "newsletter" })];

    expect(findEnteredUsername(fields, isUsernameField, "login")).toBeUndefined();
  });

  it("treats fields without a form as belonging together", () => {
    const fields = [field({ form: undefined, value: "jane@example.com" })];

    expect(findEnteredUsername(fields, isUsernameField, null)).toBe("jane@example.com");
  });
});

describe("findEnteredUsernameInPageDetails", () => {
  const frame = (fields: AutofillField[]): PageDetail =>
    mock<PageDetail>({ details: { fields } as AutofillPageDetails });

  it("reads the form that holds the visible password field", () => {
    const pageDetails = [
      frame([
        field({ form: "newsletter", value: "news@example.com" }),
        field({ value: "jane@example.com" }),
        field({ type: "password" }),
      ]),
    ];

    expect(findEnteredUsernameInPageDetails(pageDetails, isUsernameField)).toBe("jane@example.com");
  });

  it("reads a sign-in form inside a frame", () => {
    const pageDetails = [
      frame([field({ form: "newsletter" })]),
      frame([field({ value: "jane@example.com" }), field({ type: "password" })]),
    ];

    expect(findEnteredUsernameInPageDetails(pageDetails, isUsernameField)).toBe("jane@example.com");
  });

  it("returns an empty string when the sign-in form's username field is empty", () => {
    const pageDetails = [frame([field({}), field({ type: "password" })])];

    expect(findEnteredUsernameInPageDetails(pageDetails, isUsernameField)).toBe("");
  });

  it("returns undefined when no frame has a username field", () => {
    const pageDetails = [frame([field({ type: "password" })])];

    expect(findEnteredUsernameInPageDetails(pageDetails, isUsernameField)).toBeUndefined();
  });
});

describe("matchesEnteredUsername", () => {
  it("ignores letter case and surrounding spaces", () => {
    expect(matchesEnteredUsername("Jane@Example.com", "  jane@example.COM ")).toBe(true);
  });

  it("does not match a username that only starts with the entered one", () => {
    expect(matchesEnteredUsername("jane@example.com", "jane")).toBe(false);
  });

  it.each([
    [undefined, "jane"],
    ["jane", undefined],
    ["", ""],
    [" ", " "],
  ])("does not match %j with %j", (username, enteredUsername) => {
    expect(matchesEnteredUsername(username, enteredUsername)).toBe(false);
  });
});

describe("sortByEnteredUsername", () => {
  const login = (name: string, username?: string) => ({ name, username });
  const logins = [
    login("first", "a@example.com"),
    login("second", "b@example.com"),
    login("third"),
    login("fourth", "B@example.com"),
  ];
  const sortedNames = (enteredUsername: string) =>
    sortByEnteredUsername(logins, ({ username }) => username, enteredUsername).map(
      ({ name }) => name,
    );

  it("puts the matches first and keeps both groups in order", () => {
    expect(sortedNames("b@example.com")).toEqual(["second", "fourth", "first", "third"]);
  });

  it("keeps the order when nothing matches", () => {
    expect(sortedNames("z@example.com")).toEqual(["first", "second", "third", "fourth"]);
  });
});
