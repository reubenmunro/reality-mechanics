/** Presentation controller; receives generated data and pure shared read functions. */
export function atlasReaderClient(
  config,
  discovery,
  traversal,
  createRenderer,
  renderEntry,
) {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const search = $("atlas-search"),
    scope = $("atlas-scope"),
    list = $("entry-list"),
    count = $("index-count"),
    article = $("entry");
  let entries = [],
    byId = new Map(),
    prepared = [],
    renderer,
    selected = "",
    page = 0,
    requestNumber = 0,
    controller;
  const pageSize = 30,
    visits = [];
  function esc(value) {
    return String(value ?? "").replace(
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
  }
  function parameters() {
    const params = new URLSearchParams(location.search);
    return {
      query: params.get("q") || "",
      scope: params.get("scope") || "",
      page: Math.max(0, Number(params.get("page")) || 0),
      direction: ["outgoing", "incoming", "both"].includes(
        params.get("direction"),
      )
        ? params.get("direction")
        : "outgoing",
      depth: ["1", "2", "3"].includes(params.get("depth"))
        ? params.get("depth")
        : "1",
      relations: params.has("r")
        ? params
            .get("r")
            .split(",")
            .filter((key) => config.relations.includes(key))
        : config.relations,
    };
  }
  function restoreGraph(state) {
    $("relation-direction").value = state.direction;
    $("relation-depth").value = state.depth;
    for (const input of $("relation-filters").querySelectorAll("input"))
      input.checked = state.relations.includes(input.value);
  }
  function pathFor(id) {
    const url = new URL(
      id ? "/atlas/" + encodeURIComponent(id) : "/atlas",
      location.origin,
    );
    if (search.value.trim())
      url.searchParams.set("q", search.value.trim().slice(0, 200));
    if (scope.value) url.searchParams.set("scope", scope.value);
    if (page) url.searchParams.set("page", String(page));
    const graph = relationOptions();
    if (graph.direction !== "outgoing")
      url.searchParams.set("direction", graph.direction);
    if (graph.depth !== 1) url.searchParams.set("depth", String(graph.depth));
    if (graph.relations.length !== config.relations.length)
      url.searchParams.set("r", graph.relations.join(",") || "none");
    return url.pathname + url.search;
  }
  function storeLocation(
    push = false,
    id = selected,
    context = history.state?.context || null,
  ) {
    history[push ? "pushState" : "replaceState"](
      { entryId: id, context },
      "",
      pathFor(id),
    );
  }
  function renderIndex() {
    const results = discovery.search(prepared, search.value, {
      scope: scope.value,
    });
    page = Math.min(
      page,
      Math.max(0, Math.ceil(results.length / pageSize) - 1),
    );
    const start = page * pageSize,
      shown = results.slice(start, start + pageSize);
    count.textContent =
      results.length +
      " of " +
      entries.length +
      " entries" +
      (results.length
        ? " · " + (start + 1) + "–" + (start + shown.length)
        : "");
    $("search-bound").textContent = search.value.trim()
      ? "Suggested relevance only. Open an entry to inspect its authored text and declared relations."
      : "Browse canonical entries. A discipline filter describes repository scope, not every possible relevance.";
    list.innerHTML = shown
      .map((result) => {
        const entry = result.entry;
        const evidence = result.hints.length
          ? "Vocabulary hint: " +
            result.hints.flatMap((hint) => hint.terms).join(", ")
          : result.matchedTerms.length
            ? "Text match: " + result.matchedTerms.join(", ")
            : entry.order || entry.register || "";
        return (
          '<li><a href="' +
          esc(pathFor(entry.id)) +
          '" data-entry-id="' +
          esc(entry.id) +
          '" data-navigation-kind="' +
          (search.value.trim() ? "suggested-relevance" : "browse") +
          '"' +
          (entry.id === selected ? ' aria-current="page"' : "") +
          "><strong>" +
          esc(entry.title) +
          "</strong><small>" +
          esc(evidence) +
          "</small>" +
          (search.value.trim()
            ? '<span class="result-excerpt">' + esc(result.excerpt) + "</span>"
            : "") +
          "</a></li>"
        );
      })
      .join("");
    if (!shown.length)
      list.innerHTML =
        '<li class="no-results">No matches. Try fewer words, browse a discipline, or clear the search. A search miss does not establish an absence from the Atlas.</li>';
    $("previous-page").disabled = page === 0;
    $("next-page").disabled = start + pageSize >= results.length;
    $("browse-page").textContent =
      "Page " +
      (page + 1) +
      " of " +
      Math.max(1, Math.ceil(results.length / pageSize));
  }
  function renderVisits() {
    $("visit-history").innerHTML = visits
      .map(
        (visit, index) =>
          '<li><button type="button" data-visit="' +
          index +
          '">' +
          esc(byId.get(visit.id)?.title || visit.id) +
          "</button> <small>" +
          esc(visit.label) +
          "</small></li>",
      )
      .join("");
  }
  function relationOptions() {
    return {
      relations: [
        ...$("relation-filters").querySelectorAll("input:checked"),
      ].map((input) => input.value),
      direction: $("relation-direction").value,
      depth: Number($("relation-depth").value),
      maxNodes: 60,
    };
  }
  function renderRelations() {
    if (!selected) {
      $("graph-nodes").innerHTML = "";
      $("relation-groups").innerHTML = "";
      $("local-graph").innerHTML = "";
      $("graph-status").textContent =
        "Choose an entry to explore its declared relations.";
      return;
    }
    const options = relationOptions();
    const result = traversal.trace(entries, selected, options);
    const neighbours = result.nodes.filter((node) => node.id !== selected);
    $("graph-status").textContent =
      result.nodeCount +
      " entries · " +
      result.edgeCount +
      " declared edges" +
      (result.truncated
        ? " · Display limited to 60 entries; narrow the relation types or depth."
        : "");
    const positions = new Map(
      neighbours.map((node, index) => {
        const angle =
          (2 * Math.PI * index) / Math.max(1, neighbours.length) - Math.PI / 2;
        return [
          node.id,
          { x: 210 + 150 * Math.cos(angle), y: 190 + 135 * Math.sin(angle) },
        ];
      }),
    );
    positions.set(selected, { x: 210, y: 190 });
    $("local-graph").setAttribute(
      "aria-label",
      byId.get(selected).title +
        " and " +
        neighbours.length +
        " entries reached through declared relations",
    );
    $("local-graph").innerHTML =
      result.edges
        .map((edge) => {
          const from = positions.get(edge.from),
            to = positions.get(edge.to);
          return (
            '<line x1="' +
            from.x +
            '" y1="' +
            from.y +
            '" x2="' +
            to.x +
            '" y2="' +
            to.y +
            '" stroke="' +
            config.colours[edge.relation] +
            '"><title>' +
            esc(edge.from + " " + edge.relation + " " + edge.to) +
            "</title></line>"
          );
        })
        .join("") + '<circle cx="210" cy="190" r="10" fill="#dc905e"/>';
    $("graph-nodes").innerHTML = neighbours
      .map((node) => {
        const point = positions.get(node.id);
        return (
          '<a class="graph-node" href="' +
          esc(pathFor(node.id)) +
          '" data-entry-id="' +
          esc(node.id) +
          '" data-navigation-kind="declared-path" style="left:' +
          (point.x / 420) * 100 +
          "%;top:" +
          (point.y / 380) * 100 +
          '%" title="' +
          esc(node.title) +
          '">' +
          esc(
            node.title.length > 25 ? node.title.slice(0, 23) + "…" : node.title,
          ) +
          "</a>"
        );
      })
      .join("");
    const current = byId.get(selected);
    $("relation-groups").innerHTML = options.relations
      .map((key) => {
        const edges = result.edges.filter((edge) => edge.relation === key);
        const read = current.conditions?.[key]?.read;
        return (
          '<section class="relation-group"><h3>' +
          esc(key) +
          "</h3>" +
          (options.direction !== "incoming"
            ? (read
                ? '<div class="authored-read"><small>Authored relation read</small>' +
                  renderer.markdown(read) +
                  "</div>"
                : "") +
              (!(current.conditions?.[key]?.targets || []).length
                ? '<p class="muted">No outgoing target is declared.</p>'
                : "")
            : "") +
          "<ul>" +
          edges
            .map((edge) => {
              const next =
                edge.from === selected
                  ? edge.to
                  : edge.to === selected
                    ? edge.from
                    : edge.traversed === "incoming"
                      ? edge.from
                      : edge.to;
              return (
                '<li><a href="' +
                esc(pathFor(next)) +
                '" data-entry-id="' +
                esc(next) +
                '" data-navigation-kind="declared-relation" data-from="' +
                esc(edge.from) +
                '" data-to="' +
                esc(edge.to) +
                '" data-relation="' +
                esc(key) +
                '" data-traversed="' +
                esc(edge.traversed) +
                '">' +
                esc(byId.get(edge.from).title) +
                " → " +
                esc(key) +
                " → " +
                esc(byId.get(edge.to).title) +
                "</a><small>" +
                esc(edge.traversed) +
                " · hop " +
                edge.depth +
                "</small></li>"
              );
            })
            .join("") +
          "</ul></section>"
        );
      })
      .join("");
  }
  function renderEmpty() {
    selected = "";
    document.title = "Atlas · Reality Mechanics";
    article.innerHTML =
      '<h1>Explore the Atlas</h1><p>Start with a question, a familiar word, or a discipline. Search results suggest places to look; they do not determine an answer.</p><p><a href="/examples">Start with a practical example</a> · <a href="/writing">Read public writing</a> · <a href="/theory">Read the working postulate</a></p><details><summary>Four kinds of connection</summary><p>Suggested relevance is a discovery aid. An authored reference is a link in the text. A declared structural relation is an explicit target under its recorded relation type. A participant determination belongs to the canonical record.</p></details>';
    $("arrival").textContent = "";
    renderIndex();
    renderRelations();
  }
  function contextLabel(context) {
    if (!context) return "Direct entry";
    if (context.kind === "declared-relation")
      return (
        "Declared " +
        context.relation +
        " · " +
        context.traversed +
        " traversal"
      );
    if (context.kind === "declared-path")
      return "Graph selection; browser Back restores the preceding declared view";
    if (context.kind === "authored-reference")
      return "Authored reference in the entry text; inspect declared relations separately";
    if (context.kind === "suggested-relevance")
      return "Suggested relevance from search";
    return "Browse or visit history";
  }
  async function selectEntry(id, push = true, context = null, focus = true) {
    const serial = ++requestNumber;
    controller?.abort();
    if (!id) {
      renderEmpty();
      if (push) storeLocation(true, "");
      if (focus) article.focus();
      return;
    }
    if (!byId.has(id)) {
      selected = "";
      article.innerHTML =
        '<h1>Entry unavailable</h1><p>This identifier is not in the current Atlas. <a href="/atlas">Return to the index</a>.</p>';
      renderRelations();
      return;
    }
    controller = new AbortController();
    const initialBody =
      serial === 1 && config.initialEntryId === id ? article.innerHTML : null;
    selected = id;
    renderIndex();
    $("arrival").textContent = contextLabel(context);
    article.innerHTML = '<p role="status">Loading canonical entry…</p>';
    try {
      const response = await fetch(
        "/ai/current/entries/" + encodeURIComponent(id) + ".json",
        { signal: controller.signal },
      );
      if (!response.ok) throw new Error("entry-unavailable");
      const identity = response.headers.get("x-rm-canonical-source-hash");
      if (identity && identity !== config.sourceHash)
        throw new Error("release-mismatch");
      const entry = await response.json();
      if (serial !== requestNumber) return;
      article.innerHTML = renderEntry(entry, renderer, config.sourceHash);
      document.title = entry.title + " · Atlas · Reality Mechanics";
      if (push) storeLocation(true, id, context);
      visits.push({ id, label: contextLabel(context) });
      if (visits.length > 40) visits.shift();
      renderVisits();
      renderRelations();
      if (focus) article.focus({ preventScroll: false });
    } catch (error) {
      if (error.name === "AbortError" || serial !== requestNumber) return;
      if (initialBody) {
        article.innerHTML =
          '<p role="status">The interactive record could not be refreshed. The authored text below was served with this page\'s recorded release.</p>' +
          initialBody;
        return;
      }
      article.innerHTML =
        '<h1>Entry unavailable</h1><p>The current canonical record could not be read. Reload to check the current release, or return to the index.</p><button type="button" id="retry-entry">Try again</button>';
      $("retry-entry").onclick = () => selectEntry(id, false, context);
    }
  }
  document.addEventListener("click", (event) => {
    if (
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    )
      return;
    const visit = event.target.closest("[data-visit]");
    if (visit) {
      selectEntry(visits[Number(visit.dataset.visit)].id, true, {
        kind: "visit",
      });
      return;
    }
    const target = event.target.closest("[data-entry-id]");
    if (!target) return;
    event.preventDefault();
    selectEntry(target.dataset.entryId, true, {
      navigationFrom: selected,
      kind: target.dataset.navigationKind,
      from: target.dataset.from || selected,
      to: target.dataset.to || target.dataset.entryId,
      relation: target.dataset.relation,
      traversed: target.dataset.traversed,
    });
  });
  search.addEventListener("input", () => {
    page = 0;
    renderIndex();
    storeLocation();
  });
  scope.addEventListener("change", () => {
    page = 0;
    renderIndex();
    storeLocation();
  });
  $("previous-page").onclick = () => {
    page--;
    renderIndex();
    storeLocation();
    list.scrollTop = 0;
    list.closest(".index").scrollTop = 0;
  };
  $("next-page").onclick = () => {
    page++;
    renderIndex();
    storeLocation();
    list.scrollTop = 0;
    list.closest(".index").scrollTop = 0;
  };
  $("back-results").onclick = () => selectEntry("", true);
  $("clear-search").onclick = () => {
    search.value = "";
    scope.value = "";
    page = 0;
    renderIndex();
    storeLocation();
    search.focus();
  };
  $("clear-visits").onclick = () => {
    visits.length = 0;
    renderVisits();
  };
  for (const id of ["relation-filters", "relation-direction", "relation-depth"])
    $(id).addEventListener("change", () => {
      renderIndex();
      renderRelations();
      storeLocation();
    });
  window.addEventListener("popstate", (event) => {
    const state = parameters();
    search.value = state.query;
    scope.value = state.scope;
    page = state.page;
    restoreGraph(state);
    let id = "";
    try {
      id = decodeURIComponent(location.pathname.replace(/^\/atlas\/?/, ""));
    } catch {}
    selectEntry(id, false, event.state?.context || null);
  });
  $("relation-filters").innerHTML = config.relations
    .map(
      (key) =>
        '<label title="' +
        esc(config.meanings[key].meaning) +
        '"><input type="checkbox" value="' +
        esc(key) +
        '" checked> ' +
        esc(key) +
        "</label>",
    )
    .join("");
  fetch("/participation/search-index.json")
    .then(async (response) => {
      if (!response.ok) throw new Error("index-unavailable");
      const index = await response.json();
      if (index.sourceHash !== config.sourceHash)
        throw new Error("release-mismatch");
      entries = index.entries;
      byId = new Map(entries.map((entry) => [entry.id, entry]));
      prepared = discovery.prepare(entries);
      renderer = createRenderer(entries);
      const scopes = [
        ...new Set(entries.map(discovery.scopeFor).filter(Boolean)),
      ].sort();
      scope.innerHTML =
        '<option value="">All disciplines and registers</option>' +
        scopes.map((value) => "<option>" + esc(value) + "</option>").join("");
      const state = parameters();
      search.value = state.query;
      scope.value = scopes.includes(state.scope) ? state.scope : "";
      page = state.page;
      restoreGraph(state);
      renderIndex();
      storeLocation(false, document.body.dataset.initialEntry || "");
      await selectEntry(
        document.body.dataset.initialEntry || "",
        false,
        null,
        false,
      );
    })
    .catch(() => {
      count.textContent = "Canonical index unavailable.";
      if (config.initialEntryId) {
        article.insertAdjacentHTML(
          "afterbegin",
          '<p role="status">Search and graph traversal are temporarily unavailable. The authored text and declared target record below remain available from this page\'s recorded release.</p>',
        );
        return;
      }
      article.innerHTML =
        '<h1>Atlas temporarily unavailable</h1><p>The current canonical translation could not be retrieved. <a href="/writing">Public writing</a> and <a href="/provenance">source information</a> remain separate paths. Reload to try again.</p>';
    });
}
