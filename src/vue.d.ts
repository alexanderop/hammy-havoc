// TypeScript tools that do not compile SFCs need a type for the app entry.
// vue-tsc resolves the component source and checks its props and template.
declare module '*.vue' {
  import type { DefineComponent } from 'vue'
  const component: DefineComponent
  export default component
}
