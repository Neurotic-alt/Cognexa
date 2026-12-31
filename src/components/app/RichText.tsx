import { Fragment, type ReactNode } from "react";
import katex from "katex";
import "katex/dist/katex.min.css";

/** Renders one LaTeX expression to safe HTML. Returns null if KaTeX cannot parse it. */
function renderTex(tex: string, display: boolean): string | null {
  try {
    return katex.renderToString(tex, {
      displayMode: display,
      throwOnError: false,
      strict: "ignore",
      output: "html",
      trust: false,
    });
  } catch {
    return null;
  }
}

/** $$...$$, \[...\], \(...\) and $...$ (may span lines). */
const MATH_PATTERN = /\$\$([\s\S]+?)\$\$|\\\[([\s\S]+?)\\\]|\\\(([\s\S]+?)\\\)|\$([^$]+?)\$/g;

/**
 * Replaces maths in the text with KaTeX nodes and NUL placeholders, so maths that
 * spans lines or sits inside a bullet stays in one piece after the text is split.
 */
function tokenizeMath(text: string): { clean: string; nodes: Map<string, ReactNode> } {
  const nodes = new Map<string, ReactNode>();
  let n = 0;
  const clean = text.replace(MATH_PATTERN, (match, dd, br, paren, single) => {
    const display = dd !== undefined || br !== undefined;
    const raw: string = dd ?? br ?? paren ?? single ?? "";
    // "$5 and $10" is money, not maths: inline maths has no space just inside the dollars.
    if (!display && paren === undefined && (raw.startsWith(" ") || raw.endsWith(" ") || raw.startsWith("\n") || raw.endsWith("\n"))) {
      return match;
    }
    const tex = raw.trim();
    if (!tex) return match;
    const html = renderTex(tex, display);
    if (html === null) return match;
    const key = `\u0000M${n++}\u0000`;
    nodes.set(
      key,
      display ? (
        <span
          key={key}
          className="block max-w-full overflow-x-auto overflow-y-hidden py-0.5 text-left"
          dangerouslySetInnerHTML={{ __html: html }}
        />
      ) : (
        <span
          key={key}
          className="inline-block max-w-full overflow-x-auto overflow-y-hidden align-middle"
          dangerouslySetInnerHTML={{ __html: html }}
        />
      ),
    );
    return key;
  });
  return { clean, nodes };
}

/** Renders code, **bold** and maths inside one line or phrase. */
function inline(text: string, nodes: Map<string, ReactNode>): ReactNode[] {
  return text.split(/(`[^`]+`|\*\*[^*]+\*\*|\u0000M\d+\u0000)/g).map((part, i) => {
    const math = nodes.get(part);
    if (math) return <Fragment key={i}>{math}</Fragment>;
    return part.startsWith("`") && part.endsWith("`") && part.length > 2 ? (
      <code key={i} className="rounded bg-muted px-1">{part.slice(1, -1)}</code>
    ) : part.startsWith("**") && part.endsWith("**") && part.length > 4 ? (
      <strong key={i} className="font-semibold text-foreground">
        {part.slice(2, -2)}
      </strong>
    ) : (
      <Fragment key={i}>{part}</Fragment>
    );
  });
}

/** Short inline text with **bold**, `code` and LaTeX maths rendered. */
export function MathText({ text }: { text: string }) {
  const { clean, nodes } = tokenizeMath(text);
  return <>{inline(clean, nodes)}</>;
}

/**
 * Safe formatter for tutor replies: paragraphs, "- " / "* " bullets, numbered
 * lines, **bold**, `code` and LaTeX maths. Never renders raw HTML from the model.
 */
export function RichText({ text, className }: { text: string; className?: string }) {
  const { clean, nodes } = tokenizeMath(text);
  const lines = clean.replace(/\r/g, "").split("\n");
  const blocks: ReactNode[] = [];
  let bullets: string[] = [];
  const flush = () => {
    if (bullets.length) {
      blocks.push(
        <ul key={`ul-${blocks.length}`} className="ml-4 list-disc space-y-1">
          {bullets.map((b, i) => (
            <li key={i}>{inline(b, nodes)}</li>
          ))}
        </ul>,
      );
      bullets = [];
    }
  };
  let code: string[] | null = null;
  const renderCode = (body: string[]) =>
    blocks.push(
      <pre
        key={"code-" + blocks.length}
        tabIndex={0}
        className="max-w-full overflow-x-auto rounded-xl border bg-background p-3 text-xs"
      >
        <code>{body.join("\n")}</code>
      </pre>,
    );
  for (const raw of lines) {
    if (raw.trimStart().startsWith("```")) {
      flush();
      if (code) {
        renderCode(code);
        code = null;
      } else code = [];
      continue;
    }
    if (code) {
      code.push(raw);
      continue;
    }
    const line = raw.trimEnd();
    const bullet = line.match(/^\s*[-*•]\s+(.*)$/);
    if (bullet) {
      bullets.push(bullet[1] ?? "");
      continue;
    }
    flush();
    if (!line.trim()) continue;
    const heading = line.match(/^#{1,6}\s+(.*)$/);
    blocks.push(
      <p key={`p-${blocks.length}`} className={heading ? "font-semibold" : undefined}>
        {inline(heading ? (heading[1] ?? "") : line, nodes)}
      </p>,
    );
  }
  flush();
  if (code) renderCode(code);
  return (
    <div className={`min-w-0 [overflow-wrap:anywhere] space-y-2 text-sm leading-relaxed ${className ?? ""}`}>
      {blocks}
    </div>
  );
}
