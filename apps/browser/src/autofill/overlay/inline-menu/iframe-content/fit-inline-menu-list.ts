import { InlineMenuFieldRect } from "../abstractions/autofill-inline-menu-iframe.service";

const MIN_LIST_WIDTH = 380;
const GAP_TO_FIELD = 2;
const GAP_TO_WINDOW = 8;

/**
 * Works out where the dropdown goes for a field, so that it is readable next to a narrow field and
 * always inside the window.
 *
 * @param field - The focused field, in viewport pixels.
 * @param contentHeight - The height the list asks for. Zero until its first render.
 * @param viewport - The size of the window.
 * @returns Styles for the list's frame, and the most height its content may take.
 */
export function fitInlineMenuList(
  field: InlineMenuFieldRect,
  contentHeight: number,
  viewport: { width: number; height: number },
) {
  const fieldBottom = field.top + field.height;
  const roomBelow = viewport.height - fieldBottom - GAP_TO_FIELD - GAP_TO_WINDOW;
  const roomAbove = field.top - GAP_TO_FIELD - GAP_TO_WINDOW;
  const mostRoom = Math.max(roomBelow, roomAbove, 0);

  const placedAbove = contentHeight > roomBelow && roomAbove > roomBelow;
  const height = Math.min(contentHeight, mostRoom);

  const width = Math.min(Math.max(field.width, MIN_LIST_WIDTH), viewport.width - GAP_TO_WINDOW * 2);
  const furthestLeft = viewport.width - GAP_TO_WINDOW - width;

  return {
    top: `${placedAbove ? field.top - GAP_TO_FIELD - height : fieldBottom + GAP_TO_FIELD}px`,
    left: `${Math.max(Math.min(field.left, furthestLeft), 0)}px`,
    width: `${width}px`,
    height: `${height}px`,
    maxHeight: mostRoom,
  };
}
