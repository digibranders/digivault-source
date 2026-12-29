import { fitInlineMenuList } from "./fit-inline-menu-list";

describe("fitInlineMenuList", () => {
  const viewport = { width: 1280, height: 720 };
  const field = { top: 100, left: 200, width: 300, height: 40 };

  it("sits under the field and is wide enough to read next to a narrow field", () => {
    expect(fitInlineMenuList(field, 200, viewport)).toEqual({
      top: "142px",
      left: "200px",
      width: "380px",
      height: "200px",
      maxHeight: 570,
    });
  });

  it("is as wide as a field that is wider", () => {
    expect(fitInlineMenuList({ ...field, width: 600 }, 200, viewport).width).toBe("600px");
  });

  it("moves left when the field is near the right edge of the window", () => {
    expect(fitInlineMenuList({ ...field, left: 1100, width: 170 }, 200, viewport).left).toBe(
      "892px",
    );
  });

  it("goes above the field when there is more room there", () => {
    const { top, height } = fitInlineMenuList({ ...field, top: 600 }, 400, viewport);

    expect({ top, height }).toEqual({ top: "198px", height: "400px" });
  });

  it("stays below and gets shorter when there is less room above", () => {
    const { top, height, maxHeight } = fitInlineMenuList(field, 900, viewport);

    expect({ top, height, maxHeight }).toEqual({ top: "142px", height: "570px", maxHeight: 570 });
  });

  it("fits a phone sized window", () => {
    const { left, width } = fitInlineMenuList({ ...field, left: 16, width: 343 }, 200, {
      width: 375,
      height: 667,
    });

    expect({ left, width }).toEqual({ left: "8px", width: "359px" });
  });

  it("has no height until the list has been drawn", () => {
    expect(fitInlineMenuList(field, 0, viewport).height).toBe("0px");
  });
});
