/** Quiz text with `code` between backticks shown in a monospaced font, where l, I and 1 differ. */
export function RichText({ text }: { text: string }) {
  return text.split(/(`[^`]+`)/).map((part, i) =>
    i % 2 === 1 ? (
      <code key={i} className="rounded-[0.25em] bg-(--code-bg,rgb(0_0_0/0.25)) box-decoration-clone px-[0.3em] py-[0.05em] font-mono text-[0.92em] font-bold [font-variant-ligatures:none]">
        {part.slice(1, -1)}
      </code>
    ) : (
      part
    ),
  );
}
