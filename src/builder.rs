// Copyright (c) 2026 DreamSailing
// SPDX-License-Identifier: MIT

use anyhow::Result;
use std::collections::BTreeSet;
use std::fs;
use std::path::Path;

use crate::compiler;

pub fn build(root_dir: &Path, output_dir: &Path, wasm: Option<&Path>) -> Result<()> {
    // Never recursively remove an arbitrary directory supplied by a caller.
    for path in [
        root_dir.join("src"),
        root_dir.join("public"),
        root_dir.join("index.html"),
        output_dir.to_owned(),
    ] {
        anyhow::ensure!(!path.is_symlink(), "refusing symlink {}", path.display());
    }
    let src_dir = root_dir.join("src").canonicalize()?;
    let mut files = Vec::new();
    collect_source_files(&src_dir, &mut files)?;
    files.sort();
    fs::create_dir_all(output_dir)?;
    let out = output_dir.canonicalize()?;
    let root = root_dir.canonicalize()?;
    anyhow::ensure!(
        !root.starts_with(&out)
            && !out.starts_with(&src_dir)
            && !out.starts_with(root.join("public")),
        "output overlaps project sources"
    );
    if let Some(dir) = wasm {
        crate::wasm::check_paths(&root, dir, &out)?;
    }
    stage_output(&out, "sigil-dist-v1", |stage| {
        write_build(root_dir, &src_dir, stage, &files)?;
        if let Some(dir) = wasm {
            crate::wasm::generate(&root, dir, &stage.join("sigil-wasm"))?;
        }
        Ok(())
    })?;
    println!("Build complete: {}", out.display());
    Ok(())
}

pub(crate) fn stage_output(
    out: &Path,
    kind: &str,
    write: impl FnOnce(&Path) -> Result<()>,
) -> Result<()> {
    let marker = out.join(".sigil-build");
    anyhow::ensure!(!marker.is_symlink(), "invalid output marker");
    if out.read_dir()?.next().is_some() {
        anyhow::ensure!(
            fs::read_to_string(&marker).is_ok_and(|s| s == kind),
            "use an empty output directory or a previous Sigil build"
        );
    }

    // Finish compilation before replacing a previous build. Stage on the same filesystem.
    let parent = out
        .parent()
        .ok_or_else(|| anyhow::anyhow!("invalid output"))?;
    let stage = parent.join(format!(".sigil-stage-{}", std::process::id()));
    let backup = parent.join(format!(".sigil-previous-{}", std::process::id()));
    anyhow::ensure!(
        !backup.exists() && !backup.is_symlink(),
        "previous build awaiting recovery"
    );
    fs::create_dir(&stage)?;
    let result = (|| -> Result<()> {
        write(&stage)?;
        fs::write(stage.join(".sigil-build"), kind)?;
        fs::rename(out, &backup)?;
        if let Err(error) = fs::rename(&stage, out) {
            fs::rename(&backup, out)?;
            return Err(error.into());
        }
        fs::remove_dir_all(&backup)?;
        Ok(())
    })();
    if result.is_err() && stage.exists() {
        fs::remove_dir_all(&stage)?;
    }
    result
}

fn write_build(
    root_dir: &Path,
    src_dir: &Path,
    output_dir: &Path,
    files: &[std::path::PathBuf],
) -> Result<()> {
    let outputs: BTreeSet<_> = files
        .iter()
        .map(|file| file.strip_prefix(src_dir).unwrap().with_extension("js"))
        .collect();
    let html_src = root_dir.join("index.html");
    if html_src.exists() {
        let html = transform_html(&fs::read_to_string(&html_src)?, &outputs)?;
        fs::write(output_dir.join("index.html"), &html)?;
        println!("✅ Wrote index.html ({})", format_size(html.len()));
    }

    println!("📦 Compiling {} source files...", files.len());

    let mut total_original = 0;
    let mut total_minified = 0;
    let mut file_stats: Vec<(String, usize, usize)> = Vec::new();

    for src_file in files {
        let relative = src_file.strip_prefix(src_dir)?;
        let dest_path = output_dir.join("src").join(relative);

        if let Some(parent) = dest_path.parent() {
            fs::create_dir_all(parent)?;
        }

        let source = fs::read_to_string(src_file)?;
        let original_size = source.len();
        let compiled = compiler::transform_tsx_with_options_at_path(&source, relative, true)?;
        for path in &compiled.local_imports {
            validate_module(relative, path, &outputs)?;
        }
        let compiled = compiled.js;

        let minified_size = compiled.len();

        let js_path = {
            let mut p = dest_path.clone();
            p.set_extension("js");
            p
        };

        anyhow::ensure!(!js_path.exists(), "duplicate output {}", js_path.display());
        fs::write(&js_path, &compiled)?;
        let rel = js_path.strip_prefix(output_dir)?;
        println!(
            "  ✅ {} ({} → {})",
            rel.display(),
            format_size(original_size),
            format_size(minified_size)
        );

        total_original += original_size;
        total_minified += minified_size;
        let name = rel.to_string_lossy().to_string();
        file_stats.push((name, original_size, minified_size));
    }

    // Copy runtime files
    let runtime_dir = output_dir.join("runtime");
    fs::create_dir_all(&runtime_dir)?;

    // Preserve licenses and JS syntax. Ship the same runtime as the standalone CLI.
    for (file, content) in [("runtime.js", crate::RUNTIME_JS), ("ui.js", crate::UI_JS)] {
        let output = content.replace("from '/@runtime';", "from './runtime.js';");
        total_original += content.len();
        total_minified += output.len();
        fs::write(runtime_dir.join(file), output)?;
    }

    fs::write(runtime_dir.join("LICENSE"), include_str!("../LICENSE"))?;

    // Copy public directory if it exists (M4 fix)
    let public_dir = root_dir.join("public");
    if public_dir.exists() {
        println!("📁 Copying public/ directory...");
        copy_dir_all(&public_dir, output_dir)?;
        println!("✅ Copied public/ directory");
    }

    // Build summary
    let savings = if total_original > 0 {
        ((1.0 - total_minified as f64 / total_original as f64) * 100.0) as u32
    } else {
        0
    };

    println!("\n📊 Build Summary:");
    println!("   Files: {} source + 2 runtime", file_stats.len());
    println!(
        "   Original: {} → Minified: {} ({}% reduction)",
        format_size(total_original),
        format_size(total_minified),
        savings
    );

    // Top 3 largest files
    file_stats.sort_by_key(|a| std::cmp::Reverse(a.2));
    println!("   Largest:");
    for (name, _, min_size) in file_stats.iter().take(3) {
        println!("     {} ({})", name, format_size(*min_size));
    }

    Ok(())
}

fn format_size(bytes: usize) -> String {
    if bytes >= 1024 * 1024 {
        format!("{:.1} MB", bytes as f64 / 1024.0 / 1024.0)
    } else {
        format!("{:.1} KB", bytes as f64 / 1024.0)
    }
}

/// Recursively copy a directory (M4 fix helper)
fn copy_dir_all(src: &std::path::Path, dst: &std::path::Path) -> Result<()> {
    use std::fs;

    fs::create_dir_all(dst)?;
    for entry in fs::read_dir(src)? {
        let entry = entry?;
        let ty = entry.file_type()?;
        let src_path = entry.path();
        let dst_path = dst.join(entry.file_name());

        anyhow::ensure!(
            !ty.is_symlink() && !dst_path.exists(),
            "invalid or conflicting asset {}",
            src_path.display()
        );
        if ty.is_dir() {
            copy_dir_all(&src_path, &dst_path)?;
        } else {
            fs::copy(&src_path, &dst_path)?;
            println!("  📄 Copied {}", entry.file_name().to_string_lossy());
        }
    }
    Ok(())
}

// Check the logical output tree (including case) before swapping a release directory.
fn validate_module(from: &Path, url: &str, outputs: &BTreeSet<std::path::PathBuf>) -> Result<()> {
    let (mut dest, path) = match url.strip_prefix("/src/") {
        Some(rest) => (std::path::PathBuf::new(), rest),
        None => (from.parent().unwrap_or(Path::new("")).to_path_buf(), url),
    };
    for part in path.split('/') {
        match part {
            "" | "." => (),
            ".." => anyhow::ensure!(dest.pop(), "{}: import outside src: {url}", from.display()),
            _ => dest.push(part),
        }
    }
    anyhow::ensure!(
        outputs.contains(&dest),
        "{}: missing module {url}",
        from.display()
    );
    Ok(())
}

// Preserve original bytes outside the entry URLs and explicitly marked dev scripts.
// Tokenization keeps comments, script bodies and quoted attributes out of the tag scan.
fn transform_html(html: &str, outputs: &BTreeSet<std::path::PathBuf>) -> Result<String> {
    use html5gum::{DefaultEmitter, Token, Tokenizer};
    let mut emitter = DefaultEmitter::<usize>::new_with_span();
    emitter.naively_switch_states(true);
    let src_attr = regex::Regex::new(r#"(?i)^src\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))"#)?;
    let mut edits = Vec::new();
    let mut script = None;
    for token in Tokenizer::new_with_emitter(html, emitter) {
        match token? {
            Token::StartTag(tag) if tag.name == b"script" => script = Some(tag),
            Token::EndTag(end) if end.name == b"script" => {
                let Some(tag) = script.take() else { continue };
                if tag.attributes.contains_key(&b"data-sigil-dev"[..]) {
                    edits.push((tag.span.start..end.span.end, String::new()));
                    continue;
                }
                let Some(src) = tag.attributes.get(&b"src"[..]) else {
                    if tag
                        .attributes
                        .get(&b"type"[..])
                        .is_some_and(|t| t.eq_ignore_ascii_case(b"module"))
                    {
                        let span = tag.span.end..end.span.start;
                        let source = html
                            .get(span.clone())
                            .ok_or_else(|| anyhow::anyhow!("invalid module span"))?;
                        if source.contains("/src/") || source.contains("/@") {
                            let inline = compiler::inline_entry(source)?;
                            for path in inline.local_imports {
                                validate_module(Path::new("index.html"), &path, outputs)?;
                            }
                            edits.push((span, inline.js));
                        }
                    }
                    continue;
                };
                let start = src.span.start;
                let attr = html
                    .get(start..tag.span.end)
                    .ok_or_else(|| anyhow::anyhow!("invalid script span"))?;
                let Some(caps) = src_attr.captures(attr) else {
                    continue;
                };
                let value = caps.iter().skip(1).flatten().next().unwrap();
                let (path, suffix) = compiler::split_suffix(value.as_str());
                if matches!(path, "/@ui" | "/@runtime") {
                    edits.push((
                        start + value.start()..start + value.end(),
                        format!("/runtime/{}.js{suffix}", &path[2..]),
                    ));
                    continue;
                }
                let Some(module) = path
                    .strip_prefix("/src/")
                    .or_else(|| path.strip_prefix("./src/"))
                    .or_else(|| path.strip_prefix("src/"))
                else {
                    continue;
                };
                let url = format!("/src/{}", compiler::module_url(module));
                validate_module(Path::new("index.html"), &url, outputs)?;
                edits.push((
                    start + value.start()..start + value.end(),
                    format!("{url}{suffix}"),
                ));
            }
            _ => (),
        }
    }
    anyhow::ensure!(script.is_none(), "unterminated script in index.html");
    let mut result = html.to_owned();
    for (span, value) in edits.into_iter().rev() {
        anyhow::ensure!(result.get(span.clone()).is_some(), "invalid script span");
        result.replace_range(span, &value);
    }
    Ok(result)
}

fn collect_source_files(dir: &Path, files: &mut Vec<std::path::PathBuf>) -> Result<()> {
    for entry in fs::read_dir(dir)? {
        let entry = entry?;
        let path = entry.path();
        if entry.file_type()?.is_symlink() {
            anyhow::bail!("symlink in sources");
        } else if path.is_dir() {
            collect_source_files(&path, files)?;
        } else if let Some(ext) = path.extension() {
            if matches!(ext.to_str(), Some("tsx" | "ts" | "jsx" | "js"))
                && !path.to_string_lossy().ends_with(".d.ts")
            {
                files.push(path);
            }
        }
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn failed_build_preserves_output_and_unrelated_directories() {
        let root = std::env::temp_dir().join(format!("sigil-check-{}", std::process::id()));
        fs::create_dir(&root).unwrap();
        let out = root.join("dist");
        fs::create_dir(root.join("src")).unwrap();
        let entry = root.join("src/main.ts");
        fs::write(&entry, "const x:number=42;").unwrap();
        build(&root, &out, None).unwrap();
        let before = fs::read(out.join("src/main.js")).unwrap();
        for source in [
            "import './missing'",
            "export * from './lib'",
            "import('./missing.ts')",
        ] {
            fs::write(&entry, source).unwrap();
            assert!(build(&root, &out, None).is_err());
            assert_eq!(fs::read(out.join("src/main.js")).unwrap(), before);
        }
        fs::write(&entry, "const {").unwrap();
        assert!(build(&root, &out, None).is_err());
        assert_eq!(fs::read(out.join("src/main.js")).unwrap(), before);
        assert!(build(&root, &root, None).is_err());
        let unrelated = root.join("assets");
        fs::create_dir(&unrelated).unwrap();
        fs::write(unrelated.join("keep"), "untouched").unwrap();
        assert!(build(&root, &unrelated, None).is_err());
        assert_eq!(
            fs::read_to_string(unrelated.join("keep")).unwrap(),
            "untouched"
        );
        fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn test_strip_sse_script() {
        let html = r#"<html><body>
<script type="module" data-sigil-dev>
    const es = new EventSource('/@reload');
</script>
</body></html>"#;
        let output = transform_html(html, &BTreeSet::new()).unwrap();
        assert!(!output.contains("EventSource"));
        assert!(output.contains("</body>"));
    }

    #[test]
    fn script_entries_only() {
        let html = r#"<!-- <script src="/src/missing.ts"></script> -->
<p>/@ui /@reload</p><script>const text = "/src/main.tsx";</script>
<ScRiPt data-src="ignored" SRC = '/src/feature/main.tsx?x=1#top' type="module"></sCrIpT>
<script src=./src/second.ts></script>"#;
        let files = BTreeSet::from(["feature/main.js".into(), "second.js".into()]);
        let out = transform_html(html, &files).unwrap();
        assert_eq!(
            out,
            html.replace("feature/main.tsx", "feature/main.js")
                .replace("./src/second.ts", "/src/second.js")
        );
        assert!(transform_html(html, &BTreeSet::new()).is_err());
    }

    #[test]
    fn inline_imports_retain_unrelated_text_and_attributes() {
        let html = "<p>🪴</p>\r\n<script type='module'>\r\nimport { App } from '/src/main.tsx'; import '/@ui'; document.title='/@ui';\r\n</script>";
        let output = transform_html(html, &BTreeSet::from(["main.js".into()])).unwrap();
        assert!(output.contains(r#"from "/src/main.js""#));
        assert!(output.contains(r#"import "/runtime/ui.js""#));
        assert!(output.contains("document.title='/@ui';"));
        assert!(output.ends_with("\r\n</script>"));
    }

    #[test]
    fn keep_application_event_streams() {
        let html = "<script>new EventSource('/events')</script>";
        assert_eq!(transform_html(html, &BTreeSet::new()).unwrap(), html);
    }
}
