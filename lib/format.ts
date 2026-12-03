export function fmt(n: number | null | undefined): string {
  if (!n || isNaN(n)) return "—";
  n = Math.round(n);
  if (n >= 1e9) return (n / 1e9).toFixed(1) + "B";
  if (n >= 1e6) return (n / 1e6).toFixed(1) + "M";
  if (n >= 1e3) return (n / 1e3).toFixed(1) + "K";
  return n.toLocaleString();
}

export function usd(n: number | null | undefined): string {
  if (!n) return "—";
  return "$" + Math.round(n).toLocaleString();
}

/** A deal total that was rounded down, e.g. "$370,000+". */
export const usdFloor = (n: number | null | undefined) => (n ? `${usd(n)}+` : "—");

export function initials(name: string): string {
  return (
    name.split(" ").slice(0, 2).map((w) => w[0] || "").join("").toUpperCase() || "VX"
  );
}

/** id: UC… channel id. handle: @name. user: legacy /user/ name. custom: /c/ name or bare text. */
export type ParsedYouTubeRef = { type: "id" | "handle" | "user" | "custom"; value: string };

export function parseYouTubeURL(raw: string): ParsedYouTubeRef {
  raw = raw.trim();
  const patterns: [RegExp, ParsedYouTubeRef["type"]][] = [
    [/youtube\.com\/@([\w.-]+)/, "handle"],
    [/youtube\.com\/c\/([\w.-]+)/, "custom"],
    [/youtube\.com\/user\/([\w.-]+)/, "user"],
    [/youtube\.com\/channel\/(UC[\w-]+)/, "id"],
  ];
  for (const [r, type] of patterns) {
    const m = raw.match(r);
    if (m) return { type, value: m[1] };
  }
  if (/^UC[\w-]{22}$/.test(raw)) return { type: "id", value: raw };
  if (raw.startsWith("@")) return { type: "handle", value: raw.slice(1) };
  return { type: "custom", value: raw };
}

/** Normalizes hand-typed niche names: "MOVIES" / "anime" -> "Movies" / "Anime"; mixed case is kept. */
export function tidyNiche(n: string | null | undefined): string {
  if (!n) return "";
  const t = n.trim();
  if (t !== t.toUpperCase() && t !== t.toLowerCase()) return t;
  return t.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
}

/** Niche for display, "—" when missing. */
export const nicheLabel = (n: string | null | undefined) => (n ? tidyNiche(n) : "—");

/** First niche from a "Movies / Recap" style entry, for "Verified X channel" labels. */
export const nicheShort = (n: string | null | undefined) => (n ? tidyNiche(n.split(/[/,]/)[0]) : "Channel");
