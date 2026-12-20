// SPDX-License-Identifier: MIT

use anyhow::{ensure, Context, Result};
use serde_json::Value;
use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;

pub fn check_paths(root: &Path, dir: &Path, out: &Path) -> Result<()> {
    let source = root
        .join(dir)
        .canonicalize()
        .context("invalid --wasm directory")?;
    ensure!(
        source.join("Cargo.toml").is_file(),
        "expected a Cargo package under --wasm"
    );
    ensure!(
        !source.starts_with(out) && !out.starts_with(source.join("src")),
        "output overlaps Rust sources"
    );
    ensure!(
        !root.join("public/sigil-wasm").exists(),
        "public/sigil-wasm conflicts with generated bindings"
    );
    Ok(())
}

pub fn prepare_dev(root: &Path, dir: &Path) -> Result<()> {
    let root = root.canonicalize()?;
    let out = root.join(".sigil-wasm");
    ensure!(!out.is_symlink(), "invalid development output");
    check_paths(&root, dir, &out)?;
    fs::create_dir_all(&out)?;
    crate::builder::stage_output(&out, "sigil-wasm-v1", |stage| generate(&root, dir, stage))
}

// Read Cargo's reported artifact rather than guessing target directories or lib names.
fn artifact(messages: &[u8], manifest: &Path) -> Result<PathBuf> {
    for line in messages.split(|&b| b == b'\n').filter(|l| !l.is_empty()) {
        let event: Value = serde_json::from_slice(line)?;
        if event["reason"] != "compiler-artifact"
            || event["manifest_path"].as_str().map(Path::new) != Some(manifest)
            || !event["target"]["crate_types"]
                .as_array()
                .is_some_and(|types| types.iter().any(|t| t == "cdylib"))
        {
            continue;
        }
        if let Some(file) = event["filenames"]
            .as_array()
            .into_iter()
            .flatten()
            .filter_map(Value::as_str)
            .find(|file| file.ends_with(".wasm"))
        {
            return Ok(file.into());
        }
    }
    anyhow::bail!("expected a Rust package with [lib] crate-type = [\"cdylib\"]")
}

pub fn generate(root: &Path, dir: &Path, out: &Path) -> Result<()> {
    let source = root.join(dir).canonicalize()?;
    let build = Command::new("cargo")
        .current_dir(&source)
        .args([
            "build",
            "--manifest-path",
            "Cargo.toml",
            "--lib",
            "--locked",
            "--release",
            "--target",
            "wasm32-unknown-unknown",
            "--message-format=json-render-diagnostics",
        ])
        .stderr(std::process::Stdio::inherit())
        .output()
        .context("running cargo for --wasm")?;
    ensure!(
        build.status.success(),
        "WASM build failed. Check Cargo.lock and rustup target add wasm32-unknown-unknown"
    );
    let file = artifact(&build.stdout, &source.join("Cargo.toml"))?;
    fs::create_dir_all(out)?;
    let status = Command::new("wasm-bindgen")
        .arg(file)
        .args([
            "--target",
            "web",
            "--typescript",
            "--out-name",
            "bindings",
            "--out-dir",
        ])
        .arg(out)
        .status()
        .context("install wasm-bindgen-cli matching the crate's wasm-bindgen version")?;
    ensure!(status.success(), "wasm-bindgen failed");
    for name in ["bindings.js", "bindings.d.ts", "bindings_bg.wasm"] {
        ensure!(out.join(name).is_file(), "missing generated {name}");
    }
    println!(
        "WASM: sigil-wasm/bindings_bg.wasm ({} bytes) + ES module and type declarations",
        fs::metadata(out.join("bindings_bg.wasm"))?.len()
    );
    fs::write(out.join("tasks.js"), include_str!("../runtime/tasks.js"))?;
    fs::write(
        out.join("tasks.d.ts"),
        include_str!("../runtime/tasks.d.ts"),
    )?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn uses_only_selected_cdylib() {
        let stream = br#"{"reason":"compiler-artifact","manifest_path":"dep","target":{"crate_types":["cdylib"]},"filenames":["dep.wasm"]}
{"reason":"compiler-artifact","manifest_path":"pkg","target":{"crate_types":["cdylib"]},"filenames":["x.d","x.wasm"]}"#;
        assert_eq!(
            artifact(stream, Path::new("pkg")).unwrap(),
            Path::new("x.wasm")
        );
        assert!(artifact(stream, Path::new("other")).is_err());
    }
}
