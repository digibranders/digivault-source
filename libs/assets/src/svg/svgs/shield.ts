import { svg } from "../svg";

// DigiVault mark. The export name is upstream's, so its imports keep working.
const BitwardenShield = svg`
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" fill="none">
    <rect class="tw-fill-spark" width="32" height="32" rx="9"/>
    <path class="tw-fill-black" fill-rule="evenodd" d="M9.5 7h6c5.2 0 9 3.9 9 9s-3.8 9-9 9h-6V7Zm6.6 5.1a2.4 2.4 0 0 0-1.2 4.48v3.62h2.4v-3.62a2.4 2.4 0 0 0-1.2-4.48Z"/>
  </svg>
`;

export { BitwardenShield };
