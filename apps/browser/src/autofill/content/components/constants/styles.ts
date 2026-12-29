import { Theme } from "@bitwarden/common/platform/enums";

import { IconProps } from "../common-types";

/*
 * The values match the light and dark ramps in libs/components/src/tw-theme.css, which needs
 * Tailwind and so cannot be imported into a page.
 */
const lightTheme = {
  transparent: {
    hover: `rgb(27 26 23 / 0.06)`,
  },
  shadow: `rgb(27 26 23 / 0.16)`,
  primary: {
    100: `#f1f1f0`,
    300: `#a8a396`,
    600: `#292929`,
    700: `#1d1d1c`,
  },
  secondary: {
    100: `#f2f0ea`,
    300: `#e5e2d9`,
    500: `#938e80`,
    600: `#6f6a5e`,
    700: `#4d493f`,
  },
  success: {
    100: `#f0fdf4`,
    600: `#008236`,
    700: `#016630`,
  },
  danger: {
    100: `#fef2f2`,
    600: `#c10007`,
    700: `#9f0712`,
  },
  warning: {
    100: `#fff8f1`,
    600: `#b23300`,
    700: `#8a2800`,
  },
  info: {
    100: `#f2f0ea`,
    600: `#4d493f`,
    700: `#1b1a17`,
  },
  text: {
    main: `#1b1a17`,
    muted: `#6f6a5e`,
    contrast: `#ffffff`,
    alt2: `#ffffff`,
    code: `#b80017`,
  },
  background: {
    DEFAULT: `#ffffff`,
    alt: `#faf9f6`,
    alt2: `#292929`,
    alt3: `#1d1d1c`,
    alt4: `#0e0e0d`,
  },
  focus: `#0f0e0c`,
  passwordSpecial: `#b80017`,
  passwordNumber: `#1452c1`,
};

const darkTheme = {
  transparent: {
    hover: `rgb(255 255 255 / 0.05)`,
  },
  shadow: `rgb(0 0 0 / 0.6)`,
  primary: {
    100: `#272623`,
    300: `#a8a396`,
    600: `#f1ecdf`,
    700: `#ffffff`,
  },
  secondary: {
    100: `#282622`,
    300: `#38352e`,
    500: `#6f6a5e`,
    600: `#a8a396`,
    700: `#cfcbbe`,
  },
  success: {
    100: `#032e15`,
    600: `#18dc7a`,
    700: `#7bf1a8`,
  },
  danger: {
    100: `#460809`,
    600: `#ff6467`,
    700: `#ffa2a2`,
  },
  warning: {
    100: `#441600`,
    600: `#ff894a`,
    700: `#ffb68a`,
  },
  info: {
    100: `#282622`,
    600: `#cfcbbe`,
    700: `#faf9f6`,
  },
  text: {
    main: `#faf9f6`,
    muted: `#a8a396`,
    contrast: `#1b1a17`,
    alt2: `#ffffff`,
    code: `#ff8d85`,
  },
  background: {
    DEFAULT: `#1b1a17`,
    alt: `#0f0e0c`,
    alt2: `#282622`,
    alt3: `#38352e`,
    alt4: `#0f0e0c`,
  },
  focus: `#ffffff`,
  passwordSpecial: `#ff8d85`,
  passwordNumber: `#8fb3f5`,
};

export const themes = {
  light: lightTheme,
  dark: darkTheme,

  // For compatibility
  system: lightTheme,
};

export const spacing = {
  4: `16px`,
  3: `12px`,
  2: `8px`,
  "1.5": `6px`,
  1: `4px`,
};

export const border = {
  radius: {
    control: `6px`,
    large: `8px`,
    full: `9999px`,
  },
};

export const typography = {
  body1: `
    line-height: 24px;
    font-family: Inter, sans-serif;
    font-size: 16px;
  `,
  body2: `
    line-height: 20px;
    font-family: Inter, sans-serif;
    font-size: 14px;
  `,
  helperMedium: `
    line-height: 16px;
    font-family: Inter, sans-serif;
    font-size: 12px;
  `,
};

/** The ring that shows which control the keyboard is on. */
export const focusRing = (theme: Theme) => `
  :focus-visible {
    outline: 2px solid ${themes[theme].focus};
    outline-offset: 1px;
  }
`;

export const ruleNames = {
  fill: "fill",
  stroke: "stroke",
} as const;

type RuleName = (typeof ruleNames)[keyof typeof ruleNames];

/*
 * `color` is an intentionally generic name here, since either fill or stroke may apply, due to
 * inconsistent SVG construction. This consequently precludes dynamic multi-colored icons here.
 */
export const buildIconColorRule = (color: string, rule: RuleName = ruleNames.fill) => `
  ${rule}: ${color};
`;

export const resolveIconColor = ({ color, disabled, theme }: IconProps) =>
  disabled ? themes[theme].secondary["300"] : color || themes[theme].text.main;

export const animations = {
  spin: `
    0% {
      transform: rotate(0deg);
    }
    100% {
      transform: rotate(359deg);
    }
  `,
};

export function scrollbarStyles(theme: Theme, color?: { thumb?: string; track?: string }) {
  const thumbColor = color?.thumb || themes[theme].secondary["500"];
  const trackColor = color?.track || themes[theme].background.alt;

  return {
    /* FireFox & Chrome support */
    default: `
      scrollbar-color: ${thumbColor} ${trackColor};
    `,
    /* Safari Support */
    safari: `
      ::-webkit-scrollbar {
        overflow: auto;
      }
      ::-webkit-scrollbar-thumb {
        border-width: 4px;
        border-style: solid;
        border-radius: 0.5rem;
        border-color: transparent;
        background-clip: content-box;
        background-color: ${thumbColor};
      }
      ::-webkit-scrollbar-track {
        ${trackColor};
      }
      ::-webkit-scrollbar-thumb:hover {
        ${themes[theme].secondary["600"]};
      }
    `,
  };
}
