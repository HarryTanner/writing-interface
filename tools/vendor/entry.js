// What the app uses of ProseMirror, as one plain script (window.PM). See README.md, Development.
export { Schema, Fragment, Slice, DOMParser, DOMSerializer } from 'prosemirror-model';
export { EditorState, Plugin, PluginKey, TextSelection, NodeSelection } from 'prosemirror-state';
export { EditorView, Decoration, DecorationSet } from 'prosemirror-view';
export { ReplaceStep } from 'prosemirror-transform';
export { keymap } from 'prosemirror-keymap';
export { history, undo, redo } from 'prosemirror-history';
export { baseKeymap, toggleMark, setBlockType, chainCommands, exitCode } from 'prosemirror-commands';
export { inputRules, textblockTypeInputRule } from 'prosemirror-inputrules';
