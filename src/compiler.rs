// Copyright (c) 2026 DreamSailing
// SPDX-License-Identifier: MIT

use anyhow::Result;
use std::{collections::BTreeSet, path::Path};
use swc_core::common::errors::{DiagnosticBuilder, Emitter, Handler, HANDLER};
use swc_core::common::{sync::Lrc, FileName, Globals, Mark, SourceMap, GLOBALS};
use swc_core::ecma::ast::*;
use swc_core::ecma::codegen::text_writer::JsWriter;
use swc_core::ecma::parser::{lexer::Lexer, Parser, StringInput, Syntax, TsConfig};
use swc_core::ecma::transforms::base::resolver;
use swc_core::ecma::visit::{FoldWith, VisitMut, VisitMutWith};

use crate::visitor::JsxVisitor;

/// Known UI component names exported from /@ui
const ALL_UI_COMPONENTS: &[&str] = &[
    "Button",
    "Input",
    "Textarea",
    "Card",
    "Badge",
    "Avatar",
    "Stat",
    "Flex",
    "Grid",
    "Container",
    "Stack",
    "Heading",
    "Text",
    "Checkbox",
    "Divider",
    "EmptyState",
    "SearchInput",
    "Table",
    "TableHeader",
    "TableBody",
    "TableRow",
    "Separator",
    "Tabs",
    "Tooltip",
    "Modal",
    "Select",
    "Pagination",
    "showToast",
    "Alert",
    "Progress",
    "Skeleton",
    "Dropdown",
    "Accordion",
    "Breadcrumbs",
    "Steps",
    "Timeline",
    "VirtualList",
    "AutoComplete",
    "ColorPicker",
    "Rating",
    "Tree",
    "Dialog",
    "Drawer",
    "FilterForm",
    "FilterToolbar",
    "FilterDrawer",
    "CompactSearch",
    "FilterChip",
    "Popover",
    "DataTable",
    "CodeBlock",
    "AppShell",
];

const RUNTIME: &[&str] = &[
    "signal",
    "computed",
    "effect",
    "h",
    "defineComponent",
    "reactiveTemplate",
    "Fragment",
    "errorBoundary",
    "createRouter",
    "Link",
    "Navigate",
    "useParams",
    "useQuery",
    "createI18n",
    "useTranslation",
    "Translate",
    "createStyleSheet",
    "withScope",
    "cssScoped",
    "keyframes",
    "onMount",
    "onUnmount",
    "batch",
    "watch",
    "watchEffect",
    "ref",
    "unref",
    "toRef",
    "toRefs",
    "memo",
    "debounce",
    "throttle",
    "deepClone",
    "deepEqual",
    "nextTick",
    "clamp",
    "range",
    "uniqueId",
    "createEventEmitter",
    "createValidator",
    "validators",
    "resource",
    "unmount",
];

struct ErrorCapturer {
    errors: std::sync::Arc<std::sync::Mutex<Vec<String>>>,
    cm: Lrc<SourceMap>,
}

impl ErrorCapturer {
    fn new(cm: Lrc<SourceMap>) -> Self {
        Self {
            errors: std::sync::Arc::new(std::sync::Mutex::new(Vec::new())),
            cm,
        }
    }
}

impl Emitter for ErrorCapturer {
    fn emit(&mut self, db: &DiagnosticBuilder<'_>) {
        // C3 fix: Handle poisoned mutex gracefully
        let mut lock = self.errors.lock().unwrap_or_else(|e| e.into_inner());
        let message = if let Some(span) = db.span.primary_span() {
            let loc = self.cm.lookup_char_pos(span.lo());
            format!(
                "[{}:{}:{}] {}",
                loc.file.name,
                loc.line,
                loc.col_display + 1,
                db.message[0].0
            )
        } else {
            db.message
                .iter()
                .map(|m| m.0.to_string())
                .collect::<Vec<_>>()
                .join(" ")
        };
        lock.push(message);
    }
}

/// Compilation result with optional source map
#[derive(Clone)]
pub struct CompileResult {
    pub js: String,
    pub local_imports: Vec<String>,
    #[allow(dead_code)]
    pub source_map: Option<String>,
}

#[allow(dead_code)]
pub fn transform_tsx(source: &str) -> Result<CompileResult> {
    transform_tsx_at_path(source, Path::new("main.tsx"))
}

pub fn transform_tsx_at_path(source: &str, module_path: &Path) -> Result<CompileResult> {
    transform_tsx_with_options_at_path(source, module_path, false)
}

#[allow(dead_code)]
pub fn transform_tsx_with_options(source: &str, minify: bool) -> Result<CompileResult> {
    transform_tsx_with_options_at_path(source, Path::new("main.tsx"), minify)
}

pub fn transform_tsx_with_options_at_path(
    source: &str,
    module_path: &Path,
    minify: bool,
) -> Result<CompileResult> {
    let cm: Lrc<SourceMap> = Default::default();
    let globals = Globals::new();
    let error_capturer = ErrorCapturer::new(cm.clone());
    let error_buf = error_capturer.errors.clone();
    let handler = Handler::with_emitter(true, false, Box::new(error_capturer));
    let source = source.to_string();
    let module_path = module_path.to_path_buf();

    GLOBALS
        .set(&globals, || {
            HANDLER.set(&handler, || {
                do_transform(&cm, &source, &module_path, minify)
            })
        })
        .and_then(|output| {
            let errors = error_buf.lock().unwrap();
            if !errors.is_empty() {
                let msg = errors.join("\n");
                return Err(anyhow::anyhow!("Compilation failed:\n{}", msg));
            }
            Ok(output)
        })
}

fn do_transform(
    cm: &Lrc<SourceMap>,
    source: &str,
    module_path: &Path,
    minify: bool,
) -> Result<CompileResult> {
    let fm = cm.new_source_file(FileName::Real(module_path.to_owned()), source.into());

    // 1. Parse TSX
    let lexer = Lexer::new(
        Syntax::Typescript(TsConfig {
            tsx: !module_path.extension().is_some_and(|e| e == "ts"),
            ..Default::default()
        }),
        Default::default(),
        StringInput::from(&*fm),
        None,
    );
    let mut parser = Parser::new_from(lexer);
    let parsed = parser.parse_module();
    for error in parser.take_errors() {
        HANDLER.with(|h| error.into_diagnostic(h).emit());
    }
    let mut module = parsed.map_err(|error| {
        use swc_core::common::Spanned;
        let loc = cm.lookup_char_pos(error.span().lo);
        anyhow::anyhow!(
            "{}:{}:{}: {}",
            module_path.display(),
            loc.line,
            loc.col_display + 1,
            error.kind().msg()
        )
    })?;
    // Lower before resolution so JSX-only imports and generated h/Fragment are visible.
    let mut jsx = JsxVisitor::new(source);
    module = module.fold_with(&mut jsx);

    // 3. Scope analysis
    let unresolved_mark = Mark::new();
    let top_level_mark = Mark::new();
    module = module.fold_with(&mut resolver(unresolved_mark, top_level_mark, true));

    // 4. Strip TypeScript types
    let mut program = Program::Module(module);
    program = program.fold_with(&mut swc_core::ecma::transforms::typescript::strip(
        top_level_mark,
    ));
    let mut module = match program {
        Program::Module(m) => m,
        _ => unreachable!(),
    };

    let mut imports = Imports {
        unresolved: unresolved_mark,
        inline_edits: None,
        names: BTreeSet::new(),
        local_imports: Vec::new(),
        runtime_base: if minify {
            format!("{}runtime/", "../".repeat(module_path.components().count()))
        } else {
            "/@".into()
        },
    };
    module.visit_mut_with(&mut imports);
    let mut prefix = String::new();
    for (file, api) in [("runtime", RUNTIME), ("ui", ALL_UI_COMPONENTS)] {
        let mut used: Vec<_> = api
            .iter()
            .copied()
            .filter(|name| imports.names.contains(*name))
            .map(str::to_owned)
            .collect();
        if file == "runtime" {
            for (export, alias) in [("h", &jsx.element), ("Fragment", &jsx.fragment)] {
                if imports.names.contains(alias) {
                    used.push(format!("{export} as {alias}"));
                }
            }
        }
        if !used.is_empty() {
            prefix.push_str(&format!(
                "import {{ {} }} from '{}';\n",
                used.join(", "),
                imports.framework(file)
            ));
        }
    }

    // 6. Code generation with source map
    let mut buf = vec![];
    let mut source_map_buf = vec![];
    {
        let mut emitter = swc_core::ecma::codegen::Emitter {
            cfg: swc_core::ecma::codegen::Config::default().with_minify(minify),
            comments: None,
            cm: cm.clone(),
            wr: JsWriter::new(cm.clone(), "\n", &mut buf, Some(&mut source_map_buf)),
        };
        emitter
            .emit_module(&module)
            .map_err(|e| anyhow::anyhow!("{:?}", e))?;
    }

    let mut js = format!("{prefix}{}", String::from_utf8(buf)?);
    let source_map = if minify {
        None
    } else {
        use base64::Engine;
        let name = module_path.to_string_lossy();
        let mut map = sourcemap::SourceMapBuilder::new(None);
        let id = map.add_source(&name);
        map.set_source_contents(id, Some(source));
        let offset = prefix.lines().count() as u32;
        for (pos, dest) in source_map_buf {
            if pos.0 == 0 || pos.0 as usize > source.len() + 1 {
                continue;
            }
            let loc = cm.lookup_char_pos(pos);
            let start = loc.file.get_line(loc.line - 1);
            let col = start.map_or(0, |line| {
                line.chars()
                    .take(loc.col.0)
                    .map(char::len_utf16)
                    .sum::<usize>()
            });
            map.add(
                dest.line + offset,
                dest.col,
                (loc.line - 1) as u32,
                col as u32,
                Some(&name),
                None,
                false,
            );
        }
        let mut bytes = Vec::new();
        map.into_sourcemap().to_writer(&mut bytes)?;
        let comment = format!(
            "//# sourceMappingURL=data:application/json;base64,{}\n",
            base64::engine::general_purpose::STANDARD.encode(bytes)
        );
        js.push_str(&comment);
        Some(comment)
    };
    Ok(CompileResult {
        js,
        source_map,
        local_imports: imports.local_imports,
    })
}

struct Imports {
    unresolved: Mark,
    inline_edits: Option<Vec<(swc_core::common::Span, String)>>,
    names: BTreeSet<String>,
    runtime_base: String,
    local_imports: Vec<String>,
}

impl Imports {
    fn framework(&self, file: &str) -> String {
        let ext = if self.runtime_base == "/@" { "" } else { ".js" };
        format!("{}{file}{ext}", self.runtime_base)
    }
    fn rewrite(&mut self, src: &mut Str) {
        let raw = src.value.as_ref();
        let from_index = self.inline_edits.is_some();
        let path = match raw {
            "/@runtime" | "/@ui" => self.framework(&raw[2..]),
            _ if raw.starts_with("/src/")
                || raw.starts_with("./src/") && from_index
                || (!from_index && (raw.starts_with("./") || raw.starts_with("../"))) =>
            {
                let (file, suffix) = split_suffix(raw);
                let output = if from_index {
                    module_url(file.strip_prefix('.').unwrap_or(file))
                } else {
                    module_url(file)
                };
                self.local_imports.push(output.clone());
                format!("{output}{suffix}")
            }
            _ => return,
        };
        if let Some(edits) = &mut self.inline_edits {
            edits.push((src.span, path));
            return;
        }
        src.value = path.into();
        src.raw = None;
    }
}

// Older starters import the app directly inside a module script. Only patch actual
// module specifiers, leaving all other HTML, string literals and comments intact.
pub fn inline_entry(source: &str) -> Result<CompileResult> {
    let cm: Lrc<SourceMap> = Default::default();
    let fm = cm.new_source_file(FileName::Custom("index.html".into()), source.into());
    let mut parser = Parser::new(
        Syntax::Es(Default::default()),
        StringInput::from(&*fm),
        None,
    );
    let mut module = parser
        .parse_module()
        .map_err(|err| anyhow::anyhow!("index.html: {}", err.kind().msg()))?;
    let mut imports = Imports {
        unresolved: Mark::root(),
        names: BTreeSet::new(),
        local_imports: vec![],
        runtime_base: "/runtime/".into(),
        inline_edits: Some(vec![]),
    };
    module.visit_mut_with(&mut imports);
    let mut js = source.to_owned();
    let mut edits = imports.inline_edits.unwrap();
    edits.sort_by_key(|(span, _)| span.lo);
    for (span, value) in edits.into_iter().rev() {
        let range = (span.lo.0 - fm.start_pos.0) as usize..(span.hi.0 - fm.start_pos.0) as usize;
        let quoted = serde_json::to_string(&value)?.replace('<', "\\u003c");
        js.replace_range(range, &quoted);
    }
    Ok(CompileResult {
        js,
        local_imports: imports.local_imports,
        source_map: None,
    })
}

pub fn split_suffix(url: &str) -> (&str, &str) {
    url.split_at(url.find(['?', '#']).unwrap_or(url.len()))
}

pub fn module_url(file: &str) -> String {
    for ext in [".tsx", ".ts", ".jsx"] {
        if let Some(base) = file.strip_suffix(ext) {
            return format!("{base}.js");
        }
    }
    if file.ends_with(".js") {
        file.to_owned()
    } else {
        format!("{file}.js")
    }
}

impl VisitMut for Imports {
    fn visit_mut_ident(&mut self, id: &mut Ident) {
        if self.inline_edits.is_none() && id.span.ctxt.has_mark(self.unresolved) {
            self.names.insert(id.sym.to_string());
        }
    }
    fn visit_mut_import_decl(&mut self, n: &mut ImportDecl) {
        self.rewrite(&mut n.src);
    }
    fn visit_mut_named_export(&mut self, n: &mut NamedExport) {
        if let Some(src) = &mut n.src {
            self.rewrite(src);
        } else {
            n.visit_mut_children_with(self);
        }
    }
    fn visit_mut_export_all(&mut self, n: &mut ExportAll) {
        self.rewrite(&mut n.src);
    }
    fn visit_mut_call_expr(&mut self, n: &mut CallExpr) {
        if matches!(n.callee, Callee::Import(_)) {
            if let Some(arg) = n.args.first_mut() {
                if let Expr::Lit(Lit::Str(src)) = &mut *arg.expr {
                    self.rewrite(src);
                }
            }
        }
        n.visit_mut_children_with(self);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn module_specifiers_only() {
        let code = r#"import './x'; export * from '../a.ts'; import('./b.tsx'); console.log("from './x'")"#;
        for min in [false, true] {
            let out = transform_tsx_with_options(code, min).unwrap();
            for path in ["./x.js", "../a.js", "./b.js", "from './x'"] {
                assert!(out.js.contains(path), "{}", out.js);
            }
            assert_eq!(out.source_map.is_none(), min);
        }
    }

    #[test]
    fn scoped_jsx_helpers_and_inline_spaces() {
        let src = r#"function Box({h, Fragment}) {
            return <><Label icon=<b>OK</b> /><div>
                Hello <strong>OK</strong> there
            </div>{h}{Fragment}</>
        }"#;
        let out = transform_tsx(src).unwrap().js;
        assert!(out.contains("h as __sigil_h") && out.contains("Fragment as __sigil_Fragment"));
        for expected in ["__sigil_h(\"b\"", "\"Hello \"", "\" there\""] {
            assert!(out.contains(expected), "{out}");
        }
    }

    #[test]
    fn module_names_with_periods_and_queries() {
        let out = transform_tsx("import './data.en'; import('./next.tsx?debug#view');").unwrap();
        assert_eq!(out.local_imports, ["./data.en.js", "./next.js"]);
        assert!(out.js.contains("./next.js?debug#view"));
    }

    #[test]
    fn local_names_and_explicit_imports() {
        let out=transform_tsx_with_options_at_path("import { Button } from '/@ui'; const signal=1; export const x=<Button aria-label='ok' key={0}>{signal}</Button>",Path::new("sub/view.tsx"),true).unwrap().js;
        assert_eq!(out.matches("ui.js").count(), 1);
        assert!(
            out.contains("../../runtime/ui.js")
                && out.contains("aria-label")
                && out.contains("key")
        );
        assert!(!out.contains("signal,"));
    }

    #[test]
    fn test_transform_tsx_preserves_nested_import_context() {
        let source = r#"
import { ButtonRow } from './ButtonRow.tsx';
const App = defineComponent(() => () => <ButtonRow />);
"#;
        let compiled =
            transform_tsx_at_path(source, Path::new("components/forms/Form.tsx")).unwrap();
        assert!(compiled.js.contains("./ButtonRow.js"));
    }

    #[test]
    fn test_transform_tsx_injects_lifecycle_imports() {
        let source = r#"
const App = defineComponent(() => {
    onMount(() => console.log('mounted'));
    return () => <div>Hello</div>;
});
"#;
        let compiled = transform_tsx(source).unwrap();
        assert!(compiled.js.contains("onMount"));
        assert!(!compiled.js.contains("onUnmount"));
    }

    #[test]
    fn debug_map_accounts_for_injected_lines() {
        let out = transform_tsx_at_path("\n\nconst count = signal(0);", Path::new("nested/app.ts"))
            .unwrap();
        let json = decode_source_map(out.source_map.as_ref().unwrap());
        let map = sourcemap::SourceMap::from_slice(json.as_bytes()).unwrap();
        let token = map.lookup_token(1, 6).unwrap();
        assert_eq!(token.get_source(), Some("nested/app.ts"));
        assert_eq!(token.get_src_line(), 2);
    }

    #[test]
    fn runtime_and_ui_exports_have_types() {
        let types = include_str!("../runtime/types.d.ts");
        for (api, code) in [
            (RUNTIME, crate::RUNTIME_JS),
            (ALL_UI_COMPONENTS, crate::UI_JS),
        ] {
            for name in api {
                assert!(
                    code.contains(&format!("export function {name}("))
                        || code.contains(&format!("export var {name} =")),
                    "missing {name}"
                );
                assert!(
                    types.contains(&format!("function {name}("))
                        || types.contains(&format!("function {name}<"))
                        || types.contains(&format!("const {name}:")),
                    "missing type for {name}"
                );
            }
        }
    }

    #[test]
    fn test_transform_tsx_basic() {
        let source = r#"
const count = signal(0);
const App = defineComponent(() => {
    return () => <div className="app">Hello</div>;
});
"#;
        let result = transform_tsx(source);
        assert!(result.is_ok());
        let compiled = result.unwrap();
        assert!(compiled.js.contains("from '/@runtime'"));
        assert!(compiled.js.contains("__sigil_h(\"div\""));
        assert!(compiled.source_map.is_some());
        let sm = compiled.source_map.unwrap();
        assert!(sm.contains("sourceMappingURL"));
        // Decode and verify source map content
        let decoded = decode_source_map(&sm);
        assert!(decoded.contains("main.tsx"));
        assert!(decoded.contains("\"version\":3"));
    }

    #[test]
    fn test_transform_tsx_component_detection() {
        let source = r#"
const App = defineComponent(() => {
    return () => (
        <Stack gap="16px">
            <Button variant="primary">Click</Button>
            <Card><Text>Hello</Text></Card>
        </Stack>
    );
});
"#;
        let result = transform_tsx(source);
        assert!(result.is_ok());
        let compiled = result.unwrap();
        assert!(compiled.js.contains("from '/@runtime'"));
        assert!(compiled.js.contains("Stack"));
        assert!(compiled.js.contains("Button"));
        assert!(compiled.js.contains("Card"));
        assert!(compiled.js.contains("Text"));
    }

    #[test]
    fn test_transform_tsx_fragment() {
        let source = r#"
const App = defineComponent(() => {
    return () => <>
        <div>First</div>
        <div>Second</div>
    </>;
});
"#;
        let result = transform_tsx(source);
        assert!(result.is_ok());
        let compiled = result.unwrap();
        assert!(compiled.js.contains("Fragment"));
    }

    #[test]
    fn test_transform_tsx_error() {
        let source = r#"
const x: string = 123;
"#;
        // This is valid TSX (with type annotation), should not error
        let result = transform_tsx(source);
        assert!(result.is_ok());
    }

    #[test]
    fn test_transform_tsx_invalid_syntax() {
        let source = r#"
function ( {
"#;
        let result = transform_tsx(source);
        assert!(result.is_err());
    }

    #[test]
    fn test_source_map_embeds_original_source() {
        let source = r#"const App = () => <div>Hello World</div>;"#;
        let result = transform_tsx(source).unwrap();
        let sm = result.source_map.unwrap();
        let decoded = decode_source_map(&sm);
        assert!(decoded.contains("main.tsx"));
        assert!(decoded.contains("Hello World"));
        assert!(decoded.contains("\"version\":3"));
    }

    fn decode_source_map(sm: &str) -> String {
        let prefix = "//# sourceMappingURL=data:application/json;base64,";
        let b64 = sm.strip_prefix(prefix).unwrap().trim();
        let decoded =
            base64::Engine::decode(&base64::engine::general_purpose::STANDARD, b64).unwrap();
        String::from_utf8(decoded).unwrap()
    }

    #[test]
    fn test_transform_tsx_minified() {
        let source = r#"
const App = defineComponent(() => {
    return () => <div className="app">Hello</div>;
});
"#;
        let non_min = transform_tsx(source).unwrap().js;
        let min = transform_tsx_with_options(source, true).unwrap().js;

        // Minified output should be shorter
        assert!(
            min.len() < non_min.len(),
            "min={} < non_min={}",
            min.len(),
            non_min.len()
        );
        // Minified should have fewer newlines
        let min_newlines = min.chars().filter(|&c| c == '\n').count();
        let non_newlines = non_min.chars().filter(|&c| c == '\n').count();
        assert!(min_newlines <= non_newlines);
        // Both should still contain the h() call
        assert!(min.contains("__sigil_h(\"div\""));
    }
}
