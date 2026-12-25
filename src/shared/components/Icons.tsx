import { GROUP_COLORS } from "../constants";
import { getHostname, normalizeDomain } from "../utils";

export function Brand() {
  return (
    <div className="brand">
      <svg className="logo" viewBox="0 0 36 36" fill="none" aria-hidden="true">
        <g
          transform="rotate(-11 18 18)"
          stroke="#30251e"
          strokeWidth="1.65"
          strokeLinejoin="round"
        >
          <path d="M4 24V7Q4 4 7 4H14L18 8H29Q32 8 32 11V24Z" fill="#FFA866" />
          <path
            d="M4 26V13Q4 10 7 10H20L23 7H29Q32 7 32 10V25Z"
            fill="#A89CF4"
          />
          <path
            d="M3 17Q3 14 6 14H14L17 17H30Q33 17 33 20V28Q33 31 30 31H6Q3 31 3 28Z"
            fill="#FFD872"
          />
          <path
            d="M12 21.8v2.1M24 21.8v2.1M16.2 24.4q1.8 2.4 3.6 0"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </g>
      </svg>
      Auto Tab Router
    </div>
  );
}

const paths = {
  sync: "M3 8h17l-4-4M21 16H4l4 4",
  moon: "M20.7 14A9 9 0 0 1 10 3.3 9 9 0 1 0 20.7 14Z",
  sun: "M16.4 12a4.4 4.4 0 1 1-8.8 0 4.4 4.4 0 1 1 8.8 0ZM12 1.5V4m0 16v2.5M1.5 12H4m16 0h2.5M4.5 4.5l1.8 1.8m11.4 11.4 1.8 1.8m0-15-1.8 1.8M6.3 17.7l-1.8 1.8",
  system: "M5 4h14q2 0 2 2v9q0 2-2 2H5q-2 0-2-2V6q0-2 2-2Zm7 13v3m-4 0h8",
  search: "M17 10.5a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0ZM15.4 15.4l5 5",
  plus: "M12 5v14M5 12h14",
  dots: "M5 12h.1M12 12h.1M19 12h.1",
  down: "m6 9 6 6 6-6",
  check: "M5 12.5 10 17 19 7",
  window:
    "M3 6q0-2 2-2h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2ZM3 9h18M7 6.5h.2M10 6.5h.2",
  close: "M6 6l12 12M18 6 6 18",
  settings:
    "M9.8 2.9q.1-.6.7-.6h3q.6 0 .7.6l.4 1.9 1.9 1.1 1.9-.6q.5-.2.8.3l1.6 2.7q.3.5-.1.9l-1.5 1.5v2.6l1.5 1.5q.4.4.1.9l-1.6 2.7q-.3.5-.8.3l-1.9-.6-1.9 1.1-.4 1.9q-.1.6-.7.6h-3q-.6 0-.7-.6l-.4-1.9-1.9-1.1-1.9.6q-.5.2-.8-.3l-1.6-2.7q-.3-.5.1-.9l1.5-1.5v-2.6L3.3 9.2q-.4-.4-.1-.9l1.6-2.7q.3-.5.8-.3l1.9.6 1.9-1.1ZM15.3 12a3.3 3.3 0 1 1-6.6 0 3.3 3.3 0 1 1 6.6 0Z",
};

export function Icon({
  name,
  size = 17,
}: {
  name: keyof typeof paths;
  size?: number;
}) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={name === "dots" ? 3.2 : 1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
    </svg>
  );
}

const sites = [
  {
    domain: "chatgpt.com",
    name: "chat",
    glyph: (
      <>
        <g
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinejoin="round"
        >
          {Array.from({ length: 6 }, (_, i) => (
            <path
              key={i}
              transform={`rotate(${i * 60} 12 12)`}
              d="M8.75 13.88V6.65A5.15 5.15 0 0 1 18.34 4"
            />
          ))}
        </g>
      </>
    ),
  },
  {
    domain: "claude.ai",
    name: "claude",
    glyph: (
      <>
        <g stroke="currentColor" strokeLinecap="round">
          {Array.from({ length: 13 }, (_, i) => (
            <path
              key={i}
              strokeWidth={[2.6, 1.8, 2, 2.55][i % 4]}
              transform={`rotate(${i * 27.7} 12 12)`}
              d={`M12 12 11 ${[2.5, 1.4, 3, 2][i % 4]}`}
            />
          ))}
        </g>
      </>
    ),
  },
  {
    domain: "github.com",
    name: "github",
    glyph: (
      <>
        <circle cx="12" cy="12" r="11.7" fill="currentColor" />
        <path
          fill="#fff"
          d="M7 8q-.7-1.6 0-3.4 1.5 0 3.1 1.3a12 12 0 0 1 3.8 0Q15.5 4.6 17 4.6q.7 1.8 0 3.4 1.5 1.3 1.5 3.4 0 4.6-4.8 5.1.9.6.9 2.4v4.9H9.4v-3.4q-3.1.9-4.3-1.8-.6-1.2-1.6-1.7-.1-.7 1.3-.3 1 .2 1.9 1.7.8 1.2 2.8.5 0-1.1.9-2.3-4.9-.6-4.9-5.1Q5.5 9.3 7 8"
        />
      </>
    ),
  },
  {
    domain: "cloud.google.com",
    name: "cloud",
    glyph: (
      <>
        <g fill="none" strokeWidth="4" stroke="currentColor">
          <path stroke="#e9513e" d="M6 12a6.3 6.3 0 0 1 11.4-4.3" />
          <path stroke="#3783eb" d="M15.8 10.5a4.5 4.5 0 1 1 1.7 8.7H12" />
          <path stroke="#24aa6e" d="M12 19.2H7a4.6 4.6 0 0 1-3.5-1.6" />
          <path stroke="#fcbb0f" d="M3.55 17.65a4.6 4.6 0 1 1 7.65-5" />
        </g>
      </>
    ),
  },
  {
    domain: "developer.mozilla.org",
    name: "mdn",
    glyph: (
      <>
        <path
          stroke="currentColor"
          strokeWidth="2"
          fill="none"
          d="M1 18 6 5l1 12L13 5l-2 13M14 19h9"
        />
      </>
    ),
  },
  {
    domain: "notion.so",
    name: "notion",
    glyph: (
      <>
        <path
          d="M2 3 17 1.8 22 5v16l-15 1-5-4ZM2 3l5 3 15-1M7 6v16M10 18h3m-1.5 0V9l6 8.5V8.7M16 8.8l3-.2M10 9.1h1.5"
          stroke="currentColor"
          strokeWidth="1.5"
          fill="none"
          strokeLinejoin="round"
        />
      </>
    ),
  },
  {
    domain: "linear.app",
    name: "linear",
    glyph: (
      <>
        <circle cx="12" cy="12" r="11.7" fill="currentColor" />
        <path
          stroke="var(--cut,#fff)"
          strokeWidth="1.55"
          d="M2 4 20 22M0 7 17 24M0 12 12 24"
        />
      </>
    ),
  },
];

export function SiteIcon({ pattern }: { pattern: string }) {
  const host = /^https?:\/\//i.test(pattern)
    ? getHostname(pattern) || pattern
    : normalizeDomain(pattern);
  const site = sites.find(
    (s) => host === s.domain || host.endsWith("." + s.domain),
  );
  if (site)
    return (
      <span aria-hidden="true" className={"fav " + site.name}>
        <svg viewBox="0 0 24 24">{site.glyph}</svg>
      </span>
    );
  let hash = 0;
  for (const char of host) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  const initial = host.replace(/^www\./, "").match(/[\p{L}\p{N}]/u)?.[0] ?? "#";
  return (
    <span
      aria-hidden="true"
      className="fav initial"
      data-color={GROUP_COLORS[hash % GROUP_COLORS.length]}
    >
      {initial.toUpperCase()}
    </span>
  );
}
