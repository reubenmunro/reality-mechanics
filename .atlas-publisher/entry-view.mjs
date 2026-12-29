/** The server and interactive reader render the same authored body and target record. */
export function renderCanonicalEntry(entry, renderer, sourceHash) {
  const { esc, markdown } = renderer;
  const sections = entry.content.sections || [];
  const source =
    "# " +
    entry.title +
    "\n\n" +
    entry.content.lead +
    "\n\n" +
    sections
      .map(
        (section) =>
          "#".repeat(section.depth) +
          " " +
          section.heading +
          "\n\n" +
          section.markdown,
      )
      .join("\n\n");
  const declarations = Object.entries(entry.conditions)
    .filter(([, value]) => Array.isArray(value?.targets))
    .map(
      ([key, value]) =>
        "<section><h3>" +
        esc(key) +
        "</h3>" +
        (value.targets.length
          ? "<ul>" +
            value.targets
              .map(
                (id) =>
                  '<li><a href="/atlas/' +
                  encodeURIComponent(id) +
                  '" data-entry-id="' +
                  esc(id) +
                  '" data-navigation-kind="declared-relation" data-from="' +
                  esc(entry.id) +
                  '" data-to="' +
                  esc(id) +
                  '" data-relation="' +
                  esc(key) +
                  '" data-traversed="outgoing">' +
                  esc(id) +
                  "</a></li>",
              )
              .join("") +
            "</ul>"
          : "<p>No target is declared.</p>") +
        (value.read
          ? "<div><small>Authored relation read</small>" +
            markdown(value.read) +
            "</div>"
          : "") +
        "</section>",
    )
    .join("");
  return (
    "<h1>" +
    esc(entry.title) +
    '</h1><p class="entry-meta">' +
    esc(
      [entry.id, entry.order || entry.register, entry.kind, entry.status].join(
        " · ",
      ),
    ) +
    '</p><div class="lead">' +
    markdown(entry.content.lead) +
    '</div><details open id="canonical-text"><summary>Complete canonical text</summary>' +
    sections
      .map((section, index) => {
        const level = Math.max(2, Math.min(6, Number(section.depth) || 2));
        return (
          '<section id="section-' +
          index +
          '"><h' +
          level +
          ">" +
          esc(section.heading) +
          "</h" +
          level +
          ">" +
          markdown(section.markdown) +
          "</section>"
        );
      })
      .join("") +
    "</details><details><summary>All declared relation targets and authored reads</summary>" +
    declarations +
    '</details><details><summary>Authored body as Markdown</summary><pre class="source-text">' +
    esc(source) +
    '</pre></details><p><a href="/ai/current/entries/' +
    encodeURIComponent(entry.id) +
    '.json">Complete machine-readable record</a> · <a href="/field#' +
    encodeURIComponent(entry.id) +
    '">View in the Observatory</a> · <a href="/feedback?entry=' +
    encodeURIComponent(entry.id) +
    '">Report an access difficulty</a></p><p class="identity">Determination: <code>' +
    esc(entry.determination) +
    "</code><br/>Canonical source: <code>" +
    esc(sourceHash) +
    "</code></p>"
  );
}
