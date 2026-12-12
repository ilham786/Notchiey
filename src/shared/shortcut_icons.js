export const SHORTCUT_ICONS = {
  youtube: {
    label: "YouTube",
    svg: `<polygon points="7 5 19 12 7 19 7 5" fill="currentColor" stroke="none"/>`,
  },
  ytmusic: {
    label: "YT Music",
    svg: `<rect x="4" y="4" width="12" height="12" rx="2.5"/><path d="M8 16v3a2 2 0 0 0 2 2h7a2 2 0 0 0 2-2v-7a2 2 0 0 0-2-2h-3"/><circle cx="9.5" cy="11.5" r="1.4" fill="currentColor" stroke="none"/><path d="M10.9 11.5V7.5l2.6-.7"/>`,
  },
  spotify: {
    label: "Spotify",
    svg: `<circle cx="12" cy="12" r="9"/><path d="M7.8 9.8c2.9-.8 6-.5 8.6.9M8.5 13c2.3-.6 4.8-.4 6.9.7M9.2 16c1.7-.4 3.5-.3 5 .5"/>`,
  },
  gmail: {
    label: "Mail",
    svg: `<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="m4 7 8 6 8-6"/>`,
  },
  calendar: {
    label: "Calendar",
    svg: `<rect x="3" y="5" width="18" height="16" rx="2.5"/><path d="M16 3v4M8 3v4M3 10h18"/>`,
  },
  github: {
    label: "Code",
    svg: `<path d="m8 8-4 4 4 4M16 8l4 4-4 4M13.5 5l-3 14"/>`,
  },
  explorer: {
    label: "Folder",
    svg: `<path d="M3 6.5A2.5 2.5 0 0 1 5.5 4H9l2 2.5h7.5A2.5 2.5 0 0 1 21 9v8.5a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5V6.5z"/>`,
  },
  downloads: {
    label: "Downloads",
    svg: `<path d="M12 4v11M7.5 11.5 12 16l4.5-4.5M5 20h14"/>`,
  },
  terminal: {
    label: "Terminal",
    svg: `<rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="m7.5 9.5 3 2.5-3 2.5M12.5 14.5h4"/>`,
  },
  snip: {
    label: "Snip",
    svg: `<path d="M6 3v12a2 2 0 0 0 2 2h12"/><path d="M3 6h12a2 2 0 0 1 2 2v12"/>`,
  },
  sound: {
    label: "Sound",
    svg: `<path d="M11 5 6 9H2v6h4l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/>`,
  },
  settings: {
    label: "Settings",
    svg: `<path d="M4 7h8M16 7h4M12 5v4M4 12h4M12 12h8M8 10v4M4 17h10M18 17h2M14 15v4"/>`,
  },
  globe: {
    label: "Web",
    svg: `<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>`,
  },
  app: {
    label: "App",
    svg: `<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>`,
  },
  star: {
    label: "Favorite",
    svg: `<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.2 6.4 20.2l1.1-6.2L3 9.6l6.2-.9L12 3z"/>`,
  },
  zap: {
    label: "Action",
    svg: `<path d="M13 2 4 14h7l-1 8 9-12h-7l1-8z"/>`,
  },
};

export function shortcutIconSvg(key) {
  const entry = SHORTCUT_ICONS[key] || SHORTCUT_ICONS.app;
  return `<svg viewBox="0 0 24 24">${entry.svg}</svg>`;
}
