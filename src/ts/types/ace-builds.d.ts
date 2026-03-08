declare module 'ace-builds/src-noconflict/ace' {
  export interface AceEditorSession {
    setMode(mode: string): void
  }

  export interface AceCommandManager {
    bindKey(key: string, command: unknown): void
  }

  export interface AceEditor {
    setSession(session: unknown): void
    setOptions(options: Record<string, unknown>): void
    setTheme(theme: string): void
    getValue(): string
    session: AceEditorSession
    commands: AceCommandManager
  }

  export function createEditSession(value: string, mode: string): unknown

  const ace: {
    edit(target: string | HTMLElement): AceEditor
  }

  export default ace
}

declare module 'ace-builds/src-noconflict/theme-monokai'
declare module 'ace-builds/src-noconflict/mode-javascript'
