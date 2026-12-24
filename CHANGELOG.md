# Changelog

All notable changes to Sigil will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### UI 0.2.0
- Rebuilt `Button` around component tokens: six forms (`primary`, `secondary`, `ghost`, `text`, `danger`, icon-only), four heights (`xs` 24px, `sm` 28px, `md` 32px, `lg` 40px), desktop default `sm`, and explicit `danger` + icon composition.
- Added real `hover`, `active`, `focus-visible` (2px ring, 2px offset), `disabled` and `loading` states without inline mouse handlers. `loading` keeps the label, sets `aria-busy` and accepts `loadingLabel`; icon-only buttons require `aria-label` or `label`.
- Button colors and sizes are overrideable through `--sigil-buttons-*` CSS variables, so hosts can map their own brand theme while embedded pages keep `data-sigil-base="host"`.

### UI 0.1.1
- Add an optional host stylesheet mode for embedded interfaces. Standalone pages keep their default reset and keyboard focus styles.

### Review fixes
- Resolve local module targets before replacing a build. Rewrite custom entry URLs and inline module imports without editing ordinary page text. Mark development-only scripts with `data-sigil-dev`.
- Preserve JSX helper scope, markup-valued props and whitespace adjacent to inline elements.
- Retain focus on keyed input moves and synchronize select and disclosure state. Dispose nested effects, propagate binding errors to view boundaries and reject failed tick callbacks.

### Application validation
- Added the [Field Atlas example](examples/atlas), [agent guide](docs/guide.md), strict type fixtures, runtime regressions and real browser tests. See [validation](docs/validation.md) for observed coverage and limits.
- Added resource cancellation, explicit unmount, scoped cleanup, error recovery, theme tokens, AppShell, DataTable, Dialog, Drawer, Popover and CodeBlock.
- Fixed DOM reconciliation and controlled fields, history routing, JSX keys and children, TS modules, development maps and production runtime imports. Preserved the tested SWC and serde lock.
- The standalone CLI now embeds its runtime and declarations. Static files belong in public/. Builds require an empty directory or a prior marked output. Refresh starter types when upgrading.

### Added
- **Router System**: `createRouter`, `Link`, `Navigate`, `useParams`, `useQuery` for client-side routing
- **New UI Components**:
  - `Alert` - Notification banners with variant styles (success, danger, warning, info)
  - `Progress` - Progress bars with variant colors and custom heights
  - `Skeleton` - Loading placeholders with animation
  - `Dropdown` - Context menus and dropdown panels
  - `Accordion` - Collapsible content sections
  - `Breadcrumbs` - Navigation breadcrumb trails
  - `Steps` - Step indicators (horizontal and vertical)
  - `Timeline` - Timeline displays for chronological data
- **Source Maps**: Proper VLQ encoding for accurate browser debugging
- **Component Detection**: Inject only referenced framework names

### Changed
- Use SWC source positions and the sourcemap encoder in development
- Enhanced error messages in compiler with better span information

### Fixed
- Source map mappings now correctly map generated code back to original TSX positions
- Router path normalization handles edge cases with trailing slashes

## [0.1.0] - 2026-05-20

### Added
- **CLI Commands**: `sig new`, `sig serve`, `sig build`
- **TSX Compiler**: SWC-based TSX to JavaScript transformation
  - JSX → `h()` function calls
  - TypeScript type stripping
  - Source map generation
  - Automatic UI component import injection
- **Reactive Runtime**:
  - `signal<T>()` - Reactive state primitives
  - `computed<T>()` - Derived values with auto-tracking
  - `effect()` - Side effects with cleanup
  - `defineComponent()` - Reactive component definition
  - `onMount()` / `onUnmount()` - Lifecycle hooks
  - `h()` - HyperScript DOM creation
  - `Fragment` - Child grouping without DOM nodes
  - `errorBoundary()` - Error catching wrapper
  - `reactiveTemplate` - Template literal reactivity
- **DOM Diffing**:
  - Keyed list reconciliation with LIS-based reordering
  - Attribute and style synchronization
  - Form element state sync (input, checkbox, select)
- **UI Component Library (28 components)**:
  - Layout: `Container`, `Flex`, `Grid`, `Stack`
  - Typography: `Heading`, `Text`
  - Data Display: `Card`, `Badge`, `Avatar`, `Stat`, `Table`, `TableHeader`, `TableBody`, `TableRow`, `EmptyState`
  - Forms: `Button`, `Input`, `Textarea`, `SearchInput`, `Checkbox`, `Select`
  - Feedback: `Modal`, `showToast`, `Tooltip`
  - Navigation: `Tabs`, `Pagination`
  - Other: `Separator`, `Divider`
- **Development Server**:
  - Axum-based HTTP server
  - SSE live reload on file changes
  - Compilation cache with etag invalidation
  - Auto-increment port on conflict
- **Production Build**:
  - TSX compilation with minification
  - JavaScript comment stripping
  - Whitespace reduction
  - Build summary with file sizes
- **TypeScript Support**: Complete type declarations in `types.d.ts`
- **Demo Project**: Admin dashboard example with search and filtering
- **Documentation Site**: Full docs built with Sigil itself

[Unreleased]: https://github.com/DreamSailing/sigil/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/DreamSailing/sigil/releases/tag/v0.1.0
