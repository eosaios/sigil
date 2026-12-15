// Copyright (c) 2026 DreamSailing
// SPDX-License-Identifier: MIT

use anyhow::Result;
use std::fs;
use std::path::Path;

use crate::compiler;

pub fn build(root_dir: &Path, output_dir: &Path) -> Result<()> {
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
    let marker = out.join(".sigil-build");
    anyhow::ensure!(!marker.is_symlink(), "invalid output marker");
    if out.read_dir()?.next().is_some() {
        anyhow::ensure!(
            fs::read_to_string(&marker).is_ok_and(|s| s == "sigil-dist-v1"),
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
        write_build(root_dir, &src_dir, &stage, &files)?;
        fs::write(stage.join(".sigil-build"), "sigil-dist-v1")?;
        fs::rename(&out, &backup)?;
        if let Err(error) = fs::rename(&stage, &out) {
            fs::rename(&backup, &out)?;
            return Err(error.into());
        }
        fs::remove_dir_all(&backup)?;
        Ok(())
    })();
    if result.is_err() && stage.exists() {
        fs::remove_dir_all(&stage)?;
    }
    result?;
    println!("Build complete: {}", out.display());
    Ok(())
}

fn write_build(
    root_dir: &Path,
    src_dir: &Path,
    output_dir: &Path,
    files: &[std::path::PathBuf],
) -> Result<()> {
    // Copy and transform index.html
    let html_src = root_dir.join("index.html");
    if html_src.exists() {
        let html = fs::read_to_string(&html_src)?;
        let html = html
            .replace("/@runtime", "/runtime/runtime.js")
            .replace("/@ui", "/runtime/ui.js")
            .replace("/src/main.tsx", "/src/main.js");
        // Remove live reload script block
        let html = strip_sse_script(&html);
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
        let compiled = compiler::transform_tsx_with_options_at_path(&source, relative, true)?.js;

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

/// Strip the SSE live reload script from HTML for production
fn strip_sse_script(html: &str) -> String {
    if let Some(start) = html.find("/@reload") {
        if let Some(tag_start) = html[..start].rfind("<script") {
            if let Some(end) = html[tag_start..].find("</script>") {
                let full_end = tag_start + end + 9;
                let mut result = html[..tag_start].to_string();
                result.push_str(&html[full_end..]);
                return result.replace("<script type=\"module\"></body>", "</body>");
            }
        }
    }
    html.to_string()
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
        build(&root, &out).unwrap();
        let before = fs::read(out.join("src/main.js")).unwrap();
        fs::write(&entry, "const {").unwrap();
        assert!(build(&root, &out).is_err());
        assert_eq!(fs::read(out.join("src/main.js")).unwrap(), before);
        assert!(build(&root, &root).is_err());
        let unrelated = root.join("assets");
        fs::create_dir(&unrelated).unwrap();
        fs::write(unrelated.join("keep"), "untouched").unwrap();
        assert!(build(&root, &unrelated).is_err());
        assert_eq!(
            fs::read_to_string(unrelated.join("keep")).unwrap(),
            "untouched"
        );
        fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn test_strip_sse_script() {
        let html = r#"<html><body>
<script type="module">
    const es = new EventSource('/@reload');
</script>
</body></html>"#;
        let output = strip_sse_script(html);
        assert!(!output.contains("EventSource"));
        assert!(output.contains("</body>"));
    }

    #[test]
    fn keep_application_event_streams() {
        let html = "<script>new EventSource('/events')</script>";
        assert_eq!(strip_sse_script(html), html);
    }
}
