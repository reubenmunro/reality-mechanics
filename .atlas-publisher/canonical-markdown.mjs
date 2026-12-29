/** A presentation-only renderer. Links in prose remain authored references, never graph edges. */
export function createCanonicalRenderer(entries) {
  const esc = (value) =>
    String(value ?? "").replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    );
  const titles = new Map();
  const sourceNames = new Map();
  for (const entry of entries)
    for (const name of [entry.title, ...(entry.aliases || [])])
      titles.set(name.toLocaleLowerCase("en"), entry.id);
  for (const entry of entries) {
    const name = String(entry.sourcePath || "")
      .split("/")
      .at(-1)
      ?.replace(/\.md$/i, "")
      .toLocaleLowerCase("en");
    if (name)
      sourceNames.set(
        name,
        sourceNames.has(name) && sourceNames.get(name) !== entry.id
          ? null
          : entry.id,
      );
  }
  function resolveReference(target) {
    const name = String(target || "")
      .trim()
      .toLocaleLowerCase("en");
    if (titles.get(name))
      return { id: titles.get(name), via: "canonical title or authored alias" };
    if (sourceNames.get(name))
      return { id: sourceNames.get(name), via: "maintained source filename" };
    if (entries.some((entry) => entry.id === target))
      return { id: target, via: "exact canonical ID" };
    return null;
  }
  function inline(value) {
    const saved = [];
    const save = (html) => "\u0000" + (saved.push(html) - 1) + "\u0000";
    value = String(value || "")
      .replace(
        /\[\[([^\]|#]+)(?:#([^\]|]+))?(?:\|([^\]]+))?\]\]/g,
        (_all, target, anchor, label) => {
          const resolved = resolveReference(target),
            id = resolved?.id;
          return save(
            id
              ? '<a href="/atlas/' +
                  encodeURIComponent(id) +
                  '" data-entry-id="' +
                  esc(id) +
                  '" data-navigation-kind="authored-reference" data-reference-resolution="' +
                  esc(resolved.via) +
                  '" title="Authored reference resolved through ' +
                  esc(resolved.via) +
                  '; structural relations are listed separately">' +
                  esc(label || target) +
                  "</a>"
              : esc(label || target),
          );
        },
      )
      .replace(/\[([^\]]+)\]\(([^\s)]+)\)/g, (_all, label, href) => {
        const safe = /^(https?:\/\/|#|\/atlas\/)/i.test(href);
        return save(
          safe
            ? '<a href="' +
                esc(href) +
                '" rel="noreferrer">' +
                esc(label) +
                "</a>"
            : esc(label),
        );
      })
      .replace(/`([^`]+)`/g, (_all, code) =>
        save("<code>" + esc(code) + "</code>"),
      );
    return esc(value)
      .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
      .replace(/\*([^*\n]+)\*/g, "<em>$1</em>")
      .replace(
        /\u0000(\d+)\u0000/g,
        (_all, index) => saved[Number(index)] || "",
      );
  }
  function markdown(value) {
    const lines = String(value || "").split("\n");
    const blocks = [];
    let paragraph = [],
      list = [];
    function flush() {
      if (paragraph.length) {
        blocks.push(
          "<p>" +
            inline(paragraph.join("\n")).replaceAll("\n", "<br/>") +
            "</p>",
        );
        paragraph = [];
      }
      if (list.length) {
        blocks.push(
          "<ul>" +
            list.map((line) => "<li>" + inline(line) + "</li>").join("") +
            "</ul>",
        );
        list = [];
      }
    }
    for (let index = 0; index < lines.length; index++) {
      const line = lines[index];
      if (/^```/.test(line)) {
        flush();
        let code = [];
        const single = line.match(/^```(?:[\w-]+\s+)?(.*?)\s*```\s*$/);
        if (single) code = [single[1]];
        else {
          while (++index < lines.length && !/^```\s*$/.test(lines[index]))
            code.push(lines[index]);
        }
        blocks.push("<pre><code>" + esc(code.join("\n")) + "</code></pre>");
      } else if (/^#{1,6}\s/.test(line)) {
        flush();
        const [, prefix, text] = line.match(/^(#{1,6})\s+(.*)$/);
        const depth = Math.min(6, prefix.length + 1);
        blocks.push("<h" + depth + ">" + inline(text) + "</h" + depth + ">");
      } else if (/^[-*]\s+/.test(line)) {
        if (paragraph.length) flush();
        list.push(line.replace(/^[-*]\s+/, ""));
      } else if (!line.trim()) flush();
      else if (/^>\s?/.test(line)) {
        flush();
        blocks.push(
          "<blockquote>" + inline(line.replace(/^>\s?/, "")) + "</blockquote>",
        );
      } else {
        if (list.length) flush();
        paragraph.push(line);
      }
    }
    flush();
    return blocks.join("\n");
  }
  return { esc, inline, markdown, resolveReference };
}
