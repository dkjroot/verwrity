// Measure whole paragraphs first. When a paragraph crosses a page boundary,
// locate only the words needed to bisect it. Count a word once even if an
// annotation divides it between several DOM nodes.
export function pageCounts(paragraphs, pageAt, cache) {
  const counts = [];
  const range = document.createRange();
  for (const paragraph of paragraphs) {
    const text = paragraph.textContent;
    if (!text) continue;
    const rects = paragraph.getClientRects();
    if (!rects.length) continue;
    const first = pageAt(rects[0]);
    const last = pageAt(rects[rects.length - 1], true);
    const simple = !paragraph.querySelector("br");
    const cached = cache.get(paragraph);
    if (simple && first === last) {
      const words = cached?.text === text ? cached.words : (text.match(/\S+/gu) || []).length;
      cache.set(paragraph, {text, words});
      counts[first] = (counts[first] || 0) + words;
      continue;
    }

    const walker = document.createTreeWalker(paragraph, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    const starts = [];
    let continuing = false;
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (node.nodeName === "BR") continuing = false;
      if (node.nodeType !== Node.TEXT_NODE || !node.length) continue;
      for (const match of node.data.matchAll(/\S+/gu)) {
        if (match.index || !continuing) starts.push({node, offset: match.index});
      }
      continuing = /\S$/u.test(node.data);
    }
    function pageOf(index) {
      const {node, offset} = starts[index];
      range.setStart(node, offset);
      range.setEnd(node, offset + 1);
      const rect = range.getClientRects()[0];
      return rect ? pageAt(rect) : first;
    }
    // Text flows in page order even in side-by-side mode.
    for (let start = 0; start < starts.length;) {
      const page = pageOf(start);
      let lo = start + 1, hi = starts.length;
      while (lo < hi) {
        const mid = (lo + hi) >>> 1;
        if (pageOf(mid) === page) lo = mid + 1;
        else hi = mid;
      }
      counts[page] = (counts[page] || 0) + lo - start;
      start = lo;
    }
  }
  return counts;
}
