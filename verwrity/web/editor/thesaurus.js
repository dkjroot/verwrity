import { closeHistory } from "@tiptap/pm/history";
import { annotationPluginKey, sourceOffsetsForPositions } from "./annotations";

function matchCase(original, value) {
  if (original === original.toUpperCase()) return value.toUpperCase();
  if (/^\p{Lu}/u.test(original)) return value[0].toUpperCase() + value.slice(1);
  return value;
}

export function contextTarget(editor, root, x, y, canEdit, markedWord) {
  const doc = editor.state.doc;
  const spelling = annotationPluginKey.getState(editor.state);
  let { from, to, empty } = editor.state.selection;
  if (empty) {
    if (!x && !y) {
      const caret = editor.view.coordsAtPos(from);
      x = caret.left;
      y = (caret.top + caret.bottom) / 2;
    }
    const hit = editor.view.posAtCoords({ left: x, top: y });
    if (!hit) return null;
    // Use the full spelling mark even at its right edge, or when a comment
    // or another highlight has split the word into several DOM spans.
    const mark = markedWord && spelling.enabled && spelling.decorations.find(hit.pos, hit.pos)
      .find(item => item.spec.item.word === markedWord);
    if (mark) {
      ({ from, to } = mark);
    } else {
      const position = doc.resolve(hit.pos);
      if (!position.parent.isTextblock) return null;
      const text = position.parent.textBetween(0, position.parent.content.size, "", "\n");
      const words = text.matchAll(/[\p{L}\p{M}]+(?:['’‘ʼ＇\-‐‑][\p{L}\p{M}]+)*/gu);
      const word = Array.from(words).find(match => match.index <= position.parentOffset && position.parentOffset < match.index + match[0].length);
      if (!word) return null;
      from = position.start() + word.index;
      to = from + word[0].length;
    }
  }
  const range = sourceOffsetsForPositions(doc, from, to);
  if (!range) return null;
  return {
    range,
    isSelection: !empty,
    isSpellingError: spelling.enabled && spelling.decorations.find(from, to)
      .some(mark => mark.from === from && mark.to === to && mark.spec.item.word === range.quote),
    replacementText: value => matchCase(range.quote, value),
    isCurrent: () => root.isConnected && doc === editor.state.doc && canEdit(),
    canReplace: canEdit(),
    replace: (value) => {
      // A menu belongs to one exact document. Never guess a repeated word or
      // apply an alternative after an edit, revision switch, or navigation.
      if (!root.isConnected || doc !== editor.state.doc || !canEdit() || !value || /[\r\n]/u.test(value)) return false;
      value = matchCase(range.quote, value);
      editor.view.dispatch(closeHistory(editor.state.tr).insertText(value, from, to));
      editor.view.focus();
      editor.view.dispatch(closeHistory(editor.state.tr));
      return true;
    },
  };
}
