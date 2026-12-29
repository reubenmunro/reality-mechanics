/** Traverse authored targets only. A visit path never changes a declaration's direction. */
export function createDeclaredTraversal(relationKeys) {
  function trace(records, id, options = {}) {
    const byId = new Map(records.map((entry) => [entry.id, entry]));
    const start = byId.get(id);
    if (!start) return { notFound: true, id };
    const relations = options.relations || relationKeys;
    const direction = options.direction || "outgoing";
    const depth = Math.min(5, Math.max(1, Number(options.depth) || 1));
    const maxNodes = Math.min(
      200,
      Math.max(2, Number(options.maxNodes) || 100),
    );
    const targets = (entry, key) =>
      entry.conditions?.[key]?.targets || entry.structure?.[key] || [];
    function node(entry, atDepth) {
      return {
        id: entry.id,
        title: entry.title,
        publicUrl:
          entry.publicUrl ||
          entry.public_url ||
          "/atlas/" + encodeURIComponent(entry.id),
        order: entry.order ?? entry.entry_order ?? null,
        register: entry.register ?? entry.entry_register ?? null,
        determination: entry.determination,
        kind: entry.kind || entry.entry_type,
        depth: atDepth,
      };
    }
    const nodes = new Map([[id, node(start, 0)]]),
      edges = [],
      keys = new Set(),
      visited = new Map([[id, 0]]);
    const queue = [{ id, depth: 0, path: [id] }];
    let truncated = false;
    while (queue.length) {
      const current = queue.shift();
      if (current.depth >= depth) continue;
      const candidates = [];
      if (direction === "outgoing" || direction === "both")
        for (const relation of relations)
          for (const to of targets(byId.get(current.id), relation))
            candidates.push({
              from: current.id,
              to,
              relation,
              traversed: "outgoing",
              next: to,
            });
      if (direction === "incoming" || direction === "both")
        for (const entry of records)
          for (const relation of relations)
            if (targets(entry, relation).includes(current.id))
              candidates.push({
                from: entry.id,
                to: current.id,
                relation,
                traversed: "incoming",
                next: entry.id,
              });
      for (const edge of candidates) {
        const entry = byId.get(edge.next);
        if (!entry) continue;
        if (!nodes.has(edge.next) && nodes.size >= maxNodes) {
          truncated = true;
          continue;
        }
        const nextDepth = current.depth + 1,
          path = [...current.path, edge.next];
        if (!nodes.has(edge.next)) nodes.set(edge.next, node(entry, nextDepth));
        const key = [edge.from, edge.relation, edge.to, edge.traversed].join(
          "\u0000",
        );
        if (!keys.has(key)) {
          keys.add(key);
          const { from, to, relation, traversed } = edge;
          edges.push({ from, to, relation, traversed, depth: nextDepth, path });
        }
        if (!visited.has(edge.next) || visited.get(edge.next) > nextDepth) {
          visited.set(edge.next, nextDepth);
          queue.push({ id: edge.next, depth: nextDepth, path });
        }
      }
    }
    return {
      start: node(start, 0),
      relations,
      direction,
      depth,
      maxNodes,
      nodeCount: nodes.size,
      edgeCount: edges.length,
      truncated,
      nodes: [...nodes.values()],
      edges,
      note: "Every edge is an authored Atlas declaration. No dependency direction, primitive status, groundedness, equivalence, or shared meaning is inferred.",
    };
  }
  return { trace };
}
