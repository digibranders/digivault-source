import { TestBed } from "@angular/core/testing";

import { I18nService } from "@bitwarden/common/platform/abstractions/i18n.service";

import { ToastComponent } from "./toast.component";
import { calculateToastTimeout } from "./utils";

describe("Toast default timer", () => {
  it("should have a minimum of 5000ms", () => {
    expect(calculateToastTimeout("")).toBe(5000);
    expect(calculateToastTimeout([""])).toBe(5000);
    expect(calculateToastTimeout(" ")).toBe(5000);
  });

  it("should return an extra second for each 120 words", () => {
    expect(calculateToastTimeout("foo ".repeat(119))).toBe(5000);
    expect(calculateToastTimeout("foo ".repeat(120))).toBe(6000);
    expect(calculateToastTimeout("foo ".repeat(240))).toBe(7000);
    expect(calculateToastTimeout(["foo ".repeat(120), " \n foo ".repeat(120)])).toBe(7000);
  });
});

describe("Toast action", () => {
  it("runs the action and closes the toast", () => {
    TestBed.configureTestingModule({
      providers: [{ provide: I18nService, useValue: { t: (key: string) => key } }],
    });
    const fixture = TestBed.createComponent(ToastComponent);
    const run = jest.fn();
    const closed = jest.fn();
    fixture.componentRef.setInput("message", "Moved to Work");
    fixture.componentRef.setInput("action", { label: "Undo", run });
    fixture.componentInstance.onClose.subscribe(closed);
    fixture.detectChanges();

    fixture.nativeElement.querySelector("[data-testid=bit-toast-action]").click();

    expect(run).toHaveBeenCalledTimes(1);
    expect(closed).toHaveBeenCalledTimes(1);
  });
});
